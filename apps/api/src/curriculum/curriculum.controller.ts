import { 
  Controller, 
  Get, 
  Post, 
  Body, 
  Patch, 
  Param, 
  Delete, 
  UseGuards, 
  ParseUUIDPipe,
  Query,
  BadRequestException,
  Logger
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger'
import { AuthGuard } from '@nestjs/passport'
import { CurriculumService } from './curriculum.service'
import { CurriculumValidationService } from './curriculum-validation.service'
import { UploadService } from '../upload/upload.service'
import { Curriculum, Section, Material } from '@orion/db'
import { 
  CreateCurriculumDto, 
  UpdateCurriculumDto, 
  CreateSectionDto, 
  UpdateSectionDto,
  CreateMaterialDto,
  UpdateMaterialDto
} from '@orion/types/dto'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { UserRole } from '@orion/types'

@ApiTags('Curriculum')
@Controller('curriculum')
export class CurriculumController {
  private readonly logger = new Logger(CurriculumController.name)

  constructor(
    private readonly curriculumService: CurriculumService,
    private readonly curriculumValidationService: CurriculumValidationService,
    private readonly uploadService: UploadService
  ) {}

  // CURRICULUM ENDPOINTS
  @Post(':courseId/curricula')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create curriculum in course' })
  @ApiResponse({ status: 201, description: 'Curriculum created successfully' })
  createCurriculum(
    @Param('courseId', new ParseUUIDPipe({ version: '4' })) courseId: string,
    @Body() createCurriculumDto: CreateCurriculumDto
  ): Promise<Curriculum> {
    return this.curriculumService.createCurriculum(courseId, createCurriculumDto)
  }

  @Get(':courseId/curricula')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all curricula for a course' })
  @ApiQuery({ name: 'includeHierarchy', required: false, type: Boolean })
  @ApiResponse({ status: 200, description: 'Return curricula for course' })
  findCurriculaByCourse(
    @Param('courseId', new ParseUUIDPipe({ version: '4' })) courseId: string,
    @Query('includeHierarchy') includeHierarchy?: boolean
  ): Promise<Curriculum[]> {
    return this.curriculumService.findCurriculaByCourse(courseId, includeHierarchy || false)
  }

  @Get('curricula/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get curriculum by ID' })
  @ApiQuery({ name: 'includeHierarchy', required: false, type: Boolean })
  @ApiResponse({ status: 200, description: 'Return curriculum by ID' })
  findCurriculumById(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Query('includeHierarchy') includeHierarchy?: boolean
  ): Promise<Curriculum> {
    return this.curriculumService.findCurriculumById(id, includeHierarchy || false)
  }

  @Patch('curricula/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update curriculum by ID' })
  @ApiResponse({ status: 200, description: 'Curriculum updated successfully' })
  updateCurriculum(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() updateCurriculumDto: UpdateCurriculumDto
  ): Promise<Curriculum> {
    return this.curriculumService.updateCurriculum(id, updateCurriculumDto)
  }

  @Delete('curricula/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete curriculum by ID' })
  @ApiResponse({ status: 200, description: 'Curriculum deleted successfully' })
  deleteCurriculum(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.curriculumService.deleteCurriculum(id)
  }

  @Patch('curricula/:id/reorder')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reorder curriculum by updating orderIndex' })
  @ApiResponse({ status: 200, description: 'Curriculum reordered successfully' })
  reorderCurriculum(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: { orderIndex: number }
  ): Promise<Curriculum> {
    return this.curriculumService.reorderCurriculumAdvanced(id, body.orderIndex)
  }

  // SECTION ENDPOINTS
  @Post('curricula/:id/sections')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create section in curriculum' })
  @ApiResponse({ status: 201, description: 'Section created successfully' })
  createSection(
    @Param('id', new ParseUUIDPipe({ version: '4' })) curriculumId: string,
    @Body() createSectionDto: CreateSectionDto
  ): Promise<Section> {
    return this.curriculumService.createSection(curriculumId, createSectionDto)
  }

  @Get('sections/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get section by ID' })
  @ApiQuery({ name: 'includeMaterials', required: false, type: Boolean })
  @ApiResponse({ status: 200, description: 'Return section by ID' })
  findSectionById(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Query('includeMaterials') includeMaterials?: boolean
  ): Promise<Section> {
    return this.curriculumService.findSectionById(id, includeMaterials || false)
  }

  @Patch('sections/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update section by ID' })
  @ApiResponse({ status: 200, description: 'Section updated successfully' })
  updateSection(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() updateSectionDto: UpdateSectionDto
  ): Promise<Section> {
    return this.curriculumService.updateSection(id, updateSectionDto)
  }

  @Delete('sections/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete section by ID' })
  @ApiResponse({ status: 200, description: 'Section deleted successfully' })
  deleteSection(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    return this.curriculumService.deleteSection(id)
  }

  @Patch('sections/:id/reorder')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reorder section by updating orderIndex' })
  @ApiResponse({ status: 200, description: 'Section reordered successfully' })
  reorderSection(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: { orderIndex: number; curriculumId?: string }
  ): Promise<Section> {
    return this.curriculumService.reorderSectionAdvanced(id, body.orderIndex, body.curriculumId)
  }

  // MATERIAL ENDPOINTS
  @Post('sections/:id/materials')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create material in section' })
  @ApiResponse({ status: 201, description: 'Material created successfully' })
  createMaterial(
    @Param('id', new ParseUUIDPipe({ version: '4' })) sectionId: string,
    @Body() createMaterialDto: CreateMaterialDto
  ): Promise<Material> {
    return this.curriculumService.createMaterial(sectionId, createMaterialDto)
  }

  @Get('materials/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get material by ID' })
  @ApiResponse({ status: 200, description: 'Return material by ID' })
  findMaterialById(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<Material> {
    return this.curriculumService.findMaterialById(id)
  }

  @Patch('materials/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update material by ID' })
  @ApiResponse({ status: 200, description: 'Material updated successfully' })
  updateMaterial(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() updateMaterialDto: UpdateMaterialDto
  ): Promise<Material> {
    return this.curriculumService.updateMaterial(id, updateMaterialDto)
  }

  @Patch('materials/:id/reorder')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reorder material by updating orderIndex' })
  @ApiResponse({ status: 200, description: 'Material reordered successfully' })
  reorderMaterial(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: { orderIndex: number; sectionId?: string }
  ): Promise<Material> {
    return this.curriculumService.reorderMaterialAdvanced(id, body.orderIndex, body.sectionId)
  }

  @Delete('materials/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete material by ID' })
  @ApiResponse({ status: 200, description: 'Material deleted successfully' })
  async deleteMaterial(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const result = await this.curriculumService.deleteMaterial(id)
    
    // If material had a storage key, attempt cleanup
    if (result.storageKey) {
      try {
        await this.uploadService.deleteFile(result.storageKey)
        this.logger.log(`Cleaned up file: ${result.storageKey}`)
      } catch (error) {
        this.logger.warn(`Failed to cleanup file ${result.storageKey}:`, error)
        // Don't throw error - material is already deleted from DB
      }
    }
    
    return { message: 'Material deleted successfully' }
  }

  @Patch('materials/:id/complete-upload')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Mark material upload as complete' })
  @ApiResponse({ status: 200, description: 'Material upload marked as complete' })
  markMaterialUploadComplete(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string
  ): Promise<Material> {
    return this.curriculumService.markMaterialUploadComplete(id)
  }

  // GRID-BASED REORDER ENDPOINTS
  @Patch(':courseId/topics/reorder')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reorder topics (curricula) in a course' })
  @ApiResponse({ status: 200, description: 'Topics reordered successfully' })
  async reorderTopics(
    @Param('courseId', new ParseUUIDPipe({ version: '4' })) courseId: string,
    @Body() body: { idsInOrder: string[] }
  ): Promise<Curriculum[]> {
    const { idsInOrder } = body
    
    if (!idsInOrder || !Array.isArray(idsInOrder)) {
      throw new BadRequestException('idsInOrder must be an array of topic IDs')
    }
    
    return this.curriculumService.reorderTopics(courseId, idsInOrder)
  }

  @Patch('topics/:topicId/lessons/reorder')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reorder lessons (sections) in a topic' })
  @ApiResponse({ status: 200, description: 'Lessons reordered successfully' })
  async reorderLessons(
    @Param('topicId', new ParseUUIDPipe({ version: '4' })) topicId: string,
    @Body() body: { idsInOrder: string[] }
  ): Promise<Section[]> {
    const { idsInOrder } = body
    
    if (!idsInOrder || !Array.isArray(idsInOrder)) {
      throw new BadRequestException('idsInOrder must be an array of lesson IDs')
    }
    
    return this.curriculumService.reorderLessons(topicId, idsInOrder)
  }

  @Patch('lessons/:lessonId/materials/reorder')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reorder materials in a lesson' })
  @ApiResponse({ status: 200, description: 'Materials reordered successfully' })
  async reorderMaterials(
    @Param('lessonId', new ParseUUIDPipe({ version: '4' })) lessonId: string,
    @Body() body: { idsInOrder: string[] }
  ): Promise<Material[]> {
    const { idsInOrder } = body
    
    if (!idsInOrder || !Array.isArray(idsInOrder)) {
      throw new BadRequestException('idsInOrder must be an array of material IDs')
    }
    
    return this.curriculumService.reorderMaterials(lessonId, idsInOrder)
  }

  // VALIDATION ENDPOINTS
  @Get('courses/:courseId/completion-validation')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Validate course completion percentages for publishing' })
  @ApiResponse({ status: 200, description: 'Course completion validation results' })
  async validateCourseCompletion(
    @Param('courseId', new ParseUUIDPipe({ version: '4' })) courseId: string
  ) {
    return this.curriculumValidationService.validateCourseCompletionPercentages(courseId)
  }

  @Get('topics/:topicId/completion-validation')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Validate topic completion percentages' })
  @ApiResponse({ status: 200, description: 'Topic completion validation results' })
  async validateTopicCompletion(
    @Param('topicId', new ParseUUIDPipe({ version: '4' })) topicId: string
  ) {
    return this.curriculumValidationService.validateTopicCompletionPercentages(topicId)
  }

  @Get('lessons/:lessonId/completion-validation')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Validate lesson completion percentages' })
  @ApiResponse({ status: 200, description: 'Lesson completion validation results' })
  async validateLessonCompletion(
    @Param('lessonId', new ParseUUIDPipe({ version: '4' })) lessonId: string
  ) {
    return this.curriculumValidationService.validateLessonCompletionPercentages(lessonId)
  }

  @Patch('lessons/:lessonId/auto-fix-completion')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Auto-fix lesson completion percentages by distributing evenly' })
  @ApiResponse({ status: 200, description: 'Lesson completion percentages fixed' })
  async autoFixLessonCompletion(
    @Param('lessonId', new ParseUUIDPipe({ version: '4' })) lessonId: string
  ) {
    return this.curriculumValidationService.autoFixLessonCompletionPercentages(lessonId)
  }

  // MATERIAL UPLOAD ENDPOINTS
  @Post('materials/:id/upload-url')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Generate presigned URL for material upload' })
  @ApiResponse({ status: 200, description: 'Presigned URL generated successfully' })
  async generateMaterialUploadUrl(
    @Param('id', new ParseUUIDPipe({ version: '4' })) materialId: string,
    @Body() body: { fileName: string; contentType: string }
  ) {
    const { fileName, contentType } = body
    
    try {
      const uploadData = await this.uploadService.generateMaterialUploadUrl(
        materialId, 
        fileName, 
        contentType
      )
      
      return uploadData
    } catch (error) {
      this.logger.error('Failed to generate material upload URL:', error)
      throw new BadRequestException('Failed to generate upload URL')
    }
  }

  @Get('materials/:id/signed-url')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR, UserRole.LEARNER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get signed URL for material access' })
  @ApiResponse({ status: 200, description: 'Signed URL generated successfully' })
  async getMaterialSignedUrl(@Param('id', new ParseUUIDPipe({ version: '4' })) materialId: string) {
    const material = await this.curriculumService.findMaterialById(materialId)
    
    if (!material.storageKey || !material.isUploadComplete) {
      throw new BadRequestException('Material is not available for download')
    }
    
    try {
      const signedUrl = await this.uploadService.generateSignedUrl(material.storageKey)
      
      return {
        signedUrl,
        material: {
          id: material.id,
          type: material.type,
          fileName: material.fileName,
          contentType: material.contentType,
          sizeBytes: material.sizeBytes
        }
      }
    } catch (error) {
      this.logger.error('Failed to generate signed URL:', error)
      throw new BadRequestException('Failed to generate signed URL')
    }
  }
}