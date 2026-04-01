import { Injectable, NotFoundException, ConflictException, BadRequestException, ForbiddenException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, QueryFailedError } from 'typeorm'
import { QuizSession, QuizSessionStatus, Quiz, Question, Attempt, User, QuestionType } from '@orion/db'
import { 
  StartQuizSessionDto, 
  SubmitAnswerDto, 
  SubmitQuizSessionDto, 
  ManualGradeDto,
  QuizSessionResponseDto 
} from '@orion/types/dto'

@Injectable()
export class QuizSessionsService {
  constructor(
    @InjectRepository(QuizSession)
    private readonly sessionRepository: Repository<QuizSession>,
    @InjectRepository(Quiz)
    private readonly quizRepository: Repository<Quiz>,
    @InjectRepository(Question)
    private readonly questionRepository: Repository<Question>,
    @InjectRepository(Attempt)
    private readonly attemptRepository: Repository<Attempt>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>
  ) {}

  async startSession(userId: string, startSessionDto: StartQuizSessionDto): Promise<QuizSession> {
    // Verify quiz exists
    const quiz = await this.quizRepository.findOne({
      where: { id: startSessionDto.quizId },
      relations: ['questions']
    })
    if (!quiz) {
      throw new NotFoundException(`Quiz with ID "${startSessionDto.quizId}" not found`)
    }

    // Check if user has an ongoing session for this quiz
    const existingSession = await this.sessionRepository.findOne({
      where: { 
        userId, 
        quizId: startSessionDto.quizId, 
        status: QuizSessionStatus.IN_PROGRESS 
      }
    })

    if (existingSession) {
      throw new ConflictException('You already have an ongoing session for this quiz')
    }

    // Calculate max marks
    const maxMarks = quiz.questions.reduce((sum, q) => sum + q.marks, 0)

    // Get attempt number (count of all previous sessions for this user and quiz)
    const attemptCount = await this.sessionRepository.count({
      where: { userId, quizId: startSessionDto.quizId }
    })

    const sessionData = {
      userId,
      quizId: startSessionDto.quizId,
      status: QuizSessionStatus.IN_PROGRESS,
      totalMarks: 0,
      maxMarks,
      percentage: 0,
      timeSpentSec: 0,
      attemptNumber: attemptCount + 1
    }

    const session = this.sessionRepository.create(sessionData)
    return await this.sessionRepository.save(session)
  }

  async getSession(sessionId: string, userId?: string): Promise<QuizSession> {
    const session = await this.sessionRepository.findOne({
      where: { id: sessionId },
      relations: ['quiz', 'quiz.questions', 'user']
    })

    if (!session) {
      throw new NotFoundException(`Quiz session with ID "${sessionId}" not found`)
    }

    // If userId is provided, ensure user owns this session (for learners)
    if (userId && session.userId !== userId) {
      throw new ForbiddenException('You can only access your own quiz sessions')
    }

    return session
  }

  async submitAnswer(userId: string, submitAnswerDto: SubmitAnswerDto): Promise<Attempt> {
    const { sessionId, questionId, answerJson } = submitAnswerDto

    // Verify session belongs to user and is in progress
    const session = await this.getSession(sessionId, userId)
    if (session.status !== QuizSessionStatus.IN_PROGRESS) {
      throw new BadRequestException('Cannot submit answers to a completed session')
    }

    // Verify question belongs to quiz
    const question = await this.questionRepository.findOne({
      where: { id: questionId, quizId: session.quizId }
    })
    if (!question) {
      throw new NotFoundException(`Question with ID "${questionId}" not found in this quiz`)
    }

    // Check if user already answered this question in this session
    const existingAttempt = await this.attemptRepository.findOne({
      where: { userId, questionId }
    })

    if (existingAttempt) {
      // Update existing attempt
      await this.attemptRepository.update(existingAttempt.id, {
        answerJson,
        isCorrect: null, // Will be set during grading
        marks: 0 // Will be set during grading
      })
      return await this.attemptRepository.findOne({ where: { id: existingAttempt.id } }) as Attempt
    } else {
      // Create new attempt
      const attemptData = {
        userId,
        questionId,
        answerJson,
        isCorrect: null,
        marks: 0
      }

      const attempt = this.attemptRepository.create(attemptData)
      return await this.attemptRepository.save(attempt)
    }
  }

  async submitSession(userId: string, submitSessionDto: SubmitQuizSessionDto): Promise<QuizSession> {
    const { sessionId } = submitSessionDto

    // Verify session belongs to user and is in progress
    const session = await this.getSession(sessionId, userId)
    if (session.status !== QuizSessionStatus.IN_PROGRESS) {
      throw new BadRequestException('Session is already completed')
    }

    // Calculate time spent
    const timeSpentSec = Math.floor((new Date().getTime() - session.startedAt.getTime()) / 1000)

    // Get all attempts for this session
    const attempts = await this.attemptRepository.find({
      where: { userId },
      relations: ['question']
    })

    // Filter attempts for questions in this quiz
    const sessionAttempts = attempts.filter(
      attempt => attempt.question.quizId === session.quizId
    )

    // Auto-grade all attempts
    await this.autoGradeSession(session, sessionAttempts)

    // Calculate total marks
    const gradedAttempts = await this.attemptRepository.find({
      where: { userId },
      relations: ['question']
    })

    const sessionGradedAttempts = gradedAttempts.filter(
      attempt => attempt.question.quizId === session.quizId
    )

    const totalMarks = sessionGradedAttempts.reduce((sum, attempt) => sum + attempt.marks, 0)
    const percentage = session.maxMarks > 0 ? (totalMarks / session.maxMarks) * 100 : 0

    // Check if manual grading is needed
    const hasTextQuestions = sessionGradedAttempts.some(
      attempt => attempt.question.type === QuestionType.TEXT
    )

    const status = hasTextQuestions ? QuizSessionStatus.COMPLETED : QuizSessionStatus.GRADED

    // Update session
    await this.sessionRepository.update(sessionId, {
      status,
      totalMarks,
      percentage,
      submittedAt: new Date(),
      timeSpentSec,
      gradedAt: hasTextQuestions ? undefined : new Date()
    })

    return this.getSession(sessionId, userId)
  }

  async getMySession(userId: string, page = 1, limit = 10): Promise<{
    sessions: QuizSessionResponseDto[]
    total: number
    page: number
    totalPages: number
  }> {
    const [sessions, total] = await this.sessionRepository.findAndCount({
      where: { userId },
      relations: ['quiz'],
      order: { startedAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit
    })

    const sessionDtos = sessions.map(session => this.toResponseDto(session))

    return {
      sessions: sessionDtos,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    }
  }

  // Manual grading for TEXT questions
  async manualGradeAttempt(graderUserId: string, manualGradeDto: ManualGradeDto): Promise<Attempt> {
    const { attemptId, marks, isCorrect, feedback } = manualGradeDto

    const attempt = await this.attemptRepository.findOne({
      where: { id: attemptId },
      relations: ['question', 'user']
    })

    if (!attempt) {
      throw new NotFoundException(`Attempt with ID "${attemptId}" not found`)
    }

    if (attempt.question.type !== QuestionType.TEXT) {
      throw new BadRequestException('Manual grading is only allowed for TEXT questions')
    }

    if (marks > attempt.question.marks) {
      throw new BadRequestException(`Marks cannot exceed question maximum of ${attempt.question.marks}`)
    }

    // Update attempt with manual grade
    await this.attemptRepository.update(attemptId, {
      marks,
      isCorrect
    })

    // Check if this was the last TEXT question to be graded for the session
    await this.checkAndCompleteSessionGrading(attempt.userId, attempt.question.quizId)

    return await this.attemptRepository.findOne({ where: { id: attemptId } }) as Attempt
  }

  // Get sessions requiring manual grading
  async getSessionsForGrading(): Promise<QuizSession[]> {
    return await this.sessionRepository.find({
      where: { status: QuizSessionStatus.COMPLETED },
      relations: ['quiz', 'user'],
      order: { submittedAt: 'ASC' }
    })
  }

  // Private helper methods
  private async autoGradeSession(session: QuizSession, attempts: Attempt[]): Promise<void> {
    for (const attempt of attempts) {
      if (attempt.question.type === QuestionType.TEXT) {
        // TEXT questions require manual grading - set to 0 marks for now
        await this.attemptRepository.update(attempt.id, {
          marks: 0,
          isCorrect: null
        })
      } else {
        // Auto-grade MCQ/MSQ questions
        const { marks, isCorrect } = this.calculateMarks(
          attempt.question.type,
          attempt.answerJson,
          attempt.question.answerJson,
          attempt.question.marks
        )

        await this.attemptRepository.update(attempt.id, {
          marks,
          isCorrect
        })
      }
    }
  }

  private calculateMarks(
    questionType: QuestionType,
    userAnswer: any,
    correctAnswer: any,
    maxMarks: number
  ): { marks: number; isCorrect: boolean } {
    if (questionType === QuestionType.MCQ) {
      // MCQ: Exact match required
      const isCorrect = userAnswer === correctAnswer[0]
      return {
        marks: isCorrect ? maxMarks : 0,
        isCorrect
      }
    }

    if (questionType === QuestionType.MSQ) {
      // MSQ: Proportional scoring with negative marking
      const userAnswers = Array.isArray(userAnswer) ? userAnswer : [userAnswer]
      const correctAnswers = Array.isArray(correctAnswer) ? correctAnswer : [correctAnswer]
      
      const correctCount = userAnswers.filter(answer => correctAnswers.includes(answer)).length
      const incorrectCount = userAnswers.length - correctCount
      const missedCount = correctAnswers.length - correctCount
      
      // Calculate marks: correct answers give points, incorrect selections deduct points
      const earnedMarks = (correctCount / correctAnswers.length) * maxMarks
      const penalty = incorrectCount * 0.25 // 25% penalty per wrong selection
      const finalMarks = Math.max(0, earnedMarks - penalty)
      
      const isCorrect = correctCount === correctAnswers.length && incorrectCount === 0

      return {
        marks: Math.round(finalMarks * 100) / 100, // Round to 2 decimal places
        isCorrect
      }
    }

    // TEXT questions should not reach here in auto-grading
    return { marks: 0, isCorrect: false }
  }

  private async checkAndCompleteSessionGrading(userId: string, quizId: string): Promise<void> {
    // Find the most recent session for this user and quiz
    const session = await this.sessionRepository.findOne({
      where: { userId, quizId, status: QuizSessionStatus.COMPLETED },
      order: { startedAt: 'DESC' }
    })

    if (!session) return

    // Get all attempts for this session
    const attempts = await this.attemptRepository.find({
      where: { userId },
      relations: ['question']
    })

    const sessionAttempts = attempts.filter(
      attempt => attempt.question.quizId === quizId
    )

    // Check if all TEXT questions have been manually graded
    const ungradedTextAttempts = sessionAttempts.filter(
      attempt => attempt.question.type === QuestionType.TEXT && attempt.isCorrect === null
    )

    if (ungradedTextAttempts.length === 0) {
      // All questions graded, finalize session
      const totalMarks = sessionAttempts.reduce((sum, attempt) => sum + attempt.marks, 0)
      const percentage = session.maxMarks > 0 ? (totalMarks / session.maxMarks) * 100 : 0

      await this.sessionRepository.update(session.id, {
        status: QuizSessionStatus.GRADED,
        totalMarks,
        percentage,
        gradedAt: new Date()
      })
    }
  }

  private toResponseDto(session: QuizSession): QuizSessionResponseDto {
    return {
      id: session.id,
      userId: session.userId,
      quizId: session.quizId,
      status: session.status,
      totalMarks: session.totalMarks,
      maxMarks: session.maxMarks,
      percentage: session.percentage,
      startedAt: session.startedAt,
      submittedAt: session.submittedAt,
      gradedAt: session.gradedAt,
      timeSpentSec: session.timeSpentSec,
      attemptNumber: session.attemptNumber,
      quiz: session.quiz ? {
        id: session.quiz.id,
        title: session.quiz.title,
        timeLimitSec: session.quiz.timeLimitSec
      } : undefined
    }
  }
}