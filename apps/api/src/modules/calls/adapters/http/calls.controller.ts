import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { CurrentPrincipal } from '../../../identity/adapters/http/current-principal.decorator';
import { JwtAuthGuard } from '../../../identity/adapters/http/jwt-auth.guard';
import { IdentityService } from '../../../identity/application/identity.service';
import type { Principal } from '../../../identity/domain/user';
import { CallsService } from '../../application/calls.service';

@Controller('calls')
@UseGuards(JwtAuthGuard)
export class CallsController {
  constructor(
    private readonly calls: CallsService,
    private readonly identity: IdentityService,
  ) {}

  @Get()
  async list(
    @CurrentPrincipal() principal: Principal,
    @Query('projectId', ParseUUIDPipe) projectId: string,
  ) {
    const user = await this.identity.requireUser(principal);
    return this.calls.listForProject(user.id, projectId);
  }

  @Get(':id')
  async get(@CurrentPrincipal() principal: Principal, @Param('id', ParseUUIDPipe) id: string) {
    const user = await this.identity.requireUser(principal);
    return this.calls.get(user.id, id);
  }
}
