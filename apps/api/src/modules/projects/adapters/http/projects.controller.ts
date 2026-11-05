import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsNotEmpty, IsString, Matches, MaxLength, ValidateNested } from 'class-validator';
import { IdentityService } from '../../../identity/application/identity.service';
import { CurrentPrincipal } from '../../../identity/adapters/http/current-principal.decorator';
import { JwtAuthGuard } from '../../../identity/adapters/http/jwt-auth.guard';
import type { Principal } from '../../../identity/domain/user';
import { ProjectsService } from '../../application/projects.service';

class IntervieweeDto {
  @IsString() @IsNotEmpty() @MaxLength(100) firstname!: string;
  @IsString() @IsNotEmpty() @MaxLength(100) lastname!: string;
  /** E.164, e.g. +33612345678 */
  @Matches(/^\+[1-9]\d{6,14}$/) phone!: string;
}

export class CreateProjectDto {
  @IsString() @IsNotEmpty() @MaxLength(200) title!: string;
  @ValidateNested() @Type(() => IntervieweeDto) interviewee!: IntervieweeDto;
}

/** Only the title is editable through this endpoint; anything else is stripped. */
export class UpdateProjectDto {
  @IsString() @IsNotEmpty() @MaxLength(200) title!: string;
}

@Controller('projects')
@UseGuards(JwtAuthGuard)
export class ProjectsController {
  constructor(
    private readonly projects: ProjectsService,
    private readonly identity: IdentityService,
  ) {}

  @Post()
  async create(@CurrentPrincipal() principal: Principal, @Body() dto: CreateProjectDto) {
    const user = await this.identity.requireUser(principal);
    return this.projects.create({ ...dto, ownerUserId: user.id });
  }

  @Get()
  async list(@CurrentPrincipal() principal: Principal) {
    const user = await this.identity.requireUser(principal);
    return this.projects.listForUser(user.id);
  }

  @Get(':id')
  async get(@CurrentPrincipal() principal: Principal, @Param('id', ParseUUIDPipe) id: string) {
    const user = await this.identity.requireUser(principal);
    return this.projects.get(user.id, id);
  }

  @Put(':id')
  async update(
    @CurrentPrincipal() principal: Principal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
  ) {
    const user = await this.identity.requireUser(principal);
    return this.projects.rename(user.id, id, dto.title);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentPrincipal() principal: Principal, @Param('id', ParseUUIDPipe) id: string) {
    const user = await this.identity.requireUser(principal);
    await this.projects.delete(user.id, id);
  }
}
