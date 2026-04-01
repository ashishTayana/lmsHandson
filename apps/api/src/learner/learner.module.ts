import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { LearnerController } from './learner.controller'
import { LearnerService } from './learner.service'
import { LearnersController } from '../learners/learners.controller'
import { User, Course, Enrollment, Curriculum, Section, Material, MaterialProgress } from '@orion/db'

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Course, Enrollment, Curriculum, Section, Material, MaterialProgress])
  ],
  controllers: [LearnerController, LearnersController],
  providers: [LearnerService],
  exports: [LearnerService]
})
export class LearnerModule {}