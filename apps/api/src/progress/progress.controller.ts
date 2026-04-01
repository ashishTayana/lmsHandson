import { 
  Controller, 
  Get, 
  Post, 
  Patch,
  Body, 
  Param, 
  UseGuards, 
  Request, 
  ParseUUIDPipe
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger'
import { AuthGuard } from '@nestjs/passport'
import { ProgressService } from './progress.service'
import {
  UpdateLessonProgressDto,
  CompleteLessonDto,
  LessonProgressResponseDto,
  CourseProgressResponseDto,
  ProgressStatisticsDto
} from '@orion/types'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { UserRole } from '@orion/types'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Course } from '@orion/db'

@ApiTags('Progress')
@Controller('progress')
export class ProgressController {
  constructor(
    private readonly progressService: ProgressService,
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>
  ) {}

  // LEARNER ENDPOINTS
  @Get('course/:courseId')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get my course progress (Learner)' })
  @ApiResponse({ status: 200, description: 'Return course progress with module and lesson breakdown', type: CourseProgressResponseDto })
  @ApiResponse({ status: 404, description: 'Course not found or user not enrolled' })
  async getCourseProgress(
    @Param('courseId', new ParseUUIDPipe({ version: '4' })) courseId: string,
    @Request() req: any
  ): Promise<any> { // Return any to allow additional fields for frontend compatibility
    const userId = req.user.sub || req.user.userId
    const progressData = await this.progressService.getCourseProgress(userId, courseId)
    
    // Calculate actual material counts from course hierarchy
    const course = await this.courseRepository.findOne({
      where: { id: courseId },
      relations: ['curricula', 'curricula.sections', 'curricula.sections.materials']
    })
    
    const totalMaterials = course?.curricula.reduce((sum, curriculum) => {
      return sum + curriculum.sections.reduce((sectionSum, section) => {
        return sectionSum + (section.materials?.length || 0)
      }, 0)
    }, 0) || 0
    
    const completedMaterials = totalMaterials > 0 ? 
      Math.round((progressData.completionPercentage / 100) * totalMaterials) : 0
    
    // Add frontend-compatible fields
    return {
      ...progressData,
      progressPct: progressData.completionPercentage,
      overallProgress: progressData.completionPercentage,
      completed: completedMaterials,
      total: totalMaterials
    }
  }

  @Get('lesson/:lessonId')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get my lesson progress (Learner)' })
  @ApiResponse({ status: 200, description: 'Return lesson progress details', type: LessonProgressResponseDto })
  @ApiResponse({ status: 404, description: 'Lesson not found' })
  getLessonProgress(
    @Param('lessonId', new ParseUUIDPipe({ version: '4' })) lessonId: string,
    @Request() req: any
  ): Promise<LessonProgressResponseDto> {
    const userId = req.user.sub || req.user.userId
    return this.progressService.getLessonProgress(userId, lessonId)
  }

  @Post('lesson/:lessonId/start')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Start/Access a lesson - creates progress record (Learner)' })
  @ApiResponse({ status: 201, description: 'Progress record created or updated', type: LessonProgressResponseDto })
  @ApiResponse({ status: 400, description: 'User not enrolled in course' })
  @ApiResponse({ status: 404, description: 'Lesson not found' })
  startLesson(
    @Param('lessonId', new ParseUUIDPipe({ version: '4' })) lessonId: string,
    @Request() req: any
  ): Promise<LessonProgressResponseDto> {
    const userId = req.user.sub || req.user.userId
    return this.progressService.createProgressRecord(userId, lessonId)
  }

  @Patch('lesson/:lessonId/progress')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update lesson progress percentage (Learner)' })
  @ApiResponse({ status: 200, description: 'Lesson progress updated successfully', type: LessonProgressResponseDto })
  @ApiResponse({ status: 400, description: 'User not enrolled in course' })
  @ApiResponse({ status: 404, description: 'Lesson not found' })
  updateLessonProgress(
    @Param('lessonId', new ParseUUIDPipe({ version: '4' })) lessonId: string,
    @Body() updateProgressDto: UpdateLessonProgressDto,
    @Request() req: any
  ): Promise<LessonProgressResponseDto> {
    const userId = req.user.sub || req.user.userId
    return this.progressService.updateLessonProgress(userId, lessonId, updateProgressDto)
  }

  @Post('lesson/:lessonId/complete')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mark lesson as completed (Learner)' })
  @ApiResponse({ status: 200, description: 'Lesson marked as completed', type: LessonProgressResponseDto })
  @ApiResponse({ status: 400, description: 'User not enrolled in course' })
  @ApiResponse({ status: 404, description: 'Lesson not found' })
  markLessonCompleted(
    @Param('lessonId', new ParseUUIDPipe({ version: '4' })) lessonId: string,
    @Body() completeDto: CompleteLessonDto,
    @Request() req: any
  ): Promise<LessonProgressResponseDto> {
    const userId = req.user.sub || req.user.userId
    return this.progressService.markLessonCompleted(userId, lessonId, completeDto)
  }

  // ADMIN/INSTRUCTOR ENDPOINTS
  @Get('course/:courseId/statistics')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get course progress statistics (Admin/Instructor only)' })
  @ApiResponse({ status: 200, description: 'Return detailed course progress statistics', type: ProgressStatisticsDto })
  @ApiResponse({ status: 404, description: 'Course not found' })
  getProgressStatistics(@Param('courseId', new ParseUUIDPipe({ version: '4' })) courseId: string): Promise<ProgressStatisticsDto> {
    return this.progressService.getProgressStatistics(courseId)
  }

  @Get('user/:userId/course/:courseId')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get specific user course progress (Admin/Instructor only)' })
  @ApiResponse({ status: 200, description: 'Return user course progress', type: CourseProgressResponseDto })
  @ApiResponse({ status: 404, description: 'Course not found or user not enrolled' })
  getUserCourseProgress(
    @Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string,
    @Param('courseId', new ParseUUIDPipe({ version: '4' })) courseId: string
  ): Promise<CourseProgressResponseDto> {
    return this.progressService.getCourseProgress(userId, courseId)
  }

  @Get('user/:userId/lesson/:lessonId')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get specific user lesson progress (Admin/Instructor only)' })
  @ApiResponse({ status: 200, description: 'Return user lesson progress', type: LessonProgressResponseDto })
  @ApiResponse({ status: 404, description: 'Lesson not found' })
  getUserLessonProgress(
    @Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string,
    @Param('lessonId', new ParseUUIDPipe({ version: '4' })) lessonId: string
  ): Promise<LessonProgressResponseDto> {
    return this.progressService.getLessonProgress(userId, lessonId)
  }
}