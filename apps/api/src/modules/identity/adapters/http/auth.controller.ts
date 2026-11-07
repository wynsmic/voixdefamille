import { Body, Controller, Get, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { IsEmail, IsNotEmpty, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { IdentityService } from '../../application/identity.service';
import { SignInService } from '../../application/sign-in.service';
import type { Principal } from '../../domain/user';
import { CurrentPrincipal } from './current-principal.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';

export class SyncUserDto {
  @IsString() @MaxLength(100) firstname!: string;
  @IsString() @MaxLength(100) lastname!: string;
  @IsOptional() @IsString() @MaxLength(32) phone?: string;
}

export class RequestLinkDto {
  @IsEmail() @MaxLength(254) email!: string;
  @IsOptional() @IsString() @MaxLength(100) firstname?: string;
  @IsOptional() @IsString() @MaxLength(100) lastname?: string;
  @IsOptional() @IsString() @MaxLength(500) redirectPath?: string;
}

export class VerifyLinkDto {
  @IsString() @Length(20, 200) token!: string;
}

export class RefreshDto {
  @IsString() @IsNotEmpty() @MaxLength(200) refreshToken!: string;
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly identity: IdentityService,
    private readonly signIn: SignInService,
  ) {}

  /** Always 202: the answer never reveals whether an account exists. */
  @Post('magic-link')
  @HttpCode(202)
  async requestLink(@Body() dto: RequestLinkDto, @Req() req: Request) {
    await this.signIn.requestLink({ ...dto, requestIp: req.ip });
    return { status: 'sent' };
  }

  @Post('magic-link/verify')
  @HttpCode(200)
  async verifyLink(@Body() dto: VerifyLinkDto) {
    const { user, ...session } = await this.signIn.verifyLink(dto.token);
    return {
      ...session,
      user: { id: user.id, firstname: user.firstname, lastname: user.lastname, email: user.email },
    };
  }

  @Post('refresh')
  @HttpCode(200)
  refresh(@Body() dto: RefreshDto) {
    return this.signIn.refresh(dto.refreshToken);
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Body() dto: RefreshDto) {
    await this.signIn.logout(dto.refreshToken);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentPrincipal() principal: Principal) {
    return this.identity.requireUser(principal);
  }

  /** Test-issuer principals (local dev, CI, staging e2e) create their user here. */
  @Post('sync')
  @UseGuards(JwtAuthGuard)
  async sync(@CurrentPrincipal() principal: Principal, @Body() body: SyncUserDto) {
    const user = await this.identity.sync(principal, body);
    return { id: user.id };
  }
}
