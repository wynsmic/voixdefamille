import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { IdentityService } from '../../application/identity.service';
import type { Principal } from '../../domain/user';
import { CurrentPrincipal } from './current-principal.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';

export class SyncUserDto {
  @IsString() @MaxLength(100) firstname!: string;
  @IsString() @MaxLength(100) lastname!: string;
  @IsOptional() @IsString() @MaxLength(32) phone?: string;
  // Accepted for backward compatibility with the web client, ignored:
  // identity always comes from the verified token.
  @IsOptional() @IsString() sub?: string;
  @IsOptional() @IsString() email?: string;
}

@Controller('auth')
@UseGuards(JwtAuthGuard)
export class AuthController {
  constructor(private readonly identity: IdentityService) {}

  @Post('sync')
  async sync(@CurrentPrincipal() principal: Principal, @Body() body: SyncUserDto) {
    const user = await this.identity.sync(principal, body);
    return { id: user.id };
  }
}
