import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { QuizSession, Quiz, Question, Attempt, User } from '@orion/db'
import { QuizSessionsService } from './quiz-sessions.service'
import { QuizSessionsController } from './quiz-sessions.controller'

@Module({
  imports: [
    TypeOrmModule.forFeature([QuizSession, Quiz, Question, Attempt, User])
  ],
  controllers: [QuizSessionsController],
  providers: [QuizSessionsService],
  exports: [QuizSessionsService]
})
export class QuizSessionsModule {}