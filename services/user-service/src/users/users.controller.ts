import { CurrentUser, CurrentUserData, Role } from '@app/common';
import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import {
  CreateInternalUserDto,
  ListFreelancersQueryDto,
  ListUsersQueryDto,
  UpdateProfileDto,
  UpdateUserRoleDto,
  UpdateUserStatusDto,
} from './dto';
import { UsersService } from './users.service';

function assertAdmin(user: CurrentUserData) {
  if (user.role !== Role.ADMIN) {
    throw new ForbiddenException('Admin role required');
  }
}

/** Public & user-facing profile endpoints, routed through gateway at /api/users/... */
@ApiTags('users')
@ApiSecurity('internal')
@ApiSecurity('user-id')
@ApiSecurity('user-role')
@Controller('users')
export class UsersController {
  constructor(private readonly service: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get current user profile' })
  getMe(@CurrentUser('userId') userId: string) {
    return this.service.getMe(userId);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update current user profile' })
  updateMe(@CurrentUser('userId') userId: string, @Body() dto: UpdateProfileDto) {
    return this.service.updateMe(userId, dto);
  }

  @Get('freelancers')
  @ApiOperation({ summary: 'List active freelancers (for project assignment)' })
  listFreelancers(@Query() q: ListFreelancersQueryDto) {
    return this.service.listFreelancers(q);
  }

  @Get('admin/stats')
  @ApiOperation({ summary: 'Admin: platform user statistics' })
  getAdminStats(@CurrentUser() user: CurrentUserData) {
    assertAdmin(user);
    return this.service.getAdminStats();
  }

  @Get('admin/users')
  @ApiOperation({ summary: 'Admin: list all users with optional filters' })
  listAdminUsers(@CurrentUser() user: CurrentUserData, @Query() q: ListUsersQueryDto) {
    assertAdmin(user);
    return this.service.listAdminUsers(q);
  }

  @Patch('admin/users/:id/role')
  @ApiOperation({ summary: 'Admin: change a user role' })
  updateRole(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserRoleDto,
  ) {
    assertAdmin(user);
    return this.service.updateRole(user.userId, id, dto);
  }

  @Patch('admin/users/:id/status')
  @ApiOperation({ summary: 'Admin: suspend or activate a user' })
  updateStatus(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    assertAdmin(user);
    return this.service.updateStatus(user.userId, id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get public profile of a user by id' })
  getPublicProfile(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getPublicProfile(id);
  }
}

/** Service-to-service only. Unreachable from the API gateway. */
@ApiTags('internal')
@ApiSecurity('internal')
@Controller('internal/users')
export class InternalUsersController {
  constructor(private readonly service: UsersService) {}

  @Post()
  @ApiOperation({ summary: 'Internal: create user profile on signup' })
  create(@Body() dto: CreateInternalUserDto) {
    return this.service.createInternal(dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Internal: get user status and role by id' })
  getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getInternalById(id);
  }
}
