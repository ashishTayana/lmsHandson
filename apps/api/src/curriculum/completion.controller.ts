import {
  Controller,
  Get,
  Put,
  Post,
  Param,
  Body,
  UseGuards,
  ParseUUIDPipe,
  BadRequestException,
  Logger,
  Request
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger'
import { AuthGuard } from '@nestjs/passport'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { UserRole } from '@orion/types'
import { CompletionService, LessonCompletionStatus, MaterialCompletionStatus, LessonProgressBreakdown } from './completion.service'

@ApiTags('Lesson Completion')
@Controller('completion')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@ApiBearerAuth()
export class CompletionController {
  private readonly logger = new Logger(CompletionController.name)

  constructor(private readonly completionService: CompletionService) {}

  // LESSON COMPLETION ENDPOINTS
  @Get('lessons/:id/status')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR, UserRole.LEARNER)
  @ApiOperation({ summary: 'Get lesson completion status with validation details' })
  @ApiResponse({ status: 200, description: 'Lesson completion status retrieved' })
  async getLessonCompletionStatus(
    @Param('id', new ParseUUIDPipe({ version: '4' })) lessonId: string,
    @Request() req: any
  ): Promise<LessonCompletionStatus> {
    const userId = req.user.sub || req.user.userId
    this.logger.log(`Getting completion status for lesson: ${lessonId}, user: ${userId}`)
    return this.completionService.getLessonCompletionStatus(lessonId, userId)
  }

  @Get('lessons/:id/progress')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR, UserRole.LEARNER)
  @ApiOperation({ summary: 'Get detailed lesson progress breakdown' })
  @ApiResponse({ status: 200, description: 'Lesson progress breakdown retrieved' })
  async getLessonProgressBreakdown(
    @Param('id', new ParseUUIDPipe({ version: '4' })) lessonId: string,
    @Request() req: any
  ): Promise<LessonProgressBreakdown> {
    const userId = req.user.sub || req.user.userId
    this.logger.log(`Getting progress breakdown for lesson: ${lessonId}, user: ${userId}`)
    return this.completionService.getLessonProgressBreakdown(lessonId, userId)
  }

  @Put('lessons/:id/complete')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiOperation({ 
    summary: 'Mark lesson as complete (validates all materials are 100% complete)',
    description: 'This endpoint enforces 100% completion validation - all lesson items must be complete before lesson can be marked complete'
  })
  @ApiResponse({ status: 200, description: 'Lesson marked as complete' })
  @ApiResponse({ status: 400, description: 'Lesson cannot be completed - validation failed' })
  async markLessonComplete(
    @Param('id', new ParseUUIDPipe({ version: '4' })) lessonId: string,
    @Request() req: any
  ): Promise<LessonCompletionStatus> {
    const userId = req.user.sub || req.user.userId
    this.logger.log(`Attempting to complete lesson: ${lessonId}, user: ${userId}`)
    
    try {
      const result = await this.completionService.markLessonComplete(lessonId, userId)
      this.logger.log(`Successfully completed lesson: ${lessonId}, user: ${userId}`)
      return result
    } catch (error) {
      this.logger.warn(`Failed to complete lesson ${lessonId} for user ${userId}: ${error instanceof Error ? error.message : String(error)}`)
      throw error
    }
  }

  @Put('lessons/:id/reset')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Reset lesson completion status (admin only)' })
  @ApiResponse({ status: 200, description: 'Lesson completion reset' })
  async resetLessonCompletion(
    @Param('id', new ParseUUIDPipe({ version: '4' })) lessonId: string,
    @Request() req: any
  ): Promise<LessonCompletionStatus> {
    const userId = req.user.sub || req.user.userId
    this.logger.log(`Resetting completion for lesson: ${lessonId}, user: ${userId}`)
    return this.completionService.resetLessonCompletion(lessonId, userId)
  }

  // MATERIAL/LESSON ITEM COMPLETION ENDPOINTS
  @Get('materials/:id/status')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR, UserRole.LEARNER)
  @ApiOperation({ summary: 'Get material completion status' })
  @ApiResponse({ status: 200, description: 'Material completion status retrieved' })
  async getMaterialCompletionStatus(
    @Param('id', new ParseUUIDPipe({ version: '4' })) materialId: string,
    @Request() req: any
  ): Promise<MaterialCompletionStatus> {
    const userId = req.user.sub || req.user.userId
    this.logger.log(`Getting completion status for material: ${materialId}, user: ${userId}`)
    return this.completionService.getMaterialCompletionStatus(materialId, userId)
  }

  @Put('materials/:id/complete')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR, UserRole.LEARNER)
  @ApiOperation({ 
    summary: 'Mark lesson item (material) as complete',
    description: 'Validates that the material is ready for completion (uploads finished, etc.) before marking complete'
  })
  @ApiResponse({ status: 200, description: 'Material marked as complete' })
  @ApiResponse({ status: 400, description: 'Material cannot be completed - validation failed' })
  async markMaterialComplete(
    @Param('id', new ParseUUIDPipe({ version: '4' })) materialId: string,
    @Request() req: any
  ): Promise<MaterialCompletionStatus> {
    const userId = req.user.sub || req.user.userId
    this.logger.log(`Attempting to complete material: ${materialId}, user: ${userId}`)
    
    try {
      const result = await this.completionService.markMaterialComplete(materialId, userId)
      this.logger.log(`Successfully completed material: ${materialId}, user: ${userId}`)
      return result
    } catch (error) {
      this.logger.warn(`Failed to complete material ${materialId} for user ${userId}: ${error instanceof Error ? error.message : String(error)}`)
      throw error
    }
  }

  @Put('materials/:id/reset')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Reset material completion status (admin only)' })
  @ApiResponse({ status: 200, description: 'Material completion reset' })
  async resetMaterialCompletion(
    @Param('id', new ParseUUIDPipe({ version: '4' })) materialId: string,
    @Request() req: any
  ): Promise<MaterialCompletionStatus> {
    const userId = req.user.sub || req.user.userId
    this.logger.log(`Resetting completion for material: ${materialId}, user: ${userId}`)
    return this.completionService.resetMaterialCompletion(materialId, userId)
  }

  // BULK OPERATIONS
  @Post('materials/bulk-complete')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Bulk update completion status for multiple materials' })
  @ApiResponse({ status: 200, description: 'Materials completion status updated' })
  async bulkUpdateMaterialCompletion(
    @Body() body: { materialIds: string[]; isComplete: boolean },
    @Request() req: any
  ): Promise<MaterialCompletionStatus[]> {
    const { materialIds, isComplete } = body
    const userId = req.user.sub || req.user.userId
    
    if (!Array.isArray(materialIds) || materialIds.length === 0) {
      throw new BadRequestException('materialIds must be a non-empty array')
    }

    // Validate all IDs are UUIDs
    for (const id of materialIds) {
      if (!id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)) {
        throw new BadRequestException(`Invalid UUID format: ${id}`)
      }
    }

    this.logger.log(`Bulk updating ${materialIds.length} materials to complete=${isComplete} for user: ${userId}`)
    return this.completionService.bulkUpdateMaterialCompletion(materialIds, isComplete, userId)
  }

  @Post('materials/bulk-status')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
  @ApiOperation({ summary: 'Bulk check completion status for multiple materials for a specific user (Instructor only)' })
  @ApiResponse({ status: 200, description: 'Materials completion status retrieved' })
  async bulkGetMaterialCompletionStatus(
    @Body() body: { materialIds: string[]; userId: string },
    @Request() req: any
  ): Promise<MaterialCompletionStatus[]> {
    const { materialIds, userId } = body
    
    if (!Array.isArray(materialIds) || materialIds.length === 0) {
      throw new BadRequestException('materialIds must be a non-empty array')
    }

    if (!userId) {
      throw new BadRequestException('userId is required')
    }

    // Validate all IDs are UUIDs
    for (const id of materialIds) {
      if (!id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)) {
        throw new BadRequestException(`Invalid material UUID format: ${id}`)
      }
    }

    if (!userId.match(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)) {
      throw new BadRequestException(`Invalid user UUID format: ${userId}`)
    }

    this.logger.log(`Bulk checking completion status for ${materialIds.length} materials for user: ${userId}`)
    return this.completionService.bulkGetMaterialCompletionStatus(materialIds, userId)
  }

  // VALIDATION ENDPOINTS
  @Get('lessons/:id/validate')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR, UserRole.LEARNER)
  @ApiOperation({ 
    summary: 'Validate if lesson can be completed',
    description: 'Returns detailed validation results without actually completing the lesson'
  })
  @ApiResponse({ status: 200, description: 'Validation results returned' })
  async validateLessonCanBeCompleted(
    @Param('id', new ParseUUIDPipe({ version: '4' })) lessonId: string,
    @Request() req: any
  ): Promise<{
    canBeCompleted: boolean
    validationIssues: string[]
    nextRequiredActions: string[]
    completionPercent: number
    materialsStatus: {
      total: number
      completed: number
      ready: number
    }
  }> {
    const userId = req.user.sub || req.user.userId
    const status = await this.completionService.getLessonCompletionStatus(lessonId, userId)
    
    const materialsReady = status.materials.filter(m => m.isReadyForCompletion).length
    
    return {
      canBeCompleted: status.canBeCompleted,
      validationIssues: status.validationIssues,
      nextRequiredActions: status.nextRequiredActions,
      completionPercent: status.completionPercent,
      materialsStatus: {
        total: status.totalMaterials,
        completed: status.completedMaterials,
        ready: materialsReady
      }
    }
  }

  @Get('materials/:id/validate')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR, UserRole.LEARNER)
  @ApiOperation({ 
    summary: 'Validate if material can be completed',
    description: 'Returns detailed validation results without actually completing the material'
  })
  @ApiResponse({ status: 200, description: 'Material validation results returned' })
  async validateMaterialCanBeCompleted(
    @Param('id', new ParseUUIDPipe({ version: '4' })) materialId: string,
    @Request() req: any
  ): Promise<{
    canBeCompleted: boolean
    validationErrors: string[]
    isReadyForCompletion: boolean
    completionPercent: number
  }> {
    const userId = req.user.sub || req.user.userId
    const status = await this.completionService.getMaterialCompletionStatus(materialId, userId)
    
    return {
      canBeCompleted: status.canBeCompleted,
      validationErrors: status.validationErrors,
      isReadyForCompletion: status.isReadyForCompletion,
      completionPercent: status.completionPercent
    }
  }
}