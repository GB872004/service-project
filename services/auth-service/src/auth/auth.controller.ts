import { CurrentUser } from '@app/common';
import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { ChangePasswordDto, LoginDto, RefreshDto, SignupDto } from './dto';

/** Auth endpoints routed through gateway at /api/auth/... */
@ApiTags('auth')
@ApiSecurity('internal')
@Controller('auth')
export class AuthController {
  constructor(private readonly service: AuthService) {}

  @Post('signup')
  @ApiOperation({ summary: 'Register a new client or freelancer account' })
  signup(@Body() dto: SignupDto) {
    return this.service.signup(dto);
  }

  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Authenticate with email and password' })
  login(@Body() dto: LoginDto) {
    return this.service.login(dto);
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Rotate refresh token and issue a fresh access token' })
  refresh(@Body() dto: RefreshDto) {
    return this.service.refresh(dto);
  }

  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'Revoke a refresh token' })
  logout(@Body() dto: RefreshDto) {
    return this.service.logout(dto);
  }

  @Post('change-password')
  @HttpCode(200)
  @ApiSecurity('user-id')
  @ApiSecurity('user-role')
  @ApiOperation({ summary: 'Change password for the logged-in user and rotate sessions' })
  changePassword(@CurrentUser('userId') userId: string, @Body() dto: ChangePasswordDto) {
    return this.service.changePassword(userId, dto);
  }
}

/** Service-to-service only. Unreachable from the API gateway. */
@ApiTags('internal')
@ApiSecurity('internal')
@Controller('internal/auth')
export class InternalAuthController {
  constructor(private readonly service: AuthService) {}

  @Post('revoke-user/:userId')
  @HttpCode(200)
  @ApiOperation({ summary: 'Internal: revoke all active refresh tokens for a suspended user' })
  revokeUser(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.service.revokeAllForUser(userId);
  }
}
