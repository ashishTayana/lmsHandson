import { 
  Controller, 
  Get, 
  Post, 
  Body, 
  Patch, 
  Param, 
  Delete, 
  UseGuards, 
  Request, 
  ParseUUIDPipe, 
  Query,
  BadRequestException 
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger'
import { AuthGuard } from '@nestjs/passport'
import { EnrollmentsService } from './enrollments.service'
import { 
  CreateEnrollmentDto, 
  UpdateEnrollmentDto, 
  SelfEnrollmentDto,
  BulkEnrollmentDto,
  EnrollmentResponseDto,
  EnrollmentDetailResponseDto,
  EnrollmentStatisticsDto,
  CourseEnrollmentStatsDto,
  BatchEnrollmentStatsDto
} from '@orion/types/enrollment'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { UserRole, EnrollmentStatus } from '@orion/types'

@ApiTags('Enrollments')
@Controller('enrollments')
export class EnrollmentsController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  // ADMIN ENDPOINTS
  @Post()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create enrollment (Admin/Instructor only)' })
  @ApiResponse({ status: 201, description: 'Enrollment created successfully', type: EnrollmentResponseDto })
  @ApiResponse({ status: 400, description: 'Bad request - validation error' })
  @ApiResponse({ status: 404, description: 'User, course, or batch not found' })
  @ApiResponse({ status: 409, description: 'User already enrolled in this course' })
  async createEnrollment(@Body() createEnrollmentDto: CreateEnrollmentDto): Promise<EnrollmentResponseDto> {
    return this.enrollmentsService.createEnrollment(createEnrollmentDto)
  }

  @Post('bulk')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Bulk enrollment (Admin only)' })
  @ApiResponse({ status: 201, description: 'Bulk enrollment completed', type: [EnrollmentResponseDto] })
  @ApiResponse({ status: 400, description: 'Some enrollments failed' })
  async bulkEnrollment(@Body() bulkEnrollmentDto: BulkEnrollmentDto): Promise<EnrollmentResponseDto[]> {
    return this.enrollmentsService.bulkEnrollment(bulkEnrollmentDto)
  }

  @Get()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all enrollments with filtering (Admin/Instructor only)' })
  @ApiQuery({ name: 'courseId', required: false, type: String, description: 'Filter by course ID' })
  @ApiQuery({ name: 'batchId', required: false, type: String, description: 'Filter by batch ID' })
  @ApiQuery({ name: 'userId', required: false, type: String, description: 'Filter by user ID' })
  @ApiQuery({ name: 'status', required: false, enum: EnrollmentStatus, description: 'Filter by status' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 20)' })
  @ApiResponse({ status: 200, description: 'Return paginated enrollments' })
  async findAllEnrollments(
    @Query('courseId') courseId?: string,
    @Query('batchId') batchId?: string,
    @Query('userId') userId?: string,
    @Query('status') status?: EnrollmentStatus,
    @Query('page') page?: number,
    @Query('limit') limit?: number
  ) {
    return this.enrollmentsService.findAllEnrollments(
      courseId,
      batchId,
      userId,
      status,
      page || 1,
      limit || 20
    )
  }

  @Get(':id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get enrollment by ID with detailed progress (Admin/Instructor only)' })
  @ApiResponse({ status: 200, description: 'Return enrollment with detailed progress', type: EnrollmentDetailResponseDto })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  findEnrollmentById(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<EnrollmentDetailResponseDto> {
    return this.enrollmentsService.findEnrollmentById(id)
  }

  @Patch(':id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update enrollment by ID (Admin/Instructor only)' })
  @ApiResponse({ status: 200, description: 'Enrollment updated successfully', type: EnrollmentResponseDto })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  updateEnrollment(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() updateEnrollmentDto: UpdateEnrollmentDto
  ): Promise<EnrollmentResponseDto> {
    return this.enrollmentsService.updateEnrollment(id, updateEnrollmentDto)
  }

  @Delete(':id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete enrollment by ID (Admin only)' })
  @ApiResponse({ status: 200, description: 'Enrollment deleted successfully' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  deleteEnrollment(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<void> {
    return this.enrollmentsService.deleteEnrollment(id)
  }

  // LEARNER ENDPOINTS
  @Get('my/enrollments')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get my enrollments (Learner)' })
  @ApiResponse({ status: 200, description: 'Return user enrollments', type: [EnrollmentResponseDto] })
  getMyEnrollments(@Request() req): Promise<EnrollmentResponseDto[]> {
    const userId = req.user.sub || req.user.userId
    return this.enrollmentsService.getMyEnrollments(userId)
  }

  @Post('self-enroll/:courseId')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Self-enroll in a course (Learner)' })
  @ApiQuery({ name: 'batchId', required: false, type: String, description: 'Optional batch ID' })
  @ApiResponse({ status: 201, description: 'Successfully enrolled in course', type: EnrollmentResponseDto })
  @ApiResponse({ status: 400, description: 'Course not available for enrollment or batch enrollment ended' })
  @ApiResponse({ status: 404, description: 'Course or batch not found' })
  @ApiResponse({ status: 409, description: 'Already enrolled in this course' })
  selfEnrollInCourse(
    @Param('courseId', new ParseUUIDPipe({ version: '4' })) courseId: string,
    @Query('batchId') batchId?: string,
    @Request() req?: any
  ): Promise<EnrollmentResponseDto> {
    const userId = req.user.sub || req.user.userId
    return this.enrollmentsService.selfEnrollInCourse(userId, courseId, batchId)
  }

  // STATISTICS ENDPOINTS
  @Get('course/:courseId/statistics')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get course enrollment statistics (Admin/Instructor only)' })
  @ApiResponse({ status: 200, description: 'Return course enrollment statistics', type: CourseEnrollmentStatsDto })
  @ApiResponse({ status: 404, description: 'Course not found' })
  getCourseStatistics(@Param('courseId', new ParseUUIDPipe({ version: '4' })) courseId: string): Promise<CourseEnrollmentStatsDto> {
    return this.enrollmentsService.getCourseStatistics(courseId)
  }

  @Get('batch/:batchId/statistics')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get batch enrollment statistics (Admin/Instructor only)' })
  @ApiResponse({ status: 200, description: 'Return batch enrollment statistics', type: BatchEnrollmentStatsDto })
  @ApiResponse({ status: 404, description: 'Batch not found' })
  getBatchStatistics(@Param('batchId', new ParseUUIDPipe({ version: '4' })) batchId: string): Promise<BatchEnrollmentStatsDto> {
    return this.enrollmentsService.getBatchStatistics(batchId)
  }
}