import {
  internalRequest,
  JwtPayload,
  NotificationEventType,
  Role,
  sendNotificationEvent,
} from '@app/common';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { sign, SignOptions } from 'jsonwebtoken';
import { PrismaService } from '../prisma/prisma.service';
import { ChangePasswordDto, LoginDto, RefreshDto, SignupDto } from './dto';
import {
  generateRefreshToken,
  hashPassword,
  hashRefreshToken,
  verifyPassword,
} from './password';

export const SEED_ADMIN_ID = '00000000-0000-4000-8000-000000000001';

export interface UserProfileRecord {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: 'active' | 'suspended';
  bio?: string | null;
  skills?: string[];
  hourlyRate?: number | null;
  avatarUrl?: string | null;
  createdAt?: string;
}

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  constructor(private readonly prisma: PrismaService) {}

  private get userServiceUrl(): string {
    return process.env.USER_SERVICE_URL ?? 'http://localhost:3002';
  }

  private get refreshTtlMs(): number {
    const days = Number(process.env.JWT_REFRESH_TTL_DAYS ?? 7);
    return (Number.isFinite(days) && days > 0 ? days : 7) * 24 * 60 * 60 * 1000;
  }

  async onModuleInit() {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!email || !password) return;
    try {
      const existing = await this.prisma.authUser.findUnique({ where: { email } });
      if (!existing) {
        const passwordHash = await hashPassword(password);
        await this.prisma.authUser.create({
          data: { id: SEED_ADMIN_ID, email, passwordHash },
        });
        this.logger.log(`Seeded admin credentials: ${email}`);
      }
    } catch (e) {
      this.logger.warn(`Admin seed skipped: ${(e as Error).message}`);
    }
  }

  async signup(dto: SignupDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.authUser.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException({ code: 'EMAIL_EXISTS', message: 'Email is already registered' });
    }

    const id = randomUUID();
    const passwordHash = await hashPassword(dto.password);
    await this.prisma.authUser.create({
      data: { id, email, passwordHash },
    });

    let user: UserProfileRecord;
    try {
      user = await internalRequest<UserProfileRecord>('POST', `${this.userServiceUrl}/internal/users`, {
        body: { id, email, name: dto.name.trim(), role: dto.role },
      });
    } catch (err) {
      // Roll back auth record if user-service fails so the two DBs stay in sync.
      await this.prisma.authUser.delete({ where: { id } }).catch(() => undefined);
      throw err;
    }

    const tokens = await this.issueTokenPair(user.id, user.role);
    void sendNotificationEvent({
      type: NotificationEventType.USER_REGISTERED,
      userIds: [user.id],
      data: { name: user.name },
    });

    return { ...tokens, user };
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const authUser = await this.prisma.authUser.findUnique({ where: { email } });
    if (!authUser || !(await verifyPassword(dto.password, authUser.passwordHash))) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    const user = await this.fetchActiveUser(authUser.id);
    const tokens = await this.issueTokenPair(user.id, user.role);
    return { ...tokens, user };
  }

  async refresh(dto: RefreshDto) {
    const tokenHash = hashRefreshToken(dto.refreshToken);
    const record = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!record) {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Invalid or expired refresh token',
      });
    }

    if (record.revokedAt) {
      // Token reuse detected: revoke remaining active sessions for this user.
      await this.prisma.refreshToken.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Refresh token has been revoked',
      });
    }

    if (record.expiresAt <= new Date()) {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Refresh token has expired',
      });
    }

    let user: UserProfileRecord;
    try {
      user = await this.fetchActiveUser(record.userId);
    } catch (err) {
      if (err instanceof ForbiddenException) {
        await this.prisma.refreshToken.update({
          where: { id: record.id },
          data: { revokedAt: new Date() },
        });
      }
      throw err;
    }

    const next = generateRefreshToken();
    const expiresAt = new Date(Date.now() + this.refreshTtlMs);
    await this.prisma.$transaction([
      this.prisma.refreshToken.update({
        where: { id: record.id },
        data: { revokedAt: new Date() },
      }),
      this.prisma.refreshToken.create({
        data: { userId: user.id, tokenHash: next.tokenHash, expiresAt },
      }),
    ]);

    return {
      accessToken: this.signAccessToken(user.id, user.role),
      refreshToken: next.token,
    };
  }

  async logout(dto: RefreshDto): Promise<null> {
    const tokenHash = hashRefreshToken(dto.refreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return null;
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException({
        code: 'SAME_PASSWORD',
        message: 'New password must be different from current password',
      });
    }
    const authUser = await this.prisma.authUser.findUnique({ where: { id: userId } });
    if (!authUser) throw new NotFoundException('Account not found');

    if (!(await verifyPassword(dto.currentPassword, authUser.passwordHash))) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Current password is incorrect',
      });
    }

    const user = await this.fetchActiveUser(userId);
    const passwordHash = await hashPassword(dto.newPassword);
    const next = generateRefreshToken();
    const expiresAt = new Date(Date.now() + this.refreshTtlMs);

    await this.prisma.$transaction([
      this.prisma.authUser.update({
        where: { id: userId },
        data: { passwordHash },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      this.prisma.refreshToken.create({
        data: { userId, tokenHash: next.tokenHash, expiresAt },
      }),
    ]);

    return {
      accessToken: this.signAccessToken(user.id, user.role),
      refreshToken: next.token,
    };
  }

  async revokeAllForUser(userId: string) {
    const { count } = await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { revoked: count };
  }

  private async fetchActiveUser(userId: string): Promise<UserProfileRecord> {
    const user = await internalRequest<UserProfileRecord>(
      'GET',
      `${this.userServiceUrl}/internal/users/${userId}`,
    );
    if (user.status === 'suspended') {
      throw new ForbiddenException({
        code: 'ACCOUNT_SUSPENDED',
        message: 'Account is suspended',
      });
    }
    return user;
  }

  private signAccessToken(userId: string, role: Role): string {
    const payload: JwtPayload = { sub: userId, role };
    const expiresIn = (process.env.JWT_ACCESS_TTL ?? '15m') as SignOptions['expiresIn'];
    return sign(payload, process.env.JWT_ACCESS_SECRET!, { algorithm: 'HS256', expiresIn });
  }

  private async issueTokenPair(userId: string, role: Role) {
    const { token, tokenHash } = generateRefreshToken();
    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash,
        expiresAt: new Date(Date.now() + this.refreshTtlMs),
      },
    });
    return {
      accessToken: this.signAccessToken(userId, role),
      refreshToken: token,
    };
  }
}
