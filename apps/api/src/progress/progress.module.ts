import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ProgressService } from './progress.service'
import { ProgressController } from './progress.controller'
import { Progress, User, Lesson, Course, Module as CourseModule, Enrollment, MaterialProgress } from '@orion/db'

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Progress,
      User,
      Lesson,
      Course,
      CourseModule,
      Enrollment,
      MaterialProgress
    ])
  ],
  controllers: [ProgressController],
  providers: [ProgressService],
  exports: [ProgressService]
})
export class ProgressModule {}