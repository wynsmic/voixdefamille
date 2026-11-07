import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { configureApp } from './bootstrap';
import { ENV } from './config/config.module';
import type { Env } from './config/env';

async function bootstrap() {
  const app = await NestFactory.create(AppModule.forRoot(), {
    bufferLogs: true,
    // Payment webhooks verify their signature on the exact raw body.
    rawBody: true,
  });
  configureApp(app);
  const env = app.get<Env>(ENV);
  await app.listen(env.SERVER_PORT, '0.0.0.0');
  app.get(Logger).log(`memori-api listening on :${env.SERVER_PORT} (${env.NODE_ENV})`);
}

void bootstrap();
