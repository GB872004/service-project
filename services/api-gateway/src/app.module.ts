import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { GatewayController } from './gateway.controller';

@Module({
  imports: [
    // Rate limit only the auth routes (brute-force protection on login/signup).
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: Number(process.env.AUTH_RATE_LIMIT_PER_MINUTE ?? 10) }],
      skipIf: (ctx) => !ctx.switchToHttp().getRequest().path.startsWith('/api/auth/'),
    }),
  ],
  controllers: [GatewayController],
})
export class AppModule {}
