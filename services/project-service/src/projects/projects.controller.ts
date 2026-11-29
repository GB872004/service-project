import { CurrentUser, CurrentUserData } from '@app/common';
import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import { AssignFreelancerDto, CreateProjectDto, ListProjectsQuery, UpdateProjectDto } from './dto';
import { ProjectsService } from './projects.service';

@ApiTags('projects')
@ApiSecurity('internal')
@ApiSecurity('user-id')
@ApiSecurity('user-role')
@Controller('projects')
export class ProjectsController {
  constructor(private readonly service: ProjectsService) {}

  @Post()
  create(@CurrentUser() user: CurrentUserData, @Body() dto: CreateProjectDto) {
    return this.service.create(user, dto);
  }

  @Get()
  list(@CurrentUser() user: CurrentUserData, @Query() q: ListProjectsQuery) {
    return this.service.list(user, q);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.service.update(user, id, dto);
  }

  @Patch(':id/assign-freelancer')
  assignFreelancer(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignFreelancerDto,
  ) {
    return this.service.assignFreelancer(user, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: CurrentUserData, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(user, id);
  }
}

/** Service-to-service only. Not reachable through the gateway. */
@ApiTags('internal')
@ApiSecurity('internal')
@Controller('internal/projects')
export class InternalProjectsController {
  constructor(private readonly service: ProjectsService) {}

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.findOne(id);
  }
}
