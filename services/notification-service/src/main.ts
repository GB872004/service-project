import { createApp } from '@app/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await createApp(AppModule, 'Notification Service'); // <- rename
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, '0.0.0.0');
  console.log(`Service listening on :${port}  (docs: /docs)`);
}
bootstrap();
