import { Module } from '@nestjs/common';
import { ENV } from '../../config/config.module';
import type { Env } from '../../config/env';
import { AuthController } from './adapters/http/auth.controller';
import { JwtAuthGuard } from './adapters/http/jwt-auth.guard';
import { DisabledMailer } from './adapters/mail/disabled.mailer';
import { LogMailer } from './adapters/mail/log.mailer';
import { SesMailer } from './adapters/mail/ses.mailer';
import { PrismaLoginTokenRepository } from './adapters/persistence/prisma-login-token.repository';
import { PrismaRefreshSessionRepository } from './adapters/persistence/prisma-refresh-session.repository';
import { PrismaUserRepository } from './adapters/persistence/prisma-user.repository';
import { AccessTokens } from './application/access-tokens';
import { IdentityService } from './application/identity.service';
import { SignInService } from './application/sign-in.service';
import { TokenVerifier } from './application/token-verifier';
import { LOGIN_TOKEN_REPOSITORY, MAILER, REFRESH_SESSION_REPOSITORY } from './domain/sign-in';
import { USER_REPOSITORY } from './domain/user';

@Module({
  controllers: [AuthController],
  providers: [
    AccessTokens,
    TokenVerifier,
    JwtAuthGuard,
    IdentityService,
    SignInService,
    { provide: USER_REPOSITORY, useClass: PrismaUserRepository },
    { provide: LOGIN_TOKEN_REPOSITORY, useClass: PrismaLoginTokenRepository },
    { provide: REFRESH_SESSION_REPOSITORY, useClass: PrismaRefreshSessionRepository },
    {
      provide: MAILER,
      inject: [ENV],
      useFactory: (env: Env) => {
        if (env.MAIL_TRANSPORT === 'ses') return new SesMailer(env);
        if (env.MAIL_TRANSPORT === 'disabled') return new DisabledMailer();
        return new LogMailer();
      },
    },
  ],
  exports: [TokenVerifier, JwtAuthGuard, IdentityService, MAILER],
})
export class IdentityModule {}
