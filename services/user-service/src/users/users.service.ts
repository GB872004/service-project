import { internalRequest, Paginated, Role } from '@app/common';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateInternalUserDto,
  ListFreelancersQueryDto,
  ListUsersQueryDto,
  UpdateProfileDto,
  UpdateUserRoleDto,
  UpdateUserStatusDto,
} from './dto';

export const SEED_ADMIN_ID = '00000000-0000-4000-8000-000000000001';

const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  role: true,
  status: true,
  bio: true,
  skills: true,
  hourlyRate: true,
  avatarUrl: true,
  createdAt: true,
} as const;

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly prisma: PrismaService) {}

  private get authServiceUrl(): string {
    return process.env.AUTH_SERVICE_URL ?? 'http://localhost:3001';
  }

  async onModuleInit() {
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    if (!adminEmail) return;
    try {
      const existing = await this.prisma.user.findUnique({ where: { email: adminEmail } });
      if (!existing) {
        await this.prisma.user.create({
          data: {
            id: SEED_ADMIN_ID,
            email: adminEmail,
            name: 'Ahmed Tarek',
            role: Role.ADMIN,
            status: 'active',
          },
        });
        this.logger.log(`Seeded admin profile: ${adminEmail}`);
      }
    } catch (e) {
      this.logger.warn(`Admin seed skipped: ${(e as Error).message}`);
    }
  }

  async createInternal(dto: CreateInternalUserDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email }, { id: dto.id }] },
    });
    if (existing) {
      throw new ConflictException({ code: 'EMAIL_EXISTS', message: 'Email is already registered' });
    }
    return this.prisma.user.create({
      data: {
        id: dto.id,
        email,
        name: dto.name.trim(),
        role: dto.role,
        status: 'active',
      },
    });
  }

  async getInternalById(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async updateMe(userId: string, dto: UpdateProfileDto) {
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing) throw new NotFoundException('User not found');
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.name !== undefined && { name: dto.name.trim() }),
        ...(dto.bio !== undefined && { bio: dto.bio === null ? null : dto.bio.trim() || null }),
        ...(dto.skills !== undefined && {
          skills: dto.skills.map((s) => s.trim()).filter(Boolean),
        }),
        ...(dto.hourlyRate !== undefined && { hourlyRate: dto.hourlyRate }),
        ...(dto.avatarUrl !== undefined && { avatarUrl: dto.avatarUrl }),
      },
    });
  }

  async getPublicProfile(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: PUBLIC_USER_SELECT,
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  /** Active freelancers directory (used by clients / Member 2 when assigning freelancers to projects). */
  async listFreelancers(q: ListFreelancersQueryDto) {
    const search = q.search?.trim();
    const skill = q.skill?.trim();
    const where: Prisma.UserWhereInput = {
      role: Role.FREELANCER,
      status: 'active',
      ...(skill && { skills: { has: skill } }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { bio: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: PUBLIC_USER_SELECT,
        orderBy: { createdAt: 'desc' },
        skip: q.skip,
        take: q.limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    return Paginated.of(items, total, q);
  }

  async getAdminStats() {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [total, active, suspended, admins, clients, freelancers, joinedLast7Days] =
      await this.prisma.$transaction([
        this.prisma.user.count(),
        this.prisma.user.count({ where: { status: 'active' } }),
        this.prisma.user.count({ where: { status: 'suspended' } }),
        this.prisma.user.count({ where: { role: Role.ADMIN } }),
        this.prisma.user.count({ where: { role: Role.CLIENT } }),
        this.prisma.user.count({ where: { role: Role.FREELANCER } }),
        this.prisma.user.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
      ]);
    return {
      total,
      active,
      suspended,
      byRole: { admin: admins, client: clients, freelancer: freelancers },
      joinedLast7Days,
    };
  }

  async listAdminUsers(q: ListUsersQueryDto) {
    const search = q.search?.trim();
    const where: Prisma.UserWhereInput = {
      ...(q.role && { role: q.role }),
      ...(q.status && { status: q.status }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: q.skip,
        take: q.limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    return Paginated.of(items, total, q);
  }

  async updateRole(adminId: string, targetId: string, dto: UpdateUserRoleDto) {
    if (adminId === targetId && dto.role !== Role.ADMIN) {
      throw new BadRequestException({
        code: 'SELF_ROLE_CHANGE',
        message: 'Cannot remove your own admin role',
      });
    }
    const existing = await this.prisma.user.findUnique({ where: { id: targetId } });
    if (!existing) throw new NotFoundException('User not found');
    return this.prisma.user.update({
      where: { id: targetId },
      data: { role: dto.role },
    });
  }

  async updateStatus(adminId: string, targetId: string, dto: UpdateUserStatusDto) {
    if (adminId === targetId && dto.status === 'suspended') {
      throw new BadRequestException({
        code: 'SELF_SUSPEND',
        message: 'Cannot suspend your own account',
      });
    }
    const existing = await this.prisma.user.findUnique({ where: { id: targetId } });
    if (!existing) throw new NotFoundException('User not found');
    const updated = await this.prisma.user.update({
      where: { id: targetId },
      data: { status: dto.status },
    });

    if (dto.status === 'suspended') {
      // Best-effort immediate session revocation in auth-service
      void internalRequest('POST', `${this.authServiceUrl}/internal/auth/revoke-user/${targetId}`).catch(
        () => undefined,
      );
    }
    return updated;
  }
}
