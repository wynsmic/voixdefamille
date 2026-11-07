import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { IsEmail, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { ENV } from '../../../../config/config.module';
import type { Env } from '../../../../config/env';
import { REFRESH_TTL_MS } from '../../domain/sign-in';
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

/**
 * The refresh token lives only in an HttpOnly cookie scoped to /api/v1/auth (never readable by
 * scripts). SameSite=Strict plus a required custom header (which forces a CORS preflight) guard
 * refresh and logout against cross-site requests.
 */
export const REFRESH_COOKIE = 'vdf_refresh';
export const CSRF_HEADER = 'x-vdf-csrf';
const COOKIE_PATH = '/api/v1/auth';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly identity: IdentityService,
    private readonly signIn: SignInService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  private cookieOptions() {
    return {
      httpOnly: true,
      secure: this.env.NODE_ENV === 'staging' || this.env.NODE_ENV === 'production',
      sameSite: 'strict' as const,
      path: COOKIE_PATH,
    };
  }

  private setRefreshCookie(res: Response, token: string) {
    res.cookie(REFRESH_COOKIE, token, { ...this.cookieOptions(), maxAge: REFRESH_TTL_MS });
  }

  /** Cookie-setting and cookie-reading endpoints only answer requests carrying the custom header. */
  private assertCsrfHeader(req: Request) {
    if (req.headers[CSRF_HEADER] !== '1') throw new UnauthorizedException('Missing CSRF header');
  }

  private readRefreshCookie(req: Request): string {
    this.assertCsrfHeader(req);
    const token = (req.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE];
    if (!token) throw new UnauthorizedException('Session expired — sign in again');
    return token;
  }

  /** Always 202: the answer never reveals whether an account exists. */
  @Post('magic-link')
  @HttpCode(202)
  async requestLink(@Body() dto: RequestLinkDto, @Req() req: Request) {
    await this.signIn.requestLink({ ...dto, requestIp: req.ip });
    return { status: 'sent' };
  }

  @Post('magic-link/verify')
  @HttpCode(200)
  async verifyLink(
    @Body() dto: VerifyLinkDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    // Prevents login CSRF: a cross-site form cannot plant an attacker's session cookie.
    this.assertCsrfHeader(req);
    const { user, refreshToken, ...session } = await this.signIn.verifyLink(dto.token);
    this.setRefreshCookie(res, refreshToken);
    return {
      ...session,
      user: { id: user.id, firstname: user.firstname, lastname: user.lastname, email: user.email },
    };
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { refreshToken, ...session } = await this.signIn.refresh(this.readRefreshCookie(req));
    this.setRefreshCookie(res, refreshToken);
    return session;
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    this.assertCsrfHeader(req);
    const token = (req.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE];
    if (token) await this.signIn.logout(token);
    res.clearCookie(REFRESH_COOKIE, this.cookieOptions());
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
