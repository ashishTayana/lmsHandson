import { 
  Controller, 
  Get, 
  Post, 
  Body, 
  Param, 
  Delete, 
  UseGuards,
  Request,
  Query,
  HttpCode,
  HttpStatus
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger'
import { AuthGuard } from '@nestjs/passport'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { UserRole } from '@orion/db'
import { QuizSessionsService } from './quiz-sessions.service'
import { 
  StartQuizSessionDto, 
  SubmitAnswerDto, 
  SubmitQuizSessionDto,
  ManualGradeDto 
} from '@orion/types/dto'

@ApiTags('quiz-sessions')
@Controller('quiz-sessions')
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth()
export class QuizSessionsController {
  constructor(private readonly quizSessionsService: QuizSessionsService) {}

  @Post('start')
  @ApiOperation({ summary: 'Start a new quiz session' })
  @ApiResponse({ status: 201, description: 'Quiz session started successfully' })
  @ApiResponse({ status: 409, description: 'User already has an active session for this quiz' })
  async startSession(@Request() req: any, @Body() startSessionDto: StartQuizSessionDto) {
    return this.quizSessionsService.startSession(req.user.id, startSessionDto)
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get quiz session details' })
  @ApiResponse({ status: 200, description: 'Session retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Session not found' })
  async getSession(@Request() req: any, @Param('id') id: string) {
    // Learners can only view their own sessions, admins/instructors can view any
    const userId = req.user.role === UserRole.LEARNER ? req.user.id : undefined
    return this.quizSessionsService.getSession(id, userId)
  }

  @Post('submit-answer')
  @ApiOperation({ summary: 'Submit answer for a question in quiz session' })
  @ApiResponse({ status: 201, description: 'Answer submitted successfully' })
  @ApiResponse({ status: 400, description: 'Session is already completed' })
  async submitAnswer(@Request() req: any, @Body() submitAnswerDto: SubmitAnswerDto) {
    return this.quizSessionsService.submitAnswer(req.user.id, submitAnswerDto)
  }

  @Post('submit')
  @ApiOperation({ summary: 'Submit completed quiz session for grading' })
  @ApiResponse({ status: 200, description: 'Quiz session submitted and graded' })
  @ApiResponse({ status: 400, description: 'Session is already completed' })
  async submitSession(@Request() req: any, @Body() submitSessionDto: SubmitQuizSessionDto) {
    return this.quizSessionsService.submitSession(req.user.id, submitSessionDto)
  }

  @Get('my/sessions')
  @ApiOperation({ summary: 'Get my quiz sessions with pagination' })
  @ApiResponse({ status: 200, description: 'Sessions retrieved successfully' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 10)' })
  async getMySessions(
    @Request() req: any,
    @Query('page') page?: number,
    @Query('limit') limit?: number
  ) {
    return this.quizSessionsService.getMySession(
      req.user.id, 
      page ? parseInt(page.toString()) : 1, 
      limit ? parseInt(limit.toString()) : 10
    )
  }

  // Admin/Instructor endpoints for manual grading
  @Get('grading/pending')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Get sessions requiring manual grading' })
  @ApiResponse({ status: 200, description: 'Pending sessions retrieved successfully' })
  async getSessionsForGrading() {
    return this.quizSessionsService.getSessionsForGrading()
  }

  @Post('grade/manual')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Manually grade a TEXT question attempt' })
  @ApiResponse({ status: 200, description: 'Attempt graded successfully' })
  @ApiResponse({ status: 400, description: 'Invalid grading data or question type' })
  async manualGradeAttempt(@Request() req: any, @Body() manualGradeDto: ManualGradeDto) {
    return this.quizSessionsService.manualGradeAttempt(req.user.id, manualGradeDto)
  }
}