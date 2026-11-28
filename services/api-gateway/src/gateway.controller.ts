import { ResponseInterceptor } from '@app/common';
import { All, Controller, Get, NotFoundException, Param, Req, Res, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { JwtAuthGuard, RolesGuard } from './guards';
import { proxy } from './proxy';
import { findService, SERVICES, serviceUrl } from './routes';

@ApiExcludeController()
@Controller()
export class GatewayController {
  @Get('health')
  @UseInterceptors(ResponseInterceptor)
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

  /** A service's OpenAPI doc, rewritten so "Try it out" in /docs goes through the gateway. */
  @Get('docs-services/:name')
  async serviceDocs(@Param('name') name: string) {
    const s = SERVICES.find((x) => x.name === name);
    if (!s) throw new NotFoundException(`Unknown service ${name}`);
    const doc: any = await fetch(`${serviceUrl(s)}/docs-json`, { signal: AbortSignal.timeout(3000) })
      .then((r) => r.json())
      .catch(() => {
        throw new NotFoundException(`${name}-service is not running`);
      });
    doc.servers = [{ url: '/api' }];
    doc.components = { ...doc.components, securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } } };
    doc.security = [{ bearer: [] }];
    return doc;
  }

  @All('api/*path')
  @UseGuards(ThrottlerGuard, JwtAuthGuard, RolesGuard)
  forward(@Req() req: any, @Res() res: any) {
    if (!findService(req.url)) throw new NotFoundException(`No service for ${req.path}`);
    return proxy(req, res);
  }
}
