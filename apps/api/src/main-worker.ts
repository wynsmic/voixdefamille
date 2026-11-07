import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { loadEnv } from './config/config.module';

/** Background worker (APP_ROLE=worker): outbox relay and job consumers, no HTTP. */
async function bootstrap() {
  const env = loadEnv();
  const app = await NestFactory.createApplicationContext(
    AppModule.forRoot({ ...env, APP_ROLE: 'worker' }),
    { bufferLogs: true },
  );
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
  app.get(Logger).log(`memori-worker started (${env.NODE_ENV})`);
}

bootstrap().catch((err: unknown) => {
  // eslint-disable-next-line no-console
  console.error('memori-worker failed to start', err);
  process.exit(1);
});
