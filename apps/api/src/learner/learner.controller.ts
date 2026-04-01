import { Controller, Get, UseGuards, Request, Param, ParseUUIDPipe } from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger'
import { LearnerService } from './learner.service'

@ApiTags('Learner')
@Controller('learner')
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth()
export class LearnerController {
  constructor(private readonly learnerService: LearnerService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get learner dashboard data' })
  @ApiResponse({ status: 200, description: 'Returns learner dashboard data including profile, progress, and courses' })
  async getDashboardData(@Request() req: any) {
    const userId = req.user.sub || req.user.userId
    const dashboardData = await this.learnerService.getDashboardData(userId)
    
    // Diagnostic logging
    console.log(`[Dashboard API] User ${userId} retrieved dashboard:`, {
      totalCourses: dashboardData.progress.totalCourses,
      coursesCount: dashboardData.coursesStrip.length,
      courseIds: dashboardData.coursesStrip.map(c => c.id)
    })
    
    return dashboardData
  }

  @Get('courses')
  @ApiOperation({ summary: 'Get learner enrolled courses with progress' })
  @ApiResponse({ status: 200, description: 'Returns list of courses the learner is enrolled in with progress information' })
  async getLearnerCourses(@Request() req: any) {
    const userId = req.user.sub || req.user.userId
    const courses = await this.learnerService.getLearnerCourses(userId)
    
    // Diagnostic logging
    console.log(`[My Courses API] User ${userId} retrieved courses:`, {
      coursesCount: courses.length,
      courseIds: courses.map(c => c.id)
    })
    
    return courses
  }

  @Get('courses/:courseId/curricula')
  @ApiOperation({ summary: 'Get course curriculum for enrolled learner' })
  @ApiResponse({ status: 200, description: 'Return curriculum with sections and materials for enrolled learner' })
  @ApiResponse({ status: 403, description: 'Not enrolled in this course' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async getLearnerCurricula(
    @Param('courseId', new ParseUUIDPipe({ version: '4' })) courseId: string,
    @Request() req: any
  ) {
    const userId = req.user.sub || req.user.userId
    const userRole = req.user.role
    return this.learnerService.getLearnerCurricula(userId, courseId, userRole)
  }
}