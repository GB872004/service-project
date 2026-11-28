import { AllExceptionsFilter } from '@app/common';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { SERVICES } from './routes';

async function bootstrap() {
  for (const k of ['JWT_ACCESS_SECRET', 'INTERNAL_SECRET']) if (!process.env[k]) throw new Error(`Missing env var ${k}`);

  // bodyParser off: the proxy must stream the raw body (JSON and multipart uploads) untouched.
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.enableCors({ origin: (process.env.CORS_ORIGIN ?? 'http://localhost:5173').split(',') });
  app.useGlobalFilters(new AllExceptionsFilter());

  const log = new Logger('HTTP');
  app.use((req: any, res: any, next: () => void) => {
    const start = Date.now();
    res.on('finish', () =>
      log.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms user=${req.user?.userId ?? '-'}`),
    );
    next();
  });

  // /docs: one Swagger UI with a dropdown of every service's API.
  const doc = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle('API Gateway').build());
  SwaggerModule.setup('docs', app, doc, {
    explorer: true,
    swaggerOptions: { urls: SERVICES.map((s) => ({ name: `${s.name}-service`, url: `/docs-services/${s.name}` })) },
  });

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, '0.0.0.0');
  console.log(`API gateway listening on :${port}  (docs: /docs)`);
}
bootstrap();
