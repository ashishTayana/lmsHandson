import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Request, ParseUUIDPipe, Query, BadRequestException } from '@nestjs/common'
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger'
import { AuthGuard } from '@nestjs/passport'
import { CoursesService } from './courses.service'
import { CurriculumService } from '../curriculum/curriculum.service'
import { Course, Module, Lesson } from '@orion/db'
import { CreateCourseDto, UpdateCourseDto, CreateModuleDto, UpdateModuleDto, CreateLessonDto, UpdateLessonDto } from '@orion/types/dto'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { UserRole } from '@orion/types'

@ApiTags('Courses')
@Controller('courses')
export class CoursesController {
  constructor(
    private readonly coursesService: CoursesService,
    private readonly curriculumService: CurriculumService
  ) {}

  // PUBLIC ENDPOINTS
  @Get('public')
  @ApiOperation({ summary: 'Get published courses with search and pagination' })
  @ApiQuery({ name: 'search', required: false, type: String, description: 'Search in course title or summary' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 10)' })
  @ApiResponse({ status: 200, description: 'Return published courses' })
  async findPublishedCourses(
    @Query('search') search?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number
  ) {
    return this.coursesService.findPublishedCourses(search, page || 1, limit || 10)
  }

  @Get('public/:slug')
  @ApiOperation({ summary: 'Get course by slug with full hierarchy' })
  @ApiResponse({ status: 200, description: 'Return course with modules and lessons' })
  @ApiResponse({ status: 404, description: 'Course not found or not published' })
  findBySlug(@Param('slug') slug: string) {
    return this.coursesService.findBySlug(slug)
  }

  @Get('featured')
  @ApiOperation({ summary: 'Get featured courses for landing page' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Number of courses to return (default: 6)' })
  @ApiResponse({ status: 200, description: 'Return featured courses' })
  async getFeaturedCourses(@Query('limit') limit?: number) {
    return this.coursesService.getFeaturedCourses(limit || 6)
  }

  // PROTECTED ADMIN/INSTRUCTOR ENDPOINTS
  @Post()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new course' })
  @ApiResponse({ status: 201, description: 'Course created successfully' })
  create(@Body() createCourseDto: CreateCourseDto, @Request() req): Promise<Course> {
    return this.coursesService.create(createCourseDto)
  }

  @Get()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all courses with search, pagination and status filter (Admin/Instructor only)' })
  @ApiQuery({ name: 'search', required: false, type: String, description: 'Search in course title or summary' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 10)' })
  @ApiQuery({ name: 'status', required: false, type: String, description: 'Filter by status: published, draft' })
  @ApiQuery({ name: 'createdFrom', required: false, type: String, description: 'Filter by created date on or after (YYYY-MM-DD)' })
  @ApiQuery({ name: 'createdTo', required: false, type: String, description: 'Filter by created date on or before (YYYY-MM-DD)' })
  @ApiQuery({ name: 'updatedFrom', required: false, type: String, description: 'Filter by updated date on or after (YYYY-MM-DD)' })
  @ApiQuery({ name: 'updatedTo', required: false, type: String, description: 'Filter by updated date on or before (YYYY-MM-DD)' })
  @ApiResponse({ status: 200, description: 'Return paginated courses with metadata' })
  async findAll(
    @Query('search') search?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('status') status?: string,
    @Query('createdFrom') createdFrom?: string,
    @Query('createdTo') createdTo?: string,
    @Query('updatedFrom') updatedFrom?: string,
    @Query('updatedTo') updatedTo?: string
  ) {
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

    const createdFromDate = parseDate(createdFrom)
    const createdToDate = parseDate(createdTo, true)
    const updatedFromDate = parseDate(updatedFrom)
    const updatedToDate = parseDate(updatedTo, true)

    return this.coursesService.findAll(
      search,
      page || 1,
      limit || 10,
      status,
      createdFromDate,
      createdToDate,
      updatedFromDate,
      updatedToDate
    )
  }

  @Get(':id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get course by ID with optional hierarchy' })
  @ApiQuery({ name: 'includeHierarchy', required: false, type: Boolean, description: 'Include modules and lessons' })
  @ApiResponse({ status: 200, description: 'Return course by ID' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  findOne(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Query('includeHierarchy') includeHierarchy?: boolean
  ) {
    return this.coursesService.findOne(id, includeHierarchy || false)
  }

  @Patch(':id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update course by ID' })
  @ApiResponse({ status: 200, description: 'Course updated successfully' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  update(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() updateCourseDto: UpdateCourseDto): Promise<Course> {
    return this.coursesService.update(id, updateCourseDto)
  }

  @Delete(':id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete course by ID' })
  @ApiResponse({ status: 200, description: 'Course deleted successfully' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  remove(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.coursesService.remove(id)
  }

  // MODULE MANAGEMENT ENDPOINTS
  @Post(':id/modules')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create module in course' })
  @ApiResponse({ status: 201, description: 'Module created successfully' })
  createModule(
    @Param('id', new ParseUUIDPipe({ version: '4' })) courseId: string,
    @Body() createModuleDto: CreateModuleDto
  ): Promise<Module> {
    return this.coursesService.createModule(courseId, createModuleDto)
  }

  @Patch('modules/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update module by ID' })
  @ApiResponse({ status: 200, description: 'Module updated successfully' })
  updateModule(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() updateModuleDto: UpdateModuleDto
  ): Promise<Module> {
    return this.coursesService.updateModule(id, updateModuleDto)
  }

  @Delete('modules/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete module by ID' })
  @ApiResponse({ status: 200, description: 'Module deleted successfully' })
  deleteModule(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.coursesService.deleteModule(id)
  }

  @Patch('modules/:id/reorder')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reorder module by updating orderIndex' })
  @ApiResponse({ status: 200, description: 'Module reordered successfully' })
  reorderModule(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: { orderIndex: number }
  ): Promise<Module> {
    return this.coursesService.reorderModule(id, body.orderIndex)
  }

  // LESSON MANAGEMENT ENDPOINTS  
  @Post('modules/:id/lessons')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create lesson in module' })
  @ApiResponse({ status: 201, description: 'Lesson created successfully' })
  createLesson(
    @Param('id', new ParseUUIDPipe({ version: '4' })) moduleId: string,
    @Body() createLessonDto: CreateLessonDto
  ): Promise<Lesson> {
    return this.coursesService.createLesson(moduleId, createLessonDto)
  }

  @Patch('lessons/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update lesson by ID' })
  @ApiResponse({ status: 200, description: 'Lesson updated successfully' })
  updateLesson(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() updateLessonDto: UpdateLessonDto
  ): Promise<Lesson> {
    return this.coursesService.updateLesson(id, updateLessonDto)
  }

  @Delete('lessons/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete lesson by ID' })
  @ApiResponse({ status: 200, description: 'Lesson deleted successfully' })
  deleteLesson(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.coursesService.deleteLesson(id)
  }

  @Patch('lessons/:id/reorder')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reorder lesson by updating orderIndex' })
  @ApiResponse({ status: 200, description: 'Lesson reordered successfully' })
  reorderLesson(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: { orderIndex: number }
  ): Promise<Lesson> {
    return this.coursesService.reorderLesson(id, body.orderIndex)
  }

  // PUBLISHING ENDPOINTS
  @Patch(':id/publish')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Publish course after validation' })
  @ApiResponse({ status: 200, description: 'Course published successfully' })
  @ApiResponse({ status: 400, description: 'Course validation failed' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async publishCourse(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<{ course: Course; message: string }> {
    return this.coursesService.publishCourse(id)
  }

  @Patch(':id/unpublish')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Unpublish course' })
  @ApiResponse({ status: 200, description: 'Course unpublished successfully' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async unpublishCourse(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<{ course: Course; message: string }> {
    return this.coursesService.unpublishCourse(id)
  }

  @Get(':id/publish-validation')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get course publishing validation status' })
  @ApiResponse({ status: 200, description: 'Return validation status without publishing' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async getPublishValidation(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.coursesService.getPublishValidation(id)
  }

  // CURRICULA ENDPOINTS
  @Get(':id/curricula')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all curricula for a specific course' })
  @ApiResponse({ 
    status: 200, 
    description: 'Return list of curricula for the course',
    type: 'array',
    schema: {
      example: [{
        id: '550e8400-e29b-41d4-a716-446655440000',
        title: 'Introduction to Web Development',
        description: 'Basic concepts and fundamentals',
        orderIndex: 1,
        isPublished: true,
        createdAt: '2024-01-15T10:30:00.000Z',
        updatedAt: '2024-01-15T10:30:00.000Z'
      }]
    }
  })
  @ApiResponse({ status: 404, description: 'Course not found' })
  async getCourseCurricula(@Param('id', new ParseUUIDPipe({ version: '4' })) courseId: string) {
    // First verify the course exists 
    await this.coursesService.findOne(courseId)
    // Then get the curricula
    return this.curriculumService.findCurriculaByCourse(courseId)
  }
}