import { createApp } from '@app/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await createApp(AppModule, 'User Service');
  const port = Number(process.env.PORT ?? 3002);
  await app.listen(port, '0.0.0.0');
  console.log(`Service listening on :${port}  (docs: /docs)`);
}
bootstrap();
