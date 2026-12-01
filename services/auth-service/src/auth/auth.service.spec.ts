import { NotificationEventType, Role, internalRequest, sendNotificationEvent } from '@app/common';
import { BadRequestException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { verify } from 'jsonwebtoken';
import { AuthService } from './auth.service';
import { hashPassword, hashRefreshToken } from './password';

jest.mock('@app/common', () => {
  const actual = jest.requireActual('@app/common');
  return {
    ...actual,
    internalRequest: jest.fn(),
    sendNotificationEvent: jest.fn().mockResolvedValue(undefined),
  };
});

const mockInternalRequest = internalRequest as jest.MockedFunction<typeof internalRequest>;
const mockSendNotification = sendNotificationEvent as jest.MockedFunction<typeof sendNotificationEvent>;

function makePrismaMock() {
  return {
    authUser: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    refreshToken: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };
}

describe('AuthService', () => {
  const userId = '11111111-1111-4111-8111-111111111111';

  beforeEach(() => {
    process.env.JWT_ACCESS_SECRET = 'test-access-secret';
    process.env.JWT_ACCESS_TTL = '15m';
    process.env.JWT_REFRESH_TTL_DAYS = '7';
    jest.clearAllMocks();
  });

  it('signs up a user, syncs to user-service, emits notification, and signs HS256 JWT with { sub, role }', async () => {
    const prisma = makePrismaMock();
    prisma.authUser.findUnique.mockResolvedValue(null);
    prisma.authUser.create.mockResolvedValue({ id: userId });
    prisma.refreshToken.create.mockResolvedValue({});
    mockInternalRequest.mockResolvedValue({
      id: userId,
      email: 'jane@example.com',
      name: 'Jane',
      role: Role.FREELANCER,
      status: 'active',
    });

    const service = new AuthService(prisma as any);
    const res = await service.signup({
      email: 'Jane@Example.com',
      password: 'Passw0rd!',
      name: 'Jane',
      role: Role.FREELANCER,
    });

    expect(mockInternalRequest).toHaveBeenCalledWith(
      'POST',
      'http://localhost:3002/internal/users',
      expect.any(Object),
    );
    expect(mockSendNotification).toHaveBeenCalledWith({
      type: NotificationEventType.USER_REGISTERED,
      userIds: [userId],
      data: { name: 'Jane' },
    });
    const decoded = verify(res.accessToken, 'test-access-secret', { algorithms: ['HS256'] }) as any;
    expect(decoded.sub).toBe(userId);
    expect(decoded.role).toBe(Role.FREELANCER);
    expect(res.refreshToken).toBeTruthy();
  });

  it('rolls back authUser if user-service creation fails during signup', async () => {
    const prisma = makePrismaMock();
    prisma.authUser.findUnique.mockResolvedValue(null);
    prisma.authUser.create.mockResolvedValue({ id: userId });
    prisma.authUser.delete.mockResolvedValue({});
    mockInternalRequest.mockRejectedValue(new Error('user-service down'));

    const service = new AuthService(prisma as any);
    await expect(
      service.signup({ email: 'jane@example.com', password: 'Passw0rd!', name: 'Jane', role: Role.CLIENT }),
    ).rejects.toThrow('user-service down');

    expect(prisma.authUser.delete).toHaveBeenCalledTimes(1);
  });

  it('blocks login for suspended users and wrong passwords', async () => {
    const prisma = makePrismaMock();
    const passwordHash = await hashPassword('Passw0rd!');
    prisma.authUser.findUnique.mockResolvedValue({ id: userId, email: 'jane@example.com', passwordHash });
    const service = new AuthService(prisma as any);

    await expect(service.login({ email: 'jane@example.com', password: 'WrongPassword' })).rejects.toThrow(
      UnauthorizedException,
    );

    mockInternalRequest.mockResolvedValue({
      id: userId,
      email: 'jane@example.com',
      name: 'Jane',
      role: Role.FREELANCER,
      status: 'suspended',
    });

    await expect(service.login({ email: 'jane@example.com', password: 'Passw0rd!' })).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('rotates refresh token and picks up updated role from user-service', async () => {
    const prisma = makePrismaMock();
    const rawRefresh = 'old-refresh-token';
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: 'tok-1',
      userId,
      tokenHash: hashRefreshToken(rawRefresh),
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
    });
    prisma.refreshToken.update.mockResolvedValue({});
    prisma.refreshToken.create.mockResolvedValue({});
    mockInternalRequest.mockResolvedValue({
      id: userId,
      email: 'jane@example.com',
      name: 'Jane',
      role: Role.CLIENT,
      status: 'active',
    });

    const service = new AuthService(prisma as any);
    const rotated = await service.refresh({ refreshToken: rawRefresh });

    expect(rotated.refreshToken).not.toBe(rawRefresh);
    const decoded = verify(rotated.accessToken, 'test-access-secret', { algorithms: ['HS256'] }) as any;
    expect(decoded.role).toBe(Role.CLIENT);
  });

  it('revokes all user tokens when an already-revoked refresh token is reused', async () => {
    const prisma = makePrismaMock();
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: 'tok-1',
      userId,
      tokenHash: 'h',
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: new Date(Date.now() - 1000),
    });
    prisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });

    const service = new AuthService(prisma as any);
    await expect(service.refresh({ refreshToken: 'reused' })).rejects.toThrow(UnauthorizedException);
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('changes password, revokes previous refresh tokens, and issues a new token pair', async () => {
    const prisma = makePrismaMock();
    const oldHash = await hashPassword('OldPassw0rd!');
    prisma.authUser.findUnique.mockResolvedValue({ id: userId, email: 'jane@example.com', passwordHash: oldHash });
    prisma.authUser.update.mockResolvedValue({});
    prisma.refreshToken.updateMany.mockResolvedValue({ count: 2 });
    prisma.refreshToken.create.mockResolvedValue({});
    mockInternalRequest.mockResolvedValue({
      id: userId,
      email: 'jane@example.com',
      name: 'Jane',
      role: Role.FREELANCER,
      status: 'active',
    });

    const service = new AuthService(prisma as any);

    await expect(
      service.changePassword(userId, { currentPassword: 'OldPassw0rd!', newPassword: 'OldPassw0rd!' }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.changePassword(userId, { currentPassword: 'Wrong!', newPassword: 'NewPassw0rd!' }),
    ).rejects.toThrow(UnauthorizedException);

    const res = await service.changePassword(userId, {
      currentPassword: 'OldPassw0rd!',
      newPassword: 'NewPassw0rd!',
    });

    expect(res.accessToken).toBeTruthy();
    expect(res.refreshToken).toBeTruthy();
    expect(prisma.authUser.update).toHaveBeenCalledTimes(1);
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('revokes token on logout and returns null', async () => {
    const prisma = makePrismaMock();
    prisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });
    const service = new AuthService(prisma as any);

    const result = await service.logout({ refreshToken: 'my-refresh-token' });
    expect(result).toBeNull();
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledTimes(1);
  });
});
