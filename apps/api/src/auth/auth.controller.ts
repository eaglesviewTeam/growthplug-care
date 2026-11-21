import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { PrismaService } from '@growthplug-care/db';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { AuthService } from './auth.service';
import { CredentialsService } from './credentials.service';
import {
  AcceptInvitationDto,
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  MfaCodeDto,
  MfaVerifyDto,
  TokenDto,
  UpdateProfileDto,
} from './dto/auth.dto';
import type { SessionContext } from './interfaces/session-context.interface';
import { ProfileService } from './profile.service';

const AUTH_THROTTLE = { default: { limit: 10, ttl: 60_000 } };

function contextOf(request: Request): SessionContext {
  return { ipAddress: request.ip, userAgent: request.headers['user-agent'] };
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly credentials: CredentialsService,
    private readonly profiles: ProfileService,
    private readonly prisma: PrismaService,
  ) {}

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto, @Req() request: Request) {
    return this.auth.login(dto.email, dto.password, contextOf(request));
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('mfa/verify')
  @HttpCode(200)
  verifyMfa(@Body() dto: MfaVerifyDto, @Req() request: Request) {
    return this.auth.verifyMfa(dto.challengeToken, dto.code, contextOf(request));
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('invitation/verify')
  @HttpCode(200)
  verifyInvitation(@Body() dto: TokenDto) {
    return this.credentials.describeToken(dto.token);
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('invitation/accept')
  @HttpCode(200)
  acceptInvitation(@Body() dto: AcceptInvitationDto, @Req() request: Request) {
    return this.credentials.acceptInvitation(dto.token, dto.password, contextOf(request));
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('forgot-password')
  @HttpCode(204)
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.credentials.requestPasswordReset(dto.email);
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('reset-password')
  @HttpCode(204)
  async resetPassword(@Body() dto: AcceptInvitationDto) {
    await this.credentials.resetPassword(dto.token, dto.password);
  }

  @Get('me')
  me(@CurrentUser() user: RequestUser) {
    return this.profiles.forUser(user.id);
  }

  @Patch('me')
  async updateProfile(@CurrentUser() user: RequestUser, @Body() dto: UpdateProfileDto) {
    const current = await this.prisma.user.findFirstOrThrow({ where: { id: user.id } });
    const firstName = dto.firstName?.trim() || current.firstName;
    const lastName = dto.lastName?.trim() || current.lastName;
    await this.prisma.user.update({
      where: { id: user.id },
      data: { firstName, lastName, phone: dto.phone ?? current.phone, displayName: `${firstName} ${lastName}`.trim() },
    });
    return this.profiles.forUser(user.id);
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@CurrentUser() user: RequestUser) {
    await this.auth.logout(user);
  }

  @Post('change-password')
  @HttpCode(204)
  async changePassword(@CurrentUser() user: RequestUser, @Body() dto: ChangePasswordDto) {
    await this.credentials.changePassword(user, dto.currentPassword, dto.newPassword);
  }

  @Get('sessions')
  sessions(@CurrentUser() user: RequestUser) {
    return this.auth.listSessions(user);
  }

  @Delete('sessions/others')
  @HttpCode(204)
  async revokeOthers(@CurrentUser() user: RequestUser) {
    await this.auth.revokeOtherSessions(user);
  }

  @Delete('sessions/:id')
  @HttpCode(204)
  async revokeSession(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.auth.revokeSession(user, id);
  }

  @Post('mfa/enrol')
  beginMfa(@CurrentUser() user: RequestUser) {
    return this.auth.beginMfaEnrolment(user);
  }

  @Post('mfa/confirm')
  @HttpCode(204)
  async confirmMfa(@CurrentUser() user: RequestUser, @Body() dto: MfaCodeDto) {
    await this.auth.confirmMfaEnrolment(user, dto.code);
  }

  @Post('mfa/disable')
  @HttpCode(204)
  async disableMfa(@CurrentUser() user: RequestUser, @Body() dto: MfaCodeDto) {
    await this.auth.disableMfa(user, dto.code);
  }
}
