import {
  canTransition,
  CurrentUserData,
  NotificationEventType,
  Paginated,
  PROJECT_TRANSITIONS,
  ProjectStatus,
  Role,
  sendNotificationEvent,
} from '@app/common';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma';
import { PrismaService } from '../prisma/prisma.service';
import { AssignFreelancerDto, CreateProjectDto, ListProjectsQuery, UpdateProjectDto } from './dto';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(user: CurrentUserData, dto: CreateProjectDto) {
    if (user.role !== Role.CLIENT && user.role !== Role.ADMIN) {
      throw new ForbiddenException('Only clients can create projects');
    }

    const project = await this.prisma.project.create({
      data: {
        title: dto.title.trim(),
        description: dto.description?.trim() ?? '',
        budget: dto.budget,
        deadline: dto.deadline ? new Date(dto.deadline) : null,
        status: ProjectStatus.DRAFT,
        clientId: user.userId,
      },
    });

    await sendNotificationEvent({
      type: NotificationEventType.PROJECT_CREATED,
      userIds: [user.userId],
      data: { projectId: project.id, projectTitle: project.title },
    });

    return project;
  }

  async list(user: CurrentUserData, q: ListProjectsQuery) {
    const and: Prisma.ProjectWhereInput[] = [];

    if (q.status) and.push({ status: q.status });
    if (q.clientId) and.push({ clientId: q.clientId });
    if (q.freelancerId) and.push({ freelancerId: q.freelancerId });
    if (q.mine === 'true') {
      and.push({ OR: [{ clientId: user.userId }, { freelancerId: user.userId }] });
    }
    if (q.search?.trim()) {
      const term = q.search.trim();
      and.push({
        OR: [
          { title: { contains: term, mode: 'insensitive' } },
          { description: { contains: term, mode: 'insensitive' } },
        ],
      });
    }

    const where: Prisma.ProjectWhereInput = and.length ? { AND: and } : {};

    const [items, total] = await Promise.all([
      this.prisma.project.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: q.skip,
        take: q.limit,
      }),
      this.prisma.project.count({ where }),
    ]);

    return Paginated.of(items, total, q);
  }

  async findOne(id: string) {
    const project = await this.prisma.project.findUnique({ where: { id } });
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async update(user: CurrentUserData, id: string, dto: UpdateProjectDto) {
    const project = await this.findOne(id);
    this.assertOwnerOrAdmin(project.clientId, user, 'Only the project client can edit this project');

    if (dto.status !== undefined && dto.status !== project.status) {
      if (!canTransition(PROJECT_TRANSITIONS, project.status as ProjectStatus, dto.status)) {
        throw new BadRequestException({
          code: 'INVALID_STATUS_TRANSITION',
          message: `Cannot transition project from ${project.status} to ${dto.status}`,
        });
      }
    }

    return this.prisma.project.update({
      where: { id },
      data: {
        ...(dto.title !== undefined && { title: dto.title.trim() }),
        ...(dto.description !== undefined && { description: dto.description.trim() }),
        ...(dto.budget !== undefined && { budget: dto.budget }),
        ...(dto.deadline !== undefined && { deadline: dto.deadline ? new Date(dto.deadline) : null }),
        ...(dto.status !== undefined && { status: dto.status }),
      },
    });
  }

  async assignFreelancer(user: CurrentUserData, id: string, dto: AssignFreelancerDto) {
    const project = await this.findOne(id);
    this.assertOwnerOrAdmin(project.clientId, user, 'Only the project client can assign a freelancer');

    if (project.status === ProjectStatus.COMPLETED || project.status === ProjectStatus.CANCELLED) {
      throw new BadRequestException({
        code: 'PROJECT_CLOSED',
        message: 'Cannot assign a freelancer to a closed project',
      });
    }
    if (dto.freelancerId === project.clientId) {
      throw new BadRequestException('Client cannot be assigned as freelancer');
    }

    const updated = await this.prisma.project.update({
      where: { id },
      data: {
        freelancerId: dto.freelancerId,
        ...(project.status === ProjectStatus.DRAFT && { status: ProjectStatus.ACTIVE }),
      },
    });

    await sendNotificationEvent({
      type: NotificationEventType.FREELANCER_ASSIGNED,
      userIds: [dto.freelancerId],
      data: { projectId: updated.id, projectTitle: updated.title },
    });

    return updated;
  }

  async remove(user: CurrentUserData, id: string) {
    const project = await this.findOne(id);
    this.assertOwnerOrAdmin(project.clientId, user, 'Only the project client can delete this project');

    await this.prisma.project.delete({ where: { id } });
    return { deleted: true, id };
  }

  private assertOwnerOrAdmin(clientId: string, user: CurrentUserData, message: string) {
    if (clientId !== user.userId && user.role !== Role.ADMIN) {
      throw new ForbiddenException(message);
    }
  }
}
