import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import type { Principal } from '../../domain/user';
import { TokenVerifier } from '../../application/token-verifier';

export type AuthenticatedRequest = Request & { principal: Principal };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly verifier: TokenVerifier) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    try {
      req.principal = await this.verifier.verify(scheme === 'Bearer' ? token : undefined);
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or missing token');
    }
  }
}
