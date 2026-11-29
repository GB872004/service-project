import {
  CurrentUserData,
  NotificationEventType,
  ProjectStatus,
  Role,
  sendNotificationEvent,
} from '@app/common';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { ListProjectsQuery } from './dto';

jest.mock('@app/common', () => {
  const actual = jest.requireActual('@app/common');
  return {
    ...actual,
    sendNotificationEvent: jest.fn().mockResolvedValue(undefined),
  };
});

describe('ProjectsService', () => {
  const client: CurrentUserData = { userId: '11111111-1111-4111-8111-111111111111', role: Role.CLIENT };
  const freelancer: CurrentUserData = { userId: '22222222-2222-4222-8222-222222222222', role: Role.FREELANCER };
  const otherClient: CurrentUserData = { userId: '33333333-3333-4333-8333-333333333333', role: Role.CLIENT };
  const projectId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

  const baseProject = {
    id: projectId,
    title: 'Landing Page',
    description: 'Build responsive landing page',
    budget: 1200,
    deadline: new Date('2026-12-31T00:00:00.000Z'),
    status: ProjectStatus.DRAFT,
    clientId: client.userId,
    freelancerId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  let prisma: {
    project: {
      create: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
  };
  let service: ProjectsService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma = {
      project: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };
    service = new ProjectsService(prisma as never);
  });

  describe('create', () => {
    it('creates a draft project for a client and sends a notification', async () => {
      prisma.project.create.mockResolvedValue(baseProject);

      const res = await service.create(client, {
        title: ' Landing Page ',
        description: ' Build responsive landing page ',
        budget: 1200,
        deadline: '2026-12-31T00:00:00.000Z',
      });

      expect(res).toEqual(baseProject);
      expect(prisma.project.create).toHaveBeenCalledWith({
        data: {
          title: 'Landing Page',
          description: 'Build responsive landing page',
          budget: 1200,
          deadline: new Date('2026-12-31T00:00:00.000Z'),
          status: ProjectStatus.DRAFT,
          clientId: client.userId,
        },
      });
      expect(sendNotificationEvent).toHaveBeenCalledWith({
        type: NotificationEventType.PROJECT_CREATED,
        userIds: [client.userId],
        data: { projectId, projectTitle: 'Landing Page' },
      });
    });

    it('forbids freelancers from creating projects', async () => {
      await expect(service.create(freelancer, { title: 'Test', budget: 100 })).rejects.toThrow(ForbiddenException);
      expect(prisma.project.create).not.toHaveBeenCalled();
    });
  });

  describe('list', () => {
    it('applies search, status, and mine filters with pagination', async () => {
      prisma.project.findMany.mockResolvedValue([baseProject]);
      prisma.project.count.mockResolvedValue(1);

      const q = new ListProjectsQuery();
      q.page = 1;
      q.limit = 10;
      q.search = 'landing';
      q.status = ProjectStatus.DRAFT;
      q.mine = 'true';

      const res = await service.list(client, q);

      expect(res.items).toEqual([baseProject]);
      expect(res.meta).toEqual({ page: 1, limit: 10, total: 1, totalPages: 1 });
      expect(prisma.project.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 10,
          orderBy: { createdAt: 'desc' },
          where: {
            AND: [
              { status: ProjectStatus.DRAFT },
              { OR: [{ clientId: client.userId }, { freelancerId: client.userId }] },
              {
                OR: [
                  { title: { contains: 'landing', mode: 'insensitive' } },
                  { description: { contains: 'landing', mode: 'insensitive' } },
                ],
              },
            ],
          },
        }),
      );
    });
  });

  describe('findOne', () => {
    it('throws NotFoundException when project does not exist', async () => {
      prisma.project.findUnique.mockResolvedValue(null);
      await expect(service.findOne(projectId)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('allows the owner to update fields and transition draft -> active', async () => {
      const updated = { ...baseProject, title: 'New Title', status: ProjectStatus.ACTIVE };
      prisma.project.findUnique.mockResolvedValue(baseProject);
      prisma.project.update.mockResolvedValue(updated);

      const res = await service.update(client, projectId, {
        title: 'New Title',
        status: ProjectStatus.ACTIVE,
      });

      expect(res.status).toBe(ProjectStatus.ACTIVE);
      expect(prisma.project.update).toHaveBeenCalled();
    });

    it('rejects invalid status transitions', async () => {
      prisma.project.findUnique.mockResolvedValue(baseProject);
      await expect(
        service.update(client, projectId, { status: ProjectStatus.COMPLETED }),
      ).rejects.toThrow(BadRequestException);
    });

    it('forbids another client from updating', async () => {
      prisma.project.findUnique.mockResolvedValue(baseProject);
      await expect(service.update(otherClient, projectId, { title: 'Hijack' })).rejects.toThrow(ForbiddenException);
    });
  });

  describe('assignFreelancer', () => {
    it('assigns a freelancer, activates draft project, and notifies freelancer', async () => {
      const updated = { ...baseProject, freelancerId: freelancer.userId, status: ProjectStatus.ACTIVE };
      prisma.project.findUnique.mockResolvedValue(baseProject);
      prisma.project.update.mockResolvedValue(updated);

      const res = await service.assignFreelancer(client, projectId, { freelancerId: freelancer.userId });

      expect(res.freelancerId).toBe(freelancer.userId);
      expect(res.status).toBe(ProjectStatus.ACTIVE);
      expect(sendNotificationEvent).toHaveBeenCalledWith({
        type: NotificationEventType.FREELANCER_ASSIGNED,
        userIds: [freelancer.userId],
        data: { projectId, projectTitle: 'Landing Page' },
      });
    });

    it('rejects assigning freelancer to a completed project', async () => {
      prisma.project.findUnique.mockResolvedValue({ ...baseProject, status: ProjectStatus.COMPLETED });
      await expect(
        service.assignFreelancer(client, projectId, { freelancerId: freelancer.userId }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects assigning the client as freelancer', async () => {
      prisma.project.findUnique.mockResolvedValue(baseProject);
      await expect(
        service.assignFreelancer(client, projectId, { freelancerId: client.userId }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('deletes the project for the owner', async () => {
      prisma.project.findUnique.mockResolvedValue(baseProject);
      prisma.project.delete.mockResolvedValue(baseProject);

      const res = await service.remove(client, projectId);
      expect(res).toEqual({ deleted: true, id: projectId });
      expect(prisma.project.delete).toHaveBeenCalledWith({ where: { id: projectId } });
    });

    it('forbids non-owners from deleting', async () => {
      prisma.project.findUnique.mockResolvedValue(baseProject);
      await expect(service.remove(otherClient, projectId)).rejects.toThrow(ForbiddenException);
    });
  });
});
