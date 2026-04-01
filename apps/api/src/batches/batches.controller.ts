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
  ParseUUIDPipe,
  ParseIntPipe,
  Request,
  BadRequestException
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery, ApiParam } from '@nestjs/swagger'
import { AuthGuard } from '@nestjs/passport'
import { BatchesService } from './batches.service'
import { CreateBatchDto, UpdateBatchDto, AddLearnersToBatchDto } from '@orion/types/dto'
import { 
  BatchResponseDto, 
  BatchDetailResponseDto, 
  BatchListResponseDto,
  BatchEnrollmentDto,
  BatchStatus,
  BatchStatsDto
} from '@orion/types'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { UserRole } from '@orion/types'

@ApiTags('Batches')
@Controller('batches')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
@ApiBearerAuth()
export class BatchesController {
  constructor(private readonly batchesService: BatchesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new batch' })
  @ApiResponse({ 
    status: 201, 
    description: 'Batch created successfully',
    type: 'object',
    schema: {
      example: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        name: 'Spring 2024 Batch',
        startDate: '2024-03-01',
        endDate: '2024-05-31',
        courseId: '550e8400-e29b-41d4-a716-446655440001',
        course: {
          id: '550e8400-e29b-41d4-a716-446655440001',
          slug: 'web-development-fundamentals',
          title: 'Web Development Fundamentals',
          isPublished: true
        },
        enrollmentCount: 0,
        status: 'upcoming',
        createdAt: '2024-01-15T10:30:00.000Z',
        updatedAt: '2024-01-15T10:30:00.000Z'
      }
    }
  })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  @ApiResponse({ status: 409, description: 'Batch name already exists for this course' })
  async createBatch(@Body() createBatchDto: CreateBatchDto): Promise<BatchResponseDto> {
    return this.batchesService.createBatch(createBatchDto)
  }

  @Get()
  @ApiOperation({ summary: 'Get all batches with optional filtering' })
  @ApiQuery({ name: 'courseId', required: false, type: String, description: 'Filter by course ID' })
  @ApiQuery({ name: 'status', required: false, enum: BatchStatus, description: 'Filter by batch status' })
  @ApiQuery({ name: 'search', required: false, type: String, description: 'Search by batch name' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 10)' })
  @ApiQuery({ name: 'startDateFrom', required: false, type: String, description: 'Filter by batches starting on or after (YYYY-MM-DD)' })
  @ApiQuery({ name: 'startDateTo', required: false, type: String, description: 'Filter by batches starting on or before (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDateFrom', required: false, type: String, description: 'Filter by batches ending on or after (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDateTo', required: false, type: String, description: 'Filter by batches ending on or before (YYYY-MM-DD)' })
  @ApiQuery({ name: 'createdFrom', required: false, type: String, description: 'Filter by batches created on or after (YYYY-MM-DD)' })
  @ApiQuery({ name: 'createdTo', required: false, type: String, description: 'Filter by batches created on or before (YYYY-MM-DD)' })
  @ApiResponse({ 
    status: 200, 
    description: 'Return paginated list of batches',
    type: 'object',
    schema: {
      example: {
        data: [{
          id: '550e8400-e29b-41d4-a716-446655440000',
          name: 'Spring 2024 Batch',
          startDate: '2024-03-01',
          endDate: '2024-05-31',
          courseId: '550e8400-e29b-41d4-a716-446655440001',
          course: {
            id: '550e8400-e29b-41d4-a716-446655440001',
            slug: 'web-development-fundamentals',
            title: 'Web Development Fundamentals',
            isPublished: true
          },
          enrollmentCount: 25,
          status: 'active',
          createdAt: '2024-01-15T10:30:00.000Z',
          updatedAt: '2024-01-15T10:30:00.000Z'
        }],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1
      }
    }
  })
  async findAllBatches(
    @Query('courseId') courseId?: string,
    @Query('status') status?: BatchStatus,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('startDateFrom') startDateFrom?: string,
    @Query('startDateTo') startDateTo?: string,
    @Query('endDateFrom') endDateFrom?: string,
    @Query('endDateTo') endDateTo?: string,
    @Query('createdFrom') createdFrom?: string,
    @Query('createdTo') createdTo?: string,
    @Request() req?: any
  ): Promise<BatchListResponseDto> {
    console.log('BatchesController.findAllBatches called with:', { courseId, status, search, page, limit })
    
    // Parse and validate numeric parameters
    const parsedPage = page ? parseInt(page, 10) : 1
    const parsedLimit = limit ? parseInt(limit, 10) : 10
    
    // Validate parsed numbers
    if (page && (isNaN(parsedPage) || parsedPage < 1)) {
      throw new BadRequestException('Page must be a positive number')
    }
    if (limit && (isNaN(parsedLimit) || parsedLimit < 1 || parsedLimit > 100)) {
      throw new BadRequestException('Limit must be a number between 1 and 100')
    }
    
    // Validate courseId if provided (should be UUID format)
    if (courseId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(courseId)) {
      throw new BadRequestException('CourseId must be a valid UUID')
    }
    
    // Apply role-based filtering
    const userId = req?.user?.userId || req?.user?.id
    const userRole = req?.user?.role
    console.log('User from request:', { userId, role: userRole })
    
    // Only apply instructor filtering for INSTRUCTOR role, not for ADMIN
    const instructorId = userRole === 'instructor' ? userId : undefined
    const parseDate = (value?: string, endOfDay = false) => {
      if (!value) return undefined
      const date = new Date(value)
      if (isNaN(date.getTime())) {
        return undefined
      }
      if (value.length <= 10) {
        if (endOfDay) {
          date.setHours(23, 59, 59, 999)
        } else {
          date.setHours(0, 0, 0, 0)
        }
      }
      return date
    }

    const startFromDate = parseDate(startDateFrom)
    const startToDate = parseDate(startDateTo, true)
    const endFromDate = parseDate(endDateFrom)
    const endToDate = parseDate(endDateTo, true)
    const createdFromDate = parseDate(createdFrom)
    const createdToDate = parseDate(createdTo, true)
    
    return this.batchesService.findAllBatches({
      courseId,
      status,
      search,
      page: parsedPage,
      limit: parsedLimit,
      instructorId, // Only set for instructors, undefined for admins
      startDateFrom: startFromDate,
      startDateTo: startToDate,
      endDateFrom: endFromDate,
      endDateTo: endToDate,
      createdFrom: createdFromDate,
      createdTo: createdToDate,
    })
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get batch statistics' })
  @ApiResponse({ 
    status: 200, 
    description: 'Return batch statistics',
    type: 'object',
    schema: {
      example: {
        totalBatches: 10,
        activeBatches: 3,
        upcomingBatches: 5,
        completedBatches: 2,
        totalEnrollments: 150
      }
    }
  })
  async getBatchStats(): Promise<BatchStatsDto> {
    return this.batchesService.getBatchStats()
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get batch by ID' })
  @ApiParam({ name: 'id', type: 'string', description: 'Batch ID' })
  @ApiQuery({ name: 'includeEnrollments', required: false, type: Boolean, description: 'Include enrollment details' })
  @ApiResponse({ 
    status: 200, 
    description: 'Return batch details',
    type: 'object',
    schema: {
      example: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        name: 'Spring 2024 Batch',
        startDate: '2024-03-01',
        endDate: '2024-05-31',
        courseId: '550e8400-e29b-41d4-a716-446655440001',
        course: {
          id: '550e8400-e29b-41d4-a716-446655440001',
          slug: 'web-development-fundamentals',
          title: 'Web Development Fundamentals',
          isPublished: true
        },
        enrollmentCount: 25,
        status: 'active',
        enrollments: [
          {
            id: '550e8400-e29b-41d4-a716-446655440002',
            userId: '550e8400-e29b-41d4-a716-446655440003',
            user: {
              id: '550e8400-e29b-41d4-a716-446655440003',
              name: 'John Doe',
              email: 'john.doe@example.com',
              role: 'learner'
            },
            status: 'active',
            progressPct: 45,
            createdAt: '2024-02-01T10:30:00.000Z'
          }
        ],
        createdAt: '2024-01-15T10:30:00.000Z',
        updatedAt: '2024-01-15T10:30:00.000Z'
      }
    }
  })
  @ApiResponse({ status: 404, description: 'Batch not found' })
  async findBatchById(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Query('includeEnrollments') includeEnrollments?: boolean
  ): Promise<BatchResponseDto | BatchDetailResponseDto> {
    return this.batchesService.findBatchById(id, includeEnrollments || false)
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update batch by ID' })
  @ApiParam({ name: 'id', type: 'string', description: 'Batch ID' })
  @ApiResponse({ 
    status: 200, 
    description: 'Batch updated successfully',
    type: 'object'
  })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 404, description: 'Batch not found' })
  @ApiResponse({ status: 409, description: 'Batch name already exists for this course' })
  async updateBatch(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() updateBatchDto: UpdateBatchDto
  ): Promise<BatchResponseDto> {
    return this.batchesService.updateBatch(id, updateBatchDto)
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete batch by ID' })
  @ApiParam({ name: 'id', type: 'string', description: 'Batch ID' })
  @ApiResponse({ status: 200, description: 'Batch deleted successfully' })
  @ApiResponse({ status: 404, description: 'Batch not found' })
  @ApiResponse({ status: 409, description: 'Cannot delete batch with active enrollments' })
  async deleteBatch(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string
  ): Promise<{ message: string }> {
    await this.batchesService.deleteBatch(id)
    return { message: 'Batch deleted successfully' }
  }

  @Get(':id/enrollments')
  @ApiOperation({ summary: 'Get all learners enrolled in the batch' })
  @ApiParam({ name: 'id', type: 'string', description: 'Batch ID' })
  @ApiResponse({ 
    status: 200, 
    description: 'Return list of enrolled learners',
    type: 'array',
    schema: {
      example: [
        {
          id: '550e8400-e29b-41d4-a716-446655440002',
          userId: '550e8400-e29b-41d4-a716-446655440003',
          user: {
            id: '550e8400-e29b-41d4-a716-446655440003',
            name: 'John Doe',
            email: 'john.doe@example.com',
            role: 'learner'
          },
          status: 'active',
          progressPct: 45,
          createdAt: '2024-02-01T10:30:00.000Z'
        }
      ]
    }
  })
  @ApiResponse({ status: 404, description: 'Batch not found' })
  async getBatchEnrollments(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string
  ): Promise<BatchEnrollmentDto[]> {
    return this.batchesService.getBatchEnrollments(id)
  }

  @Post(':id/enrollments')
  @ApiOperation({ summary: 'Add learners to batch' })
  @ApiParam({ name: 'id', type: 'string', description: 'Batch ID' })
  @ApiResponse({ 
    status: 201, 
    description: 'Learners added to batch successfully',
    type: 'array',
    schema: {
      example: [
        {
          id: '550e8400-e29b-41d4-a716-446655440002',
          userId: '550e8400-e29b-41d4-a716-446655440003',
          user: {
            id: '550e8400-e29b-41d4-a716-446655440003',
            name: 'John Doe',
            email: 'john.doe@example.com',
            role: 'learner'
          },
          status: 'active',
          progressPct: 0,
          createdAt: '2024-02-01T10:30:00.000Z'
        }
      ]
    }
  })
  @ApiResponse({ status: 400, description: 'Invalid input data or assignment failed' })
  @ApiResponse({ status: 404, description: 'Batch not found or some users not found' })
  async addLearnersToBatch(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() addLearnersDto: AddLearnersToBatchDto
  ): Promise<BatchEnrollmentDto[]> {
    return this.batchesService.addLearnersToBatch(id, addLearnersDto)
  }

  @Delete(':id/enrollments/:enrollmentId')
  @ApiOperation({ summary: 'Remove learner from batch' })
  @ApiParam({ name: 'id', type: 'string', description: 'Batch ID' })
  @ApiParam({ name: 'enrollmentId', type: 'string', description: 'Enrollment ID' })
  @ApiResponse({ status: 200, description: 'Learner removed from batch successfully' })
  @ApiResponse({ status: 404, description: 'Batch or enrollment not found' })
  async removeLearnerFromBatch(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('enrollmentId', new ParseUUIDPipe({ version: '4' })) enrollmentId: string
  ): Promise<{ message: string }> {
    await this.batchesService.removeLearnerFromBatch(id, enrollmentId)
    return { message: 'Learner removed from batch successfully' }
  }
}