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
import {
  ArrayMaxSize,
  IsArray,
  IsDefined,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { IdentityService } from '../../../identity/application/identity.service';
import { CurrentPrincipal } from '../../../identity/adapters/http/current-principal.decorator';
import { JwtAuthGuard } from '../../../identity/adapters/http/jwt-auth.guard';
import type { Principal } from '../../../identity/domain/user';
import { ProjectsService } from '../../application/projects.service';
import type { GlossaryKind, ProjectTier } from '../../domain/project';

const PROJECT_TIERS: ProjectTier[] = ['BASIQUE', 'RACONTE', 'INTROSPECTION'];
const GLOSSARY_KINDS: GlossaryKind[] = ['PERSON', 'PLACE', 'OTHER'];

class StorytellerDto {
  @IsString() @IsNotEmpty() @MaxLength(100) firstname!: string;
  @IsString() @IsNotEmpty() @MaxLength(100) lastname!: string;
  /** E.164, e.g. +33612345678 */
  @Matches(/^\+[1-9]\d{6,14}$/) phone!: string;
}

class WeeklySlotDto {
  /** ISO weekday: 1 = Monday … 7 = Sunday */
  @IsInt() @Min(1) @Max(7) weekday!: number;
  /** Local time, 24h */
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) time!: string;
  @IsOptional() @IsString() @MaxLength(64) timezone: string = 'Europe/Paris';
}

class GlossaryTermDto {
  @IsString() @IsNotEmpty() @MaxLength(100) term!: string;
  @IsOptional() @IsIn(GLOSSARY_KINDS) kind: GlossaryKind = 'OTHER';
  @IsOptional() @IsString() @MaxLength(500) note?: string;
}

export class CreateProjectDto {
  @IsString() @IsNotEmpty() @MaxLength(200) title!: string;
  @IsOptional() @IsIn(PROJECT_TIERS) tier: ProjectTier = 'RACONTE';
  @IsDefined() @ValidateNested() @Type(() => StorytellerDto) storyteller!: StorytellerDto;
  @IsOptional() @IsObject() @ValidateNested() @Type(() => WeeklySlotDto) slot?: WeeklySlotDto;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => GlossaryTermDto)
  glossary?: GlossaryTermDto[];
}

export class ReplaceGlossaryDto {
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => GlossaryTermDto)
  terms!: GlossaryTermDto[];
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

  @Put(':id/glossary')
  async replaceGlossary(
    @CurrentPrincipal() principal: Principal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplaceGlossaryDto,
  ) {
    const user = await this.identity.requireUser(principal);
    return this.projects.replaceGlossary(user.id, id, dto.terms);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentPrincipal() principal: Principal, @Param('id', ParseUUIDPipe) id: string) {
    const user = await this.identity.requireUser(principal);
    await this.projects.delete(user.id, id);
  }
}
