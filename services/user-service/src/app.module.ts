import { InternalSecretGuard } from '@app/common';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { HealthController } from './health/health.controller';
import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';

const REQUIRED_ENV = ['PORT', 'DATABASE_URL', 'INTERNAL_SECRET'];

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (env) => {
        const missing = REQUIRED_ENV.filter((k) => !env[k]);
        if (missing.length) throw new Error(`Missing env vars: ${missing.join(', ')}`);
        return env;
      },
    }),
    PrismaModule,
    UsersModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: InternalSecretGuard }],
})
export class AppModule {}
