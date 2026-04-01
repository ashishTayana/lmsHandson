import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Quiz, Question, Lesson } from '@orion/db'
import { QuizzesService } from './quizzes.service'
import { QuizzesController } from './quizzes.controller'

@Module({
  imports: [
    TypeOrmModule.forFeature([Quiz, Question, Lesson])
  ],
  controllers: [QuizzesController],
  providers: [QuizzesService],
  exports: [QuizzesService]
})
export class QuizzesModule {}