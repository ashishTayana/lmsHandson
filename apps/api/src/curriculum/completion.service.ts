import { Injectable, BadRequestException, ConflictException, Logger } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Material, Section, Curriculum, MaterialProgress, User } from '@orion/db'
import { CurriculumValidationService } from './curriculum-validation.service'

export interface MaterialCompletionStatus {
  id: string
  title: string
  completionPercent: number
  isComplete: boolean
  isReadyForCompletion: boolean
  completedAt?: Date
  validationErrors: string[]
  canBeCompleted: boolean
}

export interface LessonCompletionStatus {
  id: string
  title: string
  completionPercent: number
  isCompletable: boolean
  isComplete: boolean
  completedAt?: Date
  materials: MaterialCompletionStatus[]
  totalMaterials: number
  completedMaterials: number
  validationIssues: string[]
  canBeCompleted: boolean
  nextRequiredActions: string[]
}

export interface LessonProgressBreakdown {
  id: string
  title: string
  overallProgress: number
  materialProgress: Array<{
    id: string
    title: string
    completionPercent: number
    isComplete: boolean
    progressContribution: number
  }>
  completionRequirements: {
    allMaterialsReady: boolean
    completionPercentageValid: boolean
    noValidationErrors: boolean
  }
  estimatedTimeToComplete?: number
}

@Injectable()
export class CompletionService {
  private readonly logger = new Logger(CompletionService.name)

  constructor(
    @InjectRepository(Section)
    private readonly sectionRepository: Repository<Section>,
    @InjectRepository(Material)
    private readonly materialRepository: Repository<Material>,
    @InjectRepository(MaterialProgress)
    private readonly materialProgressRepository: Repository<MaterialProgress>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly validationService: CurriculumValidationService
  ) {}

  /**
   * Get detailed completion status for a lesson (user-specific)
   */
  async getLessonCompletionStatus(lessonId: string, userId: string): Promise<LessonCompletionStatus> {
    const lesson = await this.sectionRepository.findOne({
      where: { id: lessonId },
      relations: ['materials']
    })

    if (!lesson) {
      throw new BadRequestException(`Lesson with ID "${lessonId}" not found`)
    }

    const materials = lesson.materials || []
    const materialStatuses = await Promise.all(
      materials.map(material => this.getMaterialCompletionStatus(material.id, userId))
    )

    // Calculate completion metrics
    const totalMaterials = materials.length
    const completedMaterials = materialStatuses.filter(m => m.isComplete).length
    const readyMaterials = materialStatuses.filter(m => m.isReadyForCompletion).length
    
    // Calculate lesson completion percentage using hierarchical system
    // In hierarchical system, lesson completion is based on materials within the lesson
    const completionPercent = totalMaterials > 0 
      ? Math.round(
          materialStatuses.reduce((sum, material) => {
            return sum + (material.isComplete ? material.completionPercent : 0)
          }, 0)
        )
      : 0

    // Use hierarchical validation - more flexible than flat 100% requirement
    const validationResult = await this.validationService.validateLessonCompletionPercentages(lessonId)
    const allMaterialsReady = readyMaterials === totalMaterials
    const allMaterialsComplete = completedMaterials === totalMaterials
    
    // In hierarchical system, completion percentage validation is more flexible:
    // - Materials can total less than 100% (as long as they have meaningful percentages)
    // - We just check they don't exceed 100% and have some completion weights
    const completionPercentageValid = validationResult.currentTotal > 0 && validationResult.currentTotal <= 100

    // Determine if lesson can be completed with hierarchical validation
    const canBeCompleted = allMaterialsReady && allMaterialsComplete && completionPercentageValid
    const isCompletable = canBeCompleted

    // Generate validation issues and next actions for hierarchical system
    const validationIssues: string[] = [...validationResult.issues]
    const nextRequiredActions: string[] = []

    if (!completionPercentageValid) {
      if (validationResult.currentTotal === 0) {
        nextRequiredActions.push(`Set completion percentages for materials (currently all are 0%)`)
      } else if (validationResult.currentTotal > 100) {
        nextRequiredActions.push(`Reduce completion percentages (currently ${validationResult.currentTotal}%, exceeds 100%)`)
      }
      // Note: We no longer require exactly 100% in hierarchical system
    }
    
    if (!allMaterialsReady) {
      const notReadyCount = totalMaterials - readyMaterials
      nextRequiredActions.push(`Complete uploads and preparation for ${notReadyCount} material(s)`)
    }

    if (!allMaterialsComplete && allMaterialsReady) {
      const incompleteCount = totalMaterials - completedMaterials
      nextRequiredActions.push(`Mark ${incompleteCount} material(s) as complete`)
    }

    // Update lesson's completion fields in database based on user's progress
    await this.updateLessonCompletionFields(lesson.id, userId, {
      completionPercent,
      isCompletable,
      validationIssues: validationIssues.join('; ') || null,
      lastValidatedAt: new Date()
    })

    return {
      id: lesson.id,
      title: lesson.title,
      completionPercent,
      isCompletable,
      isComplete: allMaterialsComplete && canBeCompleted,
      completedAt: allMaterialsComplete ? new Date() : undefined,
      materials: materialStatuses,
      totalMaterials,
      completedMaterials,
      validationIssues,
      canBeCompleted,
      nextRequiredActions
    }
  }

  /**
   * Get detailed completion status for a material (user-specific)
   */
  async getMaterialCompletionStatus(materialId: string, userId: string): Promise<MaterialCompletionStatus> {
    const material = await this.materialRepository.findOne({
      where: { id: materialId }
    })

    if (!material) {
      throw new BadRequestException(`Material with ID "${materialId}" not found`)
    }

    // Check if user has completed this material
    const materialProgress = await this.materialProgressRepository.findOne({
      where: { materialId, userId }
    })

    const isComplete = !!materialProgress
    const completedAt = materialProgress?.completedAt

    const validationErrors: string[] = []
    
    // Check readiness for completion based on source kind
    // Use more lenient validation to handle edge cases
    let isReadyForCompletion = true
    
    switch (material.sourceKind) {
      case 'file':
        // For file materials, check if we have any way to access the file
        // Allow completion if storageKey exists (even if isUploadComplete is false)
        // or if publicUrl exists (for publicly accessible files)
        // This handles edge cases where upload completed but isUploadComplete flag wasn't set
        const hasFileAccess = material.storageKey || material.publicUrl || material.fileKey
        if (!hasFileAccess) {
          isReadyForCompletion = false
          validationErrors.push('File material must have a storage key, public URL, or file key to be marked as complete')
        }
        // Note: We allow completion even if isUploadComplete is false, as long as we have file access
        // This handles cases where the file was uploaded but the flag wasn't properly set
        break
      case 'link':
        // For link materials, check linkUrl
        if (!material.linkUrl || material.linkUrl.trim() === '') {
          isReadyForCompletion = false
          validationErrors.push('External link URL must be provided for link materials')
        }
        break
      case 'embed':
        // For embed materials, check for embedHtml, youtubeEmbedUrl, or linkUrl
        // Some materials might have the embed URL in linkUrl instead
        const hasEmbedContent = material.embedHtml || material.youtubeEmbedUrl || material.linkUrl
        if (!hasEmbedContent) {
          isReadyForCompletion = false
          validationErrors.push('Embed material must have embed HTML, YouTube embed URL, or link URL to be marked as complete')
        }
        break
      default:
        // For unknown sourceKind, be more lenient - check if material has any content
        const hasAnyContent = material.storageKey || material.publicUrl || material.linkUrl || 
                             material.embedHtml || material.youtubeEmbedUrl
        if (!hasAnyContent) {
          isReadyForCompletion = false
          validationErrors.push(`Material with source kind "${material.sourceKind}" must have content to be marked as complete`)
        }
        break
    }

    // Check completion percentage is set
    // Allow completion even if percentage is 0 (some materials might not contribute to completion)
    // Only fail if it's explicitly null or undefined (which shouldn't happen due to default, but check anyway)
    if (material.completionPercent === null || material.completionPercent === undefined) {
      validationErrors.push('Completion percentage must be set (can be 0 for non-contributing materials)')
    }
    // Note: We don't require completionPercent > 0 because some materials might be optional
    // and not contribute to lesson completion percentage

    // Determine if material can be completed
    const canBeCompleted = isReadyForCompletion && validationErrors.length === 0

    // Log validation details for debugging
    if (!canBeCompleted) {
      this.logger.debug(
        `Material ${material.id} (${material.title}) cannot be completed. ` +
        `SourceKind: ${material.sourceKind}, ` +
        `Validation errors: ${validationErrors.join('; ')}`
      )
    }

    return {
      id: material.id,
      title: material.title,
      completionPercent: material.completionPercent,
      isComplete,
      isReadyForCompletion,
      completedAt,
      validationErrors,
      canBeCompleted
    }
  }

  /**
   * Get detailed progress breakdown for a lesson (user-specific)
   */
  async getLessonProgressBreakdown(lessonId: string, userId: string): Promise<LessonProgressBreakdown> {
    const completionStatus = await this.getLessonCompletionStatus(lessonId, userId)
    
    const materialProgress = completionStatus.materials.map(material => ({
      id: material.id,
      title: material.title,
      completionPercent: material.completionPercent,
      isComplete: material.isComplete,
      progressContribution: material.isComplete ? material.completionPercent : 0
    }))

    const completionRequirements = {
      allMaterialsReady: completionStatus.materials.every(m => m.isReadyForCompletion),
      completionPercentageValid: completionStatus.materials.every(m => m.completionPercent > 0),
      noValidationErrors: completionStatus.validationIssues.length === 0
    }

    const estimatedTimeToComplete = this.calculateEstimatedTime(completionStatus.materials)

    return {
      id: completionStatus.id,
      title: completionStatus.title,
      overallProgress: completionStatus.completionPercent,
      materialProgress,
      completionRequirements,
      estimatedTimeToComplete
    }
  }

  /**
   * Mark a material as complete for a specific user
   */
  async markMaterialComplete(materialId: string, userId: string): Promise<MaterialCompletionStatus> {
    // First validate that material is ready for completion
    const materialStatus = await this.getMaterialCompletionStatus(materialId, userId)
    
    if (!materialStatus.canBeCompleted) {
      const errorMessage = `Material cannot be completed. Issues: ${materialStatus.validationErrors.join(', ')}`
      this.logger.warn(
        `Cannot complete material ${materialId} for user ${userId}: ${errorMessage}`
      )
      throw new BadRequestException(errorMessage)
    }

    // If already complete, return current status (handle gracefully instead of throwing error)
    if (materialStatus.isComplete) {
      this.logger.log(
        `Material ${materialId} already completed by user ${userId}, returning current status`
      )
      return materialStatus
    }

    // Use upsert to handle race conditions - check if record already exists
    let materialProgress = await this.materialProgressRepository.findOne({
      where: { materialId, userId }
    })

    if (!materialProgress) {
      // Create MaterialProgress record for this user
      materialProgress = this.materialProgressRepository.create({
        materialId,
        userId
      })
      
      try {
        await this.materialProgressRepository.save(materialProgress)
        this.logger.log(
          `Successfully created MaterialProgress record for material ${materialId}, user ${userId}`
        )
      } catch (error: any) {
        // Handle unique constraint violation (race condition)
        if (error.code === '23505' || error.message?.includes('duplicate key')) {
          this.logger.log(
            `MaterialProgress already exists for material ${materialId}, user ${userId} (race condition handled)`
          )
          // Fetch the existing record
          materialProgress = await this.materialProgressRepository.findOne({
            where: { materialId, userId }
          })
          if (!materialProgress) {
            // Should not happen, but handle edge case
            this.logger.error(
              `MaterialProgress not found after duplicate key error for material ${materialId}, user ${userId}`
            )
            throw new BadRequestException('Failed to save material completion status')
          }
        } else {
          // Re-throw other errors
          this.logger.error(
            `Failed to save MaterialProgress for material ${materialId}, user ${userId}: ${error.message}`
          )
          throw error
        }
      }
    } else {
      this.logger.log(
        `MaterialProgress already exists for material ${materialId}, user ${userId}`
      )
    }

    // Return updated status
    return this.getMaterialCompletionStatus(materialId, userId)
  }

  /**
   * Mark lesson as complete for a specific user (validates all materials are 100% complete)
   */
  async markLessonComplete(lessonId: string, userId: string): Promise<LessonCompletionStatus> {
    const status = await this.getLessonCompletionStatus(lessonId, userId)
    
    if (!status.canBeCompleted) {
      throw new BadRequestException(
        `Lesson cannot be completed. Issues: ${status.validationIssues.join(', ')}. ` +
        `Required actions: ${status.nextRequiredActions.join(', ')}`
      )
    }

    if (status.completedMaterials !== status.totalMaterials) {
      throw new BadRequestException(
        `All materials must be completed before lesson can be marked complete. ` +
        `${status.completedMaterials}/${status.totalMaterials} materials completed.`
      )
    }

    // Lesson completion is implicit - when all materials are complete, lesson is complete
    return this.getLessonCompletionStatus(lessonId, userId)
  }

  /**
   * Reset material completion for a specific user (admin only)
   */
  async resetMaterialCompletion(materialId: string, userId: string): Promise<MaterialCompletionStatus> {
    await this.materialProgressRepository.delete({ materialId, userId })
    return this.getMaterialCompletionStatus(materialId, userId)
  }

  /**
   * Reset lesson completion for a specific user (admin only)
   */
  async resetLessonCompletion(lessonId: string, userId: string): Promise<LessonCompletionStatus> {
    const lesson = await this.sectionRepository.findOne({
      where: { id: lessonId },
      relations: ['materials']
    })

    if (!lesson) {
      throw new BadRequestException(`Lesson with ID "${lessonId}" not found`)
    }

    // Reset all materials in the lesson for this user
    const materialIds = lesson.materials.map(m => m.id)
    if (materialIds.length > 0) {
      await this.materialProgressRepository.delete({ 
        materialId: { $in: materialIds } as any,
        userId 
      })
    }

    return this.getLessonCompletionStatus(lessonId, userId)
  }

  /**
   * Bulk update completion status for multiple materials for a specific user
   */
  async bulkUpdateMaterialCompletion(materialIds: string[], isComplete: boolean, userId: string): Promise<MaterialCompletionStatus[]> {
    const results = []

    for (const materialId of materialIds) {
      if (isComplete) {
        try {
          const result = await this.markMaterialComplete(materialId, userId)
          results.push(result)
        } catch (error) {
          // For bulk operations, we continue with other materials even if one fails
          const status = await this.getMaterialCompletionStatus(materialId, userId)
          results.push(status)
        }
      } else {
        const result = await this.resetMaterialCompletion(materialId, userId)
        results.push(result)
      }
    }

    return results
  }

  /**
   * Bulk get completion status for multiple materials for a specific user (Instructor access)
   */
  async bulkGetMaterialCompletionStatus(materialIds: string[], userId: string): Promise<MaterialCompletionStatus[]> {
    const results = []

    for (const materialId of materialIds) {
      try {
        const status = await this.getMaterialCompletionStatus(materialId, userId)
        results.push(status)
      } catch (error) {
        // For bulk operations, we continue with other materials even if one fails
        // Return a basic status indicating the material couldn't be found or accessed
        results.push({
          id: materialId,
          title: 'Unknown Material',
          completionPercent: 0,
          isComplete: false,
          isReadyForCompletion: false,
          completedAt: null,
          validationErrors: ['Material not found or inaccessible'],
          canBeCompleted: false
        })
      }
    }

    return results
  }

  /**
   * Private helper to update lesson completion fields
   */
  private async updateLessonCompletionFields(
    lessonId: string,
    userId: string,
    fields: {
      completionPercent: number
      isCompletable: boolean
      validationIssues: string | null
      lastValidatedAt: Date
    }
  ): Promise<void> {
    // Note: In the per-user system, we don't update global lesson fields
    // Completion status is calculated on-the-fly from MaterialProgress records
    // This method can be used for caching or audit purposes if needed
  }

  /**
   * Private helper to calculate estimated completion time
   */
  private calculateEstimatedTime(materials: MaterialCompletionStatus[]): number | undefined {
    const incompleteMaterials = materials.filter(m => !m.isComplete && m.isReadyForCompletion)
    if (incompleteMaterials.length === 0) return undefined
    
    // Simple estimation: assume 5 minutes per material
    return incompleteMaterials.length * 5
  }
}