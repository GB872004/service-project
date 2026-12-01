import { createApp } from '@app/common';
import { AppModule } from './app.module';

process.env.NOTIFICATION_SERVICE_URL ??= 'http://localhost:3003';

async function bootstrap() {
  const app = await createApp(AppModule, 'Auth Service');
  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port, '0.0.0.0');
  console.log(`Service listening on :${port}  (docs: /docs)`);
}
bootstrap();
