import * as common from '@app/common';
import { PaginationQueryDto, Role } from '@app/common';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ListFreelancersQueryDto } from './dto';
import { UsersService } from './users.service';

jest.mock('@app/common', () => {
  const actual = jest.requireActual('@app/common');
  return {
    ...actual,
    internalRequest: jest.fn().mockResolvedValue({ revoked: 1 }),
  };
});

function makePrismaMock() {
  return {
    user: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };
}

describe('UsersService', () => {
  const adminId = '00000000-0000-4000-8000-000000000001';
  const userId = '11111111-1111-4111-8111-111111111111';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates an internal user with normalized lowercase email', async () => {
    const prisma = makePrismaMock();
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: userId,
      email: 'jane@example.com',
      name: 'Jane',
      role: Role.FREELANCER,
      status: 'active',
    });
    const service = new UsersService(prisma as any);

    const created = await service.createInternal({
      id: userId,
      email: '  Jane@Example.COM ',
      name: ' Jane ',
      role: Role.FREELANCER,
    });

    expect(prisma.user.create).toHaveBeenCalledWith({
      data: { id: userId, email: 'jane@example.com', name: 'Jane', role: Role.FREELANCER, status: 'active' },
    });
    expect(created.email).toBe('jane@example.com');
  });

  it('throws ConflictException when creating a duplicate user', async () => {
    const prisma = makePrismaMock();
    prisma.user.findFirst.mockResolvedValue({ id: userId });
    const service = new UsersService(prisma as any);

    await expect(
      service.createInternal({ id: userId, email: 'jane@example.com', name: 'Jane', role: Role.FREELANCER }),
    ).rejects.toThrow(ConflictException);
  });

  it('returns public profile without private email field', async () => {
    const prisma = makePrismaMock();
    prisma.user.findUnique.mockResolvedValue({ id: userId, name: 'Jane', role: Role.FREELANCER, status: 'active' });
    const service = new UsersService(prisma as any);

    const profile = await service.getPublicProfile(userId);
    expect(profile.name).toBe('Jane');
    expect(prisma.user.findUnique.mock.calls[0][0].select).not.toHaveProperty('email');
  });

  it('lists active freelancers only with optional skill and search filters', async () => {
    const prisma = makePrismaMock();
    prisma.user.findMany.mockResolvedValue([{ id: userId, name: 'Jane', role: Role.FREELANCER, skills: ['React'] }]);
    prisma.user.count.mockResolvedValue(1);
    const service = new UsersService(prisma as any);

    const q = Object.assign(new PaginationQueryDto(), {
      page: 1,
      limit: 20,
      search: 'Jane',
      skill: 'React',
    }) as ListFreelancersQueryDto;

    const result = await service.listFreelancers(q);
    expect(result.items).toHaveLength(1);
    expect(prisma.user.findMany.mock.calls[0][0].where).toMatchObject({
      role: Role.FREELANCER,
      status: 'active',
      skills: { has: 'React' },
    });
  });

  it('computes admin dashboard statistics', async () => {
    const prisma = makePrismaMock();
    prisma.user.count
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(8)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(5)
      .mockResolvedValueOnce(3);
    const service = new UsersService(prisma as any);

    const stats = await service.getAdminStats();
    expect(stats).toEqual({
      total: 10,
      active: 8,
      suspended: 2,
      byRole: { admin: 1, client: 4, freelancer: 5 },
      joinedLast7Days: 3,
    });
  });

  it('throws NotFoundException when user does not exist', async () => {
    const prisma = makePrismaMock();
    prisma.user.findUnique.mockResolvedValue(null);
    const service = new UsersService(prisma as any);

    await expect(service.getMe(userId)).rejects.toThrow(NotFoundException);
  });

  it('updates own profile fields and trims skills', async () => {
    const prisma = makePrismaMock();
    prisma.user.findUnique.mockResolvedValue({ id: userId });
    prisma.user.update.mockResolvedValue({ id: userId, name: 'Jane Doe', skills: ['NestJS', 'React'] });
    const service = new UsersService(prisma as any);

    await service.updateMe(userId, { name: ' Jane Doe ', skills: [' NestJS ', '', 'React '] });

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: userId },
      data: { name: 'Jane Doe', skills: ['NestJS', 'React'] },
    });
  });

  it('prevents an admin from removing their own admin role or suspending themselves', async () => {
    const prisma = makePrismaMock();
    const service = new UsersService(prisma as any);

    await expect(service.updateRole(adminId, adminId, { role: Role.CLIENT })).rejects.toThrow(BadRequestException);
    await expect(service.updateStatus(adminId, adminId, { status: 'suspended' })).rejects.toThrow(BadRequestException);
  });

  it('allows an admin to suspend another user and triggers auth session revocation', async () => {
    const prisma = makePrismaMock();
    prisma.user.findUnique.mockResolvedValue({ id: userId, role: Role.FREELANCER, status: 'active' });
    prisma.user.update.mockResolvedValue({ id: userId, role: Role.CLIENT, status: 'suspended' });
    const service = new UsersService(prisma as any);

    await service.updateRole(adminId, userId, { role: Role.CLIENT });
    await service.updateStatus(adminId, userId, { status: 'suspended' });

    expect(prisma.user.update).toHaveBeenCalledTimes(2);
    expect(common.internalRequest).toHaveBeenCalledWith(
      'POST',
      `http://localhost:3001/internal/auth/revoke-user/${userId}`,
    );
  });
});
