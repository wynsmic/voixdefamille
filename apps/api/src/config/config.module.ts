import { DynamicModule, Global, Module } from '@nestjs/common';
import { existsSync } from 'fs';
import { validateEnv, type Env } from './env';

export const ENV = Symbol('ENV');

/** Loads `.env` (local dev only — deployed envs inject real variables) and validates it. */
export function loadEnv(): Env {
  if (existsSync('.env')) process.loadEnvFile('.env');
  return validateEnv(process.env);
}

@Global()
@Module({})
export class AppConfigModule {
  /** Pass an explicit Env in tests; otherwise read and validate process.env. */
  static forRoot(env?: Env): DynamicModule {
    return {
      module: AppConfigModule,
      providers: [{ provide: ENV, useFactory: () => env ?? loadEnv() }],
      exports: [ENV],
    };
  }
}
