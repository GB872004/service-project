import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { GatewayController } from './gateway.controller';
import { isRateLimited } from './routes';

@Module({
  imports: [
    // Brute-force protection on login/signup only; refresh and logout are normal app traffic.
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: Number(process.env.AUTH_RATE_LIMIT_PER_MINUTE ?? 10) }],
      skipIf: (ctx) => !isRateLimited(ctx.switchToHttp().getRequest().path),
      errorMessage: 'Too many attempts. Please wait a minute and try again.',
    }),
  ],
  controllers: [GatewayController],
})
export class AppModule {}
