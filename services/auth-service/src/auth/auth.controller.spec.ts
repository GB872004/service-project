import { AllExceptionsFilter, InternalSecretGuard, ResponseInterceptor, Role } from '@app/common';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthController, InternalAuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController HTTP pipeline', () => {
  let app: INestApplication;
  const authServiceMock = {
    signup: jest.fn(),
    login: jest.fn(),
    refresh: jest.fn(),
    logout: jest.fn(),
    changePassword: jest.fn(),
    revokeAllForUser: jest.fn(),
  };

  beforeAll(async () => {
    process.env.INTERNAL_SECRET = 'test-internal-secret';
    const mod = await Test.createTestingModule({
      controllers: [AuthController, InternalAuthController],
      providers: [
        { provide: AuthService, useValue: authServiceMock },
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

  it('blocks direct calls without x-internal-secret with 403', async () => {
    const res = await request(app.getHttpServer()).post('/auth/login').send({
      email: 'jane@example.com',
      password: 'Passw0rd!',
    });
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('rejects signup with role=admin or short password with 400 VALIDATION_ERROR', async () => {
    const adminAttempt = await request(app.getHttpServer())
      .post('/auth/signup')
      .set('x-internal-secret', 'test-internal-secret')
      .send({ email: 'hacker@example.com', password: 'Passw0rd!', name: 'Hacker', role: 'admin' });

    expect(adminAttempt.status).toBe(400);
    expect(adminAttempt.body.error.code).toBe('VALIDATION_ERROR');

    const shortPw = await request(app.getHttpServer())
      .post('/auth/signup')
      .set('x-internal-secret', 'test-internal-secret')
      .send({ email: 'jane@example.com', password: '123', name: 'Jane', role: 'client' });

    expect(shortPw.status).toBe(400);
    expect(shortPw.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 200 and wrapped envelope on login', async () => {
    authServiceMock.login.mockResolvedValue({
      accessToken: 'jwt-token',
      refreshToken: 'ref-token',
      user: { id: 'u1', email: 'jane@example.com', name: 'Jane', role: Role.FREELANCER, status: 'active' },
    });

    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .set('x-internal-secret', 'test-internal-secret')
      .send({ email: 'jane@example.com', password: 'Passw0rd!' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: {
        accessToken: 'jwt-token',
        refreshToken: 'ref-token',
        user: { id: 'u1', email: 'jane@example.com', name: 'Jane', role: 'freelancer', status: 'active' },
      },
    });
  });

  it('requires user identity headers on change-password', async () => {
    const unauth = await request(app.getHttpServer())
      .post('/auth/change-password')
      .set('x-internal-secret', 'test-internal-secret')
      .send({ currentPassword: 'Passw0rd!', newPassword: 'NewPassw0rd!' });

    expect(unauth.status).toBe(401);
  });
});
