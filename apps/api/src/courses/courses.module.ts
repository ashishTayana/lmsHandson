import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { CoursesService } from './courses.service'
import { CoursesController } from './courses.controller'
import { Course, Module as ModuleEntity, Lesson } from '@orion/db'
import { CurriculumModule } from '../curriculum/curriculum.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([Course, ModuleEntity, Lesson]),
    CurriculumModule
  ],
  controllers: [CoursesController],
  providers: [CoursesService],
  exports: [CoursesService],
})
export class CoursesModule {}