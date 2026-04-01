import { Controller, Get, UseGuards, Request } from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger'
import { LearnerService } from '../learner/learner.service'

@ApiTags('Learners')
@Controller('learners')
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth()
export class LearnersController {
  constructor(private readonly learnerService: LearnerService) {}

  @Get('courses')
  @ApiOperation({ summary: 'Get learner enrolled courses with progress' })
  @ApiResponse({ status: 200, description: 'Returns list of courses the learner is enrolled in with progress information' })
  async getLearnerCourses(@Request() req: any) {
    const userId = req.user.sub || req.user.userId
    return this.learnerService.getLearnerCourses(userId)
  }
}