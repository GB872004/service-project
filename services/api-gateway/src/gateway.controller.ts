import { ResponseInterceptor, SkipInternalSecret } from '@app/common';
import { All, Controller, Get, NotFoundException, Req, Res, UseInterceptors } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { proxy } from './proxy';
import { findService, SERVICES, serviceUrl } from './routes';

@ApiExcludeController()
@Controller()
export class GatewayController {
  @Get('health')
  @UseInterceptors(ResponseInterceptor)
  @SkipInternalSecret()
  health() {
    return { status: 'ok', service: 'api-gateway' };
  }

  /** Health of the whole system in one call. */
  @Get('api/health')
  @UseInterceptors(ResponseInterceptor)
  async allHealth() {
    const entries = await Promise.all(
      SERVICES.map(async (s) => {
        try {
          const r = await fetch(`${serviceUrl(s)}/health`, { signal: AbortSignal.timeout(2000) });
          return [s.name, r.ok ? 'up' : 'down'] as const;
        } catch {
          return [s.name, 'down'] as const;
        }
      }),
    );
    const services = Object.fromEntries(entries);
    return { status: entries.every(([, v]) => v === 'up') ? 'ok' : 'degraded', services };
  }

  @All('api/*path')
  forward(@Req() req: any, @Res() res: any) {
    if (!findService(req.url)) throw new NotFoundException(`No service for ${req.path}`);
    return proxy(req, res, (err: any) => { if (err) throw err; });
  }
}
