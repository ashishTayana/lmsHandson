import { 
  Controller, 
  Get, 
  Post, 
  Body, 
  Patch, 
  Param, 
  Delete, 
  UseGuards,
  HttpCode,
  HttpStatus
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger'
import { AuthGuard } from '@nestjs/passport'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { UserRole } from '@orion/db'
import { QuizzesService } from './quizzes.service'
import { 
  CreateQuizDto, 
  UpdateQuizDto, 
  CreateQuizQuestionDto, 
  UpdateQuizQuestionDto 
} from '@orion/types/dto'

@ApiTags('quizzes')
@Controller('quizzes')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@ApiBearerAuth()
export class QuizzesController {
  constructor(private readonly quizzesService: QuizzesService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Create a new quiz with questions' })
  @ApiResponse({ status: 201, description: 'Quiz created successfully' })
  @ApiResponse({ status: 409, description: 'Quiz already exists for this lesson' })
  async createQuiz(@Body() createQuizDto: CreateQuizDto) {
    return this.quizzesService.createQuiz(createQuizDto)
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Get all quizzes' })
  @ApiResponse({ status: 200, description: 'Quizzes retrieved successfully' })
  async findAllQuizzes() {
    return this.quizzesService.findAll()
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Get quiz by ID with questions' })
  @ApiResponse({ status: 200, description: 'Quiz retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Quiz not found' })
  async findQuizById(@Param('id') id: string) {
    return this.quizzesService.findById(id)
  }

  @Get('lesson/:lessonId')
  @ApiOperation({ summary: 'Get quiz for a specific lesson (learner access)' })
  @ApiResponse({ status: 200, description: 'Quiz retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Quiz not found for this lesson' })
  async findQuizByLesson(@Param('lessonId') lessonId: string) {
    const quiz = await this.quizzesService.findByLessonId(lessonId)
    if (!quiz) {
      return { message: 'No quiz found for this lesson' }
    }
    return quiz
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Update quiz details' })
  @ApiResponse({ status: 200, description: 'Quiz updated successfully' })
  @ApiResponse({ status: 404, description: 'Quiz not found' })
  async updateQuiz(
    @Param('id') id: string,
    @Body() updateQuizDto: UpdateQuizDto
  ) {
    return this.quizzesService.updateQuiz(id, updateQuizDto)
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete quiz and all its questions' })
  @ApiResponse({ status: 204, description: 'Quiz deleted successfully' })
  @ApiResponse({ status: 404, description: 'Quiz not found' })
  async deleteQuiz(@Param('id') id: string) {
    await this.quizzesService.deleteQuiz(id)
  }

  @Post(':quizId/questions')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Add a new question to quiz' })
  @ApiResponse({ status: 201, description: 'Question added successfully' })
  @ApiResponse({ status: 404, description: 'Quiz not found' })
  async addQuestion(
    @Param('quizId') quizId: string,
    @Body() createQuestionDto: CreateQuizQuestionDto
  ) {
    return this.quizzesService.createQuestion(quizId, createQuestionDto)
  }

  @Patch('questions/:id')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Update question' })
  @ApiResponse({ status: 200, description: 'Question updated successfully' })
  @ApiResponse({ status: 404, description: 'Question not found' })
  async updateQuestion(
    @Param('id') id: string,
    @Body() updateQuestionDto: UpdateQuizQuestionDto
  ) {
    return this.quizzesService.updateQuestion(id, updateQuestionDto)
  }

  @Delete('questions/:id')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete question from quiz' })
  @ApiResponse({ status: 204, description: 'Question deleted successfully' })
  @ApiResponse({ status: 404, description: 'Question not found' })
  async deleteQuestion(@Param('id') id: string) {
    await this.quizzesService.deleteQuestion(id)
  }

  @Get(':id/statistics')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Get quiz statistics and analytics' })
  @ApiResponse({ status: 200, description: 'Statistics retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Quiz not found' })
  async getQuizStatistics(@Param('id') id: string) {
    return this.quizzesService.getQuizStatistics(id)
  }
}