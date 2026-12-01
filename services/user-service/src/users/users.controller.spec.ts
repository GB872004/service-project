import {
  AllExceptionsFilter,
  InternalSecretGuard,
  Paginated,
  PaginationQueryDto,
  ResponseInterceptor,
  Role,
} from '@app/common';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { InternalUsersController, UsersController } from './users.controller';
import { UsersService } from './users.service';

describe('UsersController HTTP pipeline', () => {
  let app: INestApplication;
  const userId = '11111111-1111-4111-8111-111111111111';
  const adminId = '00000000-0000-4000-8000-000000000001';

  const usersServiceMock = {
    getMe: jest.fn(),
    updateMe: jest.fn(),
    listFreelancers: jest.fn(),
    getAdminStats: jest.fn(),
    listAdminUsers: jest.fn(),
    updateRole: jest.fn(),
    updateStatus: jest.fn(),
    getPublicProfile: jest.fn(),
    createInternal: jest.fn(),
    getInternalById: jest.fn(),
  };

  beforeAll(async () => {
    process.env.INTERNAL_SECRET = 'test-internal-secret';
    const mod = await Test.createTestingModule({
      controllers: [UsersController, InternalUsersController],
      providers: [
        { provide: UsersService, useValue: usersServiceMock },
        { provide: APP_GUARD, useClass: InternalSecretGuard },
      ],
    }).compile();

    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects unknown fields in PATCH /users/me (mass-assignment protection)', async () => {
    const res = await request(app.getHttpServer())
      .patch('/users/me')
      .set('x-internal-secret', 'test-internal-secret')
      .set('x-user-id', userId)
      .set('x-user-role', Role.FREELANCER)
      .send({ name: 'Jane', role: 'admin' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('enforces admin role on /users/admin/* even if gateway were bypassed internally', async () => {
    const forbidden = await request(app.getHttpServer())
      .get('/users/admin/users')
      .set('x-internal-secret', 'test-internal-secret')
      .set('x-user-id', userId)
      .set('x-user-role', Role.CLIENT);

    expect(forbidden.status).toBe(403);

    const q = new PaginationQueryDto();
    usersServiceMock.listAdminUsers.mockResolvedValue(
      Paginated.of([{ id: userId, email: 'jane@example.com', name: 'Jane', role: Role.FREELANCER }], 1, q),
    );

    const allowed = await request(app.getHttpServer())
      .get('/users/admin/users?page=1&limit=20')
      .set('x-internal-secret', 'test-internal-secret')
      .set('x-user-id', adminId)
      .set('x-user-role', Role.ADMIN);

    expect(allowed.status).toBe(200);
    expect(allowed.body.success).toBe(true);
    expect(allowed.body.meta).toEqual({ page: 1, limit: 20, total: 1, totalPages: 1 });
  });

  it('routes /users/freelancers before /users/:id', async () => {
    const q = new PaginationQueryDto();
    usersServiceMock.listFreelancers.mockResolvedValue(
      Paginated.of([{ id: userId, name: 'Jane', role: Role.FREELANCER, skills: ['React'] }], 1, q),
    );

    const res = await request(app.getHttpServer())
      .get('/users/freelancers?skill=React')
      .set('x-internal-secret', 'test-internal-secret')
      .set('x-user-id', userId)
      .set('x-user-role', Role.CLIENT);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(usersServiceMock.getPublicProfile).not.toHaveBeenCalled();
  });
});
