import { 
  Controller, 
  Get, 
  Post, 
  Body, 
  Patch, 
  Param, 
  Delete, 
  UseGuards,
  Query,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe 
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger'
import { AuthGuard } from '@nestjs/passport'
import { AssignmentsService } from './assignments.service'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { CreateEnrollmentDto, UpdateEnrollmentDto } from '@orion/types/dto'
import { Enrollment } from '@orion/db'
import { UserRole } from '@orion/types'

@ApiTags('Assignments')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
@Controller('assignments')
export class AssignmentsController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  @Post()
  @ApiOperation({ summary: 'Assign user to course' })
  @ApiResponse({ status: 201, description: 'User assigned to course successfully' })
  @ApiResponse({ status: 404, description: 'Course or user not found' })
  @ApiResponse({ status: 409, description: 'User already enrolled in course' })
  assignUserToCourse(@Body() createEnrollmentDto: CreateEnrollmentDto): Promise<Enrollment> {
    return this.assignmentsService.assignUserToCourse(createEnrollmentDto)
  }

  @Post('bulk')
  @ApiOperation({ summary: 'Bulk assign multiple users to course' })
  @ApiResponse({ status: 201, description: 'Users assigned successfully' })
  @ApiResponse({ status: 400, description: 'Validation errors' })
  bulkAssignUsers(
    @Body() body: { courseId: string; userIds: string[] }
  ): Promise<Enrollment[]> {
    return this.assignmentsService.bulkAssignUsers(body.courseId, body.userIds)
  }

  @Get()
  @ApiOperation({ summary: 'Get all assignments' })
  @ApiQuery({ name: 'courseId', required: false, description: 'Filter by course ID' })
  @ApiQuery({ name: 'userId', required: false, description: 'Filter by user ID' })
  @ApiResponse({ status: 200, description: 'Return all assignments' })
  findAll(
    @Query('courseId') courseId?: string,
    @Query('userId') userId?: string
  ): Promise<Enrollment[]> {
    return this.assignmentsService.findAllAssignments(courseId, userId)
  }

  @Get('course/:courseId/statistics')
  @ApiOperation({ summary: 'Get enrollment statistics for course' })
  @ApiResponse({ status: 200, description: 'Return course enrollment statistics' })
  getEnrollmentStatistics(@Param('courseId', new ParseUUIDPipe({ version: '4' })) courseId: string) {
    return this.assignmentsService.getEnrollmentStatistics(courseId)
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get assignment by ID' })
  @ApiResponse({ status: 200, description: 'Return assignment by ID' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<Enrollment> {
    return this.assignmentsService.findOneAssignment(id)
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update assignment by ID' })
  @ApiResponse({ status: 200, description: 'Assignment updated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid status transition' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, 
    @Body() updateEnrollmentDto: UpdateEnrollmentDto
  ): Promise<Enrollment> {
    return this.assignmentsService.updateAssignment(id, updateEnrollmentDto)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove assignment by ID' })
  @ApiResponse({ status: 204, description: 'Assignment removed successfully' })
  @ApiResponse({ status: 400, description: 'Cannot remove enrollment' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  remove(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<void> {
    return this.assignmentsService.removeAssignment(id)
  }
}