import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, QueryFailedError } from 'typeorm'
import { Quiz, Question, Lesson, QuestionType } from '@orion/db'
import { CreateQuizDto, UpdateQuizDto, UpdateQuizQuestionDto, CreateQuizQuestionDto, QuizQuestionType } from '@orion/types/dto'

@Injectable()
export class QuizzesService {
  constructor(
    @InjectRepository(Quiz)
    private readonly quizRepository: Repository<Quiz>,
    @InjectRepository(Question)
    private readonly questionRepository: Repository<Question>,
    @InjectRepository(Lesson)
    private readonly lessonRepository: Repository<Lesson>,
  ) {}

  async createQuiz(createQuizDto: CreateQuizDto): Promise<Quiz> {
    // Verify lesson exists
    const lesson = await this.lessonRepository.findOne({ where: { id: createQuizDto.lessonId } })
    if (!lesson) {
      throw new NotFoundException(`Lesson with ID "${createQuizDto.lessonId}" not found`)
    }

    // Check if quiz already exists for this lesson
    const existingQuiz = await this.quizRepository.findOne({ 
      where: { lessonId: createQuizDto.lessonId } 
    })
    if (existingQuiz) {
      throw new ConflictException(`Quiz already exists for lesson "${createQuizDto.lessonId}"`)
    }

    // Create quiz first
    const quizData = {
      title: createQuizDto.title,
      lessonId: createQuizDto.lessonId,
      timeLimitSec: createQuizDto.timeLimitSec
    }

    const quiz = this.quizRepository.create(quizData)
    const savedQuiz = await this.quizRepository.save(quiz)

    // Create questions
    if (createQuizDto.questions && createQuizDto.questions.length > 0) {
      for (const questionDto of createQuizDto.questions) {
        await this.createQuestion(savedQuiz.id, questionDto)
      }
    }

    return this.findById(savedQuiz.id)
  }

  async findAll(): Promise<Quiz[]> {
    return await this.quizRepository.find({
      relations: ['lesson'],
      order: { title: 'ASC' }
    })
  }

  async findById(id: string): Promise<Quiz> {
    const quiz = await this.quizRepository.findOne({
      where: { id },
      relations: ['lesson', 'questions']
    })
    
    if (!quiz) {
      throw new NotFoundException(`Quiz with ID "${id}" not found`)
    }
    
    return quiz
  }

  async findByLessonId(lessonId: string): Promise<Quiz | null> {
    return await this.quizRepository.findOne({
      where: { lessonId },
      relations: ['questions']
    })
  }

  async updateQuiz(id: string, updateQuizDto: UpdateQuizDto): Promise<Quiz> {
    const quiz = await this.findById(id)
    
    await this.quizRepository.update(id, updateQuizDto)
    return this.findById(id)
  }

  async deleteQuiz(id: string): Promise<void> {
    const quiz = await this.findById(id)
    
    // Delete all questions first (cascade should handle this, but being explicit)
    await this.questionRepository.delete({ quizId: id })
    
    const result = await this.quizRepository.delete(id)
    if (result.affected === 0) {
      throw new NotFoundException(`Quiz with ID "${id}" not found`)
    }
  }

  // Question management methods
  async createQuestion(quizId: string, createQuestionDto: CreateQuizQuestionDto): Promise<Question> {
    // Verify quiz exists
    await this.findById(quizId)
    
    // Validate question data based on type
    this.validateQuestionData(createQuestionDto)
    
    // Map QuizQuestionType to database QuestionType
    const questionData = {
      type: this.mapQuestionType(createQuestionDto.type),
      body: createQuestionDto.body,
      optionsJson: createQuestionDto.optionsJson,
      answerJson: createQuestionDto.answerJson,
      marks: createQuestionDto.marks || 1,
      quizId
    }

    const question = this.questionRepository.create(questionData)
    
    try {
      return await this.questionRepository.save(question)
    } catch (error) {
      throw new ConflictException('Failed to create question')
    }
  }

  async updateQuestion(id: string, updateQuestionDto: UpdateQuizQuestionDto): Promise<Question> {
    const question = await this.questionRepository.findOne({ where: { id } })
    if (!question) {
      throw new NotFoundException(`Question with ID "${id}" not found`)
    }

    // Validate updated question data if type-related fields are being updated
    if (updateQuestionDto.optionsJson || updateQuestionDto.answerJson) {
      const updatedQuestion = { ...question, ...updateQuestionDto }
      this.validateQuestionData(updatedQuestion)
    }

    await this.questionRepository.update(id, updateQuestionDto)
    return await this.questionRepository.findOne({ where: { id } }) as Question
  }

  async deleteQuestion(id: string): Promise<void> {
    const result = await this.questionRepository.delete(id)
    if (result.affected === 0) {
      throw new NotFoundException(`Question with ID "${id}" not found`)
    }
  }

  // Utility method to validate question data
  private validateQuestionData(questionData: any): void {
    const { type, optionsJson, answerJson } = questionData

    if (type === QuizQuestionType.MCQ || type === QuizQuestionType.MSQ) {
      if (!optionsJson || !Array.isArray(optionsJson) || optionsJson.length < 2) {
        throw new BadRequestException(`${type} questions must have at least 2 options`)
      }
      if (!answerJson || !Array.isArray(answerJson) || answerJson.length === 0) {
        throw new BadRequestException(`${type} questions must have correct answers`)
      }
      
      // For MCQ, only one answer is allowed
      if (type === QuizQuestionType.MCQ && answerJson.length !== 1) {
        throw new BadRequestException('MCQ questions must have exactly one correct answer')
      }
      
      // Validate that all answers exist in options
      const invalidAnswers = answerJson.filter(answer => !optionsJson.includes(answer))
      if (invalidAnswers.length > 0) {
        throw new BadRequestException('All correct answers must be present in options')
      }
    }

    if (type === QuizQuestionType.TEXT) {
      // TEXT questions don't need predefined answers
      if (optionsJson && optionsJson.length > 0) {
        throw new BadRequestException('TEXT questions should not have options')
      }
    }
  }

  // Get quiz statistics
  async getQuizStatistics(quizId: string): Promise<any> {
    const quiz = await this.findById(quizId)
    
    // This would require joining with QuizSession and Attempt entities
    // For now, returning basic info - can be expanded later
    return {
      quizId: quiz.id,
      title: quiz.title,
      totalQuestions: quiz.questions?.length || 0,
      totalMarks: quiz.questions?.reduce((sum, q) => sum + q.marks, 0) || 0
    }
  }

  // Helper method to map DTO enum to database enum
  private mapQuestionType(dtoType: QuizQuestionType): QuestionType {
    switch (dtoType) {
      case QuizQuestionType.MCQ:
        return QuestionType.MCQ
      case QuizQuestionType.MSQ:
        return QuestionType.MSQ
      case QuizQuestionType.TEXT:
        return QuestionType.TEXT
      default:
        throw new BadRequestException(`Unsupported question type: ${dtoType}`)
    }
  }
}