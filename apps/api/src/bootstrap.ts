import { INestApplication, ValidationPipe } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import type { Server, ServerOptions } from 'socket.io';
import { ENV } from './config/config.module';
import type { Env } from './config/env';

class CorsIoAdapter extends IoAdapter {
  constructor(
    app: INestApplication,
    private readonly origins: string[],
  ) {
    super(app);
  }
  override createIOServer(port: number, options?: ServerOptions): Server {
    return super.createIOServer(port, {
      ...options,
      cors: { origin: this.origins, credentials: true },
    }) as Server;
  }
}

/** Shared by main.ts and integration tests so both run the exact same pipeline. */
export function configureApp(app: INestApplication): void {
  const env = app.get<Env>(ENV);
  app.useLogger(app.get(Logger));
  app.use(helmet());
  app.enableCors({ origin: env.CORS_ORIGINS, credentials: true });
  // whitelist: unknown fields are stripped (prevents mass assignment) while
  // staying compatible with clients that send whole objects.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useWebSocketAdapter(new CorsIoAdapter(app, env.CORS_ORIGINS));
  app.enableShutdownHooks();
}
