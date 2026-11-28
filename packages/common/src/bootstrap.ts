import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AllExceptionsFilter } from './filters/all-exceptions.filter';
import { ResponseInterceptor } from './interceptors/response.interceptor';

/** Same setup for every service: validation, error format, response wrapper, Swagger at /docs. */
export async function createApp(module: any, title: string, opts: { rawBody?: boolean } = {}) {
  const app = await NestFactory.create(module, { rawBody: opts.rawBody });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());
  const doc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle(title).setVersion('1.0')
      .addApiKey({ type: 'apiKey', name: 'x-internal-secret', in: 'header' }, 'internal')
      .addApiKey({ type: 'apiKey', name: 'x-user-id', in: 'header' }, 'user-id')
      .addApiKey({ type: 'apiKey', name: 'x-user-role', in: 'header' }, 'user-role')
      .build(),
  );
  SwaggerModule.setup('docs', app, doc);
  app.enableShutdownHooks();
  return app;
}
