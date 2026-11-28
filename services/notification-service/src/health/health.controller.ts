import { SkipInternalSecret } from '@app/common';
import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

@ApiTags('health')
@Controller('health')
export class HealthController {
  @Get()
  @SkipInternalSecret()
  check() {
    return { status: 'ok', service: process.env.SERVICE_NAME ?? 'notification-service' };
  }
}
