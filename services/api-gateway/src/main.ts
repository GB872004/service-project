import { AllExceptionsFilter } from '@app/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  // bodyParser off: the proxy must stream the raw body (JSON and multipart uploads) untouched.
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.useGlobalFilters(new AllExceptionsFilter());
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, '0.0.0.0');
  console.log(`API gateway listening on :${port}`);
}
bootstrap();
