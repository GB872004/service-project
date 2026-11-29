import { Module } from '@nestjs/common';
import { InternalProjectsController, ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

@Module({
  controllers: [ProjectsController, InternalProjectsController],
  providers: [ProjectsService],
})
export class ProjectsModule {}
