import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { EnrollmentsService } from './enrollments.service'
import { EnrollmentsController } from './enrollments.controller'
import { Enrollment, User, Course, Batch, Progress } from '@orion/db'

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Enrollment,
      User,
      Course,
      Batch,
      Progress
    ])
  ],
  controllers: [EnrollmentsController],
  providers: [EnrollmentsService],
  exports: [EnrollmentsService]
})
export class EnrollmentsModule {}