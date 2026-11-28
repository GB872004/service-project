import { INTERNAL_SECRET_HEADER } from '@app/common';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { findService, serviceUrl } from './routes';

/**
 * Streaming reverse proxy (works for JSON and file uploads alike).
 * /api/projects/health is special-cased to the service's root /health.
 */
export const proxy = createProxyMiddleware({
  target: 'http://unused', // real target is chosen per request by `router`
  changeOrigin: true,
  router: (req) => serviceUrl(findService(req.url!)!),
  pathRewrite: (path) => {
    const rest = path.replace(/^\/api/, '');
    return /^\/[^/?]+\/health(\?.*)?$/.test(rest) ? '/health' : rest;
  },
  on: {
    proxyReq: (proxyReq) => {
      proxyReq.setHeader(INTERNAL_SECRET_HEADER, process.env.INTERNAL_SECRET ?? '');
    },
    error: (err, _req, res: any) => {
      res.writeHead?.(502, { 'content-type': 'application/json' });
      res.end?.(JSON.stringify({
        success: false,
        error: { code: 'BAD_GATEWAY', message: `Upstream unavailable: ${err.message || (err as any).code}` },
        timestamp: new Date().toISOString(),
      }));
    },
  },
});
