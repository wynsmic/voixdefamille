import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { CurrentPrincipal } from '../../../identity/adapters/http/current-principal.decorator';
import { JwtAuthGuard } from '../../../identity/adapters/http/jwt-auth.guard';
import { IdentityService } from '../../../identity/application/identity.service';
import type { Principal } from '../../../identity/domain/user';
import { SessionsService } from '../../application/sessions.service';

@Controller()
@UseGuards(JwtAuthGuard)
export class SessionsController {
  constructor(
    private readonly sessions: SessionsService,
    private readonly identity: IdentityService,
  ) {}

  @Get('projects/:projectId/sessions')
  async list(
    @CurrentPrincipal() principal: Principal,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    const user = await this.identity.requireUser(principal);
    return this.sessions.listForProject(user.id, projectId);
  }

  @Get('sessions/:id')
  async get(@CurrentPrincipal() principal: Principal, @Param('id', ParseUUIDPipe) id: string) {
    const user = await this.identity.requireUser(principal);
    return this.sessions.get(user.id, id);
  }
}
