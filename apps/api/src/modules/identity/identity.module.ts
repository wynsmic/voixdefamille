import { Module } from '@nestjs/common';
import { AuthController } from './adapters/http/auth.controller';
import { JwtAuthGuard } from './adapters/http/jwt-auth.guard';
import { PrismaUserRepository } from './adapters/persistence/prisma-user.repository';
import { IdentityService } from './application/identity.service';
import { TokenVerifier } from './application/token-verifier';
import { USER_REPOSITORY } from './domain/user';

@Module({
  controllers: [AuthController],
  providers: [
    TokenVerifier,
    JwtAuthGuard,
    IdentityService,
    { provide: USER_REPOSITORY, useClass: PrismaUserRepository },
  ],
  exports: [TokenVerifier, JwtAuthGuard, IdentityService],
})
export class IdentityModule {}
