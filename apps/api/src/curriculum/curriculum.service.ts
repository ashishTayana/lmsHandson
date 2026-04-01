import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Curriculum, Section, Material } from '@orion/db'
import { 
  CreateCurriculumDto, 
  UpdateCurriculumDto, 
  CreateSectionDto, 
  UpdateSectionDto,
  CreateMaterialDto,
  UpdateMaterialDto
} from '@orion/types/dto'
import { YouTubeIframeValidator } from '../common/validators/youtube-iframe.validator'
import { IdGenerator } from '../common/utils/id-generator'
import { CurriculumValidationService } from './curriculum-validation.service'

@Injectable()
export class CurriculumService {
  constructor(
    @InjectRepository(Curriculum)
    private readonly curriculumRepository: Repository<Curriculum>,
    @InjectRepository(Section)
    private readonly sectionRepository: Repository<Section>,
    @InjectRepository(Material)
    private readonly materialRepository: Repository<Material>,
    private readonly youtubeValidator: YouTubeIframeValidator,
    private readonly curriculumValidationService: CurriculumValidationService
  ) {}

  // CURRICULUM METHODS
  async createCurriculum(courseId: string, createCurriculumDto: CreateCurriculumDto): Promise<Curriculum> {
    // Get next available orderIndex for this course
    const maxResult = await this.curriculumRepository
      .createQueryBuilder('c')
      .where('c.courseId = :courseId', { courseId })
      .select('COALESCE(MAX(c.orderIndex), -1)', 'max')
      .getRawOne()
    
    const orderIndex = (Number(maxResult.max) ?? -1) + 1
    
    // Use custom topicId if provided, otherwise auto-generate
    const topicId = createCurriculumDto.topicId || IdGenerator.generateTopicId()
    
    const curriculumData = {
      ...createCurriculumDto,
      courseId,
      orderIndex,
      topicId
    }

    const curriculum = this.curriculumRepository.create(curriculumData)
    
    try {
      return await this.curriculumRepository.save(curriculum) as unknown as Curriculum
    } catch (error: any) {
      console.error('Curriculum creation error:', error)
      if (error.code === '23505') { // PostgreSQL unique constraint violation
        throw new ConflictException('Curriculum order conflict')
      }
      throw new ConflictException('Failed to create curriculum')
    }
  }

  async findCurriculaByCourse(courseId: string, includeHierarchy = false): Promise<Curriculum[]> {
    const query = this.curriculumRepository.createQueryBuilder('curriculum')
      .where('curriculum.courseId = :courseId', { courseId })
      .orderBy('curriculum.orderIndex', 'ASC')

    if (includeHierarchy) {
      query
        .leftJoinAndSelect('curriculum.sections', 'sections')
        .leftJoinAndSelect('sections.materials', 'materials')
        .addOrderBy('sections.orderIndex', 'ASC')
        .addOrderBy('materials.orderIndex', 'ASC')
    }

    return await query.getMany()
  }

  async findCurriculumById(id: string, includeHierarchy = false): Promise<Curriculum> {
    const query = this.curriculumRepository.createQueryBuilder('curriculum')
      .where('curriculum.id = :id', { id })

    if (includeHierarchy) {
      query
        .leftJoinAndSelect('curriculum.sections', 'sections')
        .leftJoinAndSelect('sections.materials', 'materials')
        .addOrderBy('sections.orderIndex', 'ASC')
        .addOrderBy('materials.orderIndex', 'ASC')
    }

    const curriculum = await query.getOne()
    
    if (!curriculum) {
      throw new NotFoundException(`Curriculum with ID "${id}" not found`)
    }
    
    return curriculum
  }

  async updateCurriculum(id: string, updateCurriculumDto: UpdateCurriculumDto): Promise<Curriculum> {
    await this.curriculumRepository.update(id, updateCurriculumDto)
    return this.findCurriculumById(id, true)
  }

  async deleteCurriculum(id: string): Promise<void> {
    const curriculum = await this.findCurriculumById(id)
    
    // Cascading delete: first delete materials, then sections, then curriculum
    const sections = await this.sectionRepository.find({ where: { curriculumId: id } })
    
    for (const section of sections) {
      await this.materialRepository.delete({ sectionId: section.id })
    }
    
    await this.sectionRepository.delete({ curriculumId: id })
    await this.curriculumRepository.delete(id)
  }

  async reorderCurriculum(id: string, orderIndex: number): Promise<Curriculum> {
    await this.curriculumRepository.update(id, { orderIndex })
    return this.findCurriculumById(id)
  }

  // Alias method for controller compatibility
  async updateCurriculumOrder(id: string, orderIndex: number): Promise<Curriculum> {
    return this.reorderCurriculum(id, orderIndex)
  }

  // SECTION METHODS
  async createSection(curriculumId: string, createSectionDto: CreateSectionDto): Promise<Section> {
    // Verify curriculum exists
    await this.findCurriculumById(curriculumId)
    
    // Use custom lessonId if provided, otherwise auto-generate
    const lessonId = createSectionDto.lessonId || IdGenerator.generateLessonId()
    
    const sectionData = {
      ...createSectionDto,
      curriculumId,
      lessonId
    }

    const section = this.sectionRepository.create(sectionData)
    
    try {
      return await this.sectionRepository.save(section) as unknown as Section
    } catch (error) {
      throw new ConflictException('Failed to create section')
    }
  }

  async findSectionById(id: string, includeMaterials = false): Promise<Section> {
    const query = this.sectionRepository.createQueryBuilder('section')
      .where('section.id = :id', { id })

    if (includeMaterials) {
      query.leftJoinAndSelect('section.materials', 'materials').addOrderBy('materials.orderIndex', 'ASC')
    }

    const section = await query.getOne()
    
    if (!section) {
      throw new NotFoundException(`Section with ID "${id}" not found`)
    }
    
    return section
  }

  async updateSection(id: string, updateSectionDto: UpdateSectionDto): Promise<Section> {
    await this.sectionRepository.update(id, updateSectionDto)
    return this.findSectionById(id, true)
  }

  async deleteSection(id: string): Promise<void> {
    const section = await this.findSectionById(id)
    
    // Delete all materials in this section first
    await this.materialRepository.delete({ sectionId: id })
    
    // Then delete the section
    await this.sectionRepository.delete(id)
  }

  async reorderSection(id: string, orderIndex: number): Promise<Section> {
    await this.sectionRepository.update(id, { orderIndex })
    return this.findSectionById(id)
  }

  // Alias method for controller compatibility
  async updateSectionOrder(id: string, orderIndex: number): Promise<Section> {
    return this.reorderSection(id, orderIndex)
  }

  // MATERIAL METHODS
  async createMaterial(sectionId: string, createMaterialDto: CreateMaterialDto): Promise<Material> {
    // Verify section exists
    await this.findSectionById(sectionId)
    
    // Validate YouTube iframe content if present
    const validatedDto = await this.validateMaterialContent(createMaterialDto)
    
    // Get next available orderIndex for this section
    const maxResult = await this.materialRepository
      .createQueryBuilder('m')
      .where('m.sectionId = :sectionId', { sectionId })
      .select('COALESCE(MAX(m.orderIndex), -1)', 'max')
      .getRawOne()
    
    const orderIndex = (Number(maxResult.max) ?? -1) + 1
    
    const materialData = {
      ...validatedDto,
      sectionId,
      orderIndex
    }

    const material = this.materialRepository.create(materialData)
    
    try {
      const createdMaterial = await this.materialRepository.save(material) as unknown as Material
      
      // Recalculate section duration from materials
      await this.recalculateSectionDuration(sectionId)
      
      // Validate completion percentages for the lesson after material creation
      if (createdMaterial.completionPercent > 0) {
        await this.validateLessonCompletionAfterMaterialChange(sectionId)
      }
      
      return createdMaterial
    } catch (error) {
      throw new ConflictException('Failed to create material')
    }
  }

  async findMaterialById(id: string): Promise<Material> {
    const material = await this.materialRepository.findOne({ where: { id } })
    
    if (!material) {
      throw new NotFoundException(`Material with ID "${id}" not found`)
    }
    
    return material
  }

  async updateMaterial(id: string, updateMaterialDto: UpdateMaterialDto): Promise<Material> {
    // Validate YouTube iframe content if present
    const validatedDto = await this.validateMaterialContent(updateMaterialDto)
    
    await this.materialRepository.update(id, validatedDto)
    const updatedMaterial = await this.findMaterialById(id)
    
    // Recalculate section duration if duration was updated
    if (updateMaterialDto.duration !== undefined) {
      await this.recalculateSectionDuration(updatedMaterial.sectionId)
    }
    
    // Validate completion percentages for the lesson after material update
    if (updateMaterialDto.completionPercent !== undefined) {
      await this.validateLessonCompletionAfterMaterialChange(updatedMaterial.sectionId)
    }
    
    return updatedMaterial
  }

  async deleteMaterial(id: string): Promise<{ material: Material, storageKey?: string }> {
    const material = await this.findMaterialById(id)
    const sectionId = material.sectionId
    
    // Delete from database
    await this.materialRepository.delete(id)
    
    // Recalculate section duration after deletion
    await this.recalculateSectionDuration(sectionId)
    
    // Return material info for potential cleanup
    return { material, storageKey: material.storageKey }
  }

  async markMaterialUploadComplete(id: string): Promise<Material> {
    // First, verify the material has a storage key
    const material = await this.findMaterialById(id)
    
    if (!material.storageKey || material.storageKey.trim() === '') {
      throw new BadRequestException(
        'Cannot mark upload as complete: Material has no associated file. Please upload a file first.'
      )
    }

    await this.materialRepository.update(id, { isUploadComplete: true })
    return this.findMaterialById(id)
  }

  async reorderMaterial(id: string, orderIndex: number, newSectionId?: string): Promise<Material> {
    const material = await this.findMaterialById(id)
    const oldSectionId = material.sectionId
    
    // If moving to different section, verify new section exists
    if (newSectionId && newSectionId !== oldSectionId) {
      await this.findSectionById(newSectionId)
      
      // Update material with new section and order
      await this.materialRepository.update(id, {
        sectionId: newSectionId,
        orderIndex
      })
      
      // Reorder remaining materials in old section
      await this.normalizeOrderIndexes('material', oldSectionId, 'sectionId')
      
      // Reorder materials in new section
      await this.normalizeOrderIndexes('material', newSectionId, 'sectionId')
    } else {
      // Simple reorder within same section
      await this.materialRepository.update(id, { orderIndex })
    }
    
    return this.findMaterialById(id)
  }

  // Enhanced reordering methods with proper order normalization
  async reorderCurriculumAdvanced(id: string, newOrderIndex: number): Promise<Curriculum> {
    const curriculum = await this.findCurriculumById(id)
    const courseId = curriculum.courseId
    
    // Get all curricula in the course ordered by current orderIndex
    const curricula = await this.curriculumRepository.find({
      where: { courseId },
      order: { orderIndex: 'ASC' }
    })
    
    // Remove the curriculum from its current position
    const filteredCurricula = curricula.filter(c => c.id !== id)
    
    // Insert at new position
    filteredCurricula.splice(newOrderIndex, 0, curriculum)
    
    // Update all order indexes in a transaction
    await this.curriculumRepository.manager.transaction(async (manager) => {
      for (let i = 0; i < filteredCurricula.length; i++) {
        await manager.update(Curriculum, filteredCurricula[i].id, { orderIndex: i })
      }
    })
    
    return this.findCurriculumById(id)
  }

  async reorderSectionAdvanced(id: string, newOrderIndex: number, newCurriculumId?: string): Promise<Section> {
    const section = await this.findSectionById(id)
    const oldCurriculumId = section.curriculumId
    
    if (newCurriculumId && newCurriculumId !== oldCurriculumId) {
      // Moving to different curriculum
      await this.findCurriculumById(newCurriculumId)
      
      // Update section with new curriculum and order
      await this.sectionRepository.update(id, {
        curriculumId: newCurriculumId,
        orderIndex: newOrderIndex
      })
      
      // Normalize order indexes in both curricula
      await this.normalizeOrderIndexes('section', oldCurriculumId, 'curriculumId')
      await this.normalizeOrderIndexes('section', newCurriculumId, 'curriculumId')
    } else {
      // Reordering within same curriculum
      const sections = await this.sectionRepository.find({
        where: { curriculumId: oldCurriculumId },
        order: { orderIndex: 'ASC' }
      })
      
      const filteredSections = sections.filter(s => s.id !== id)
      filteredSections.splice(newOrderIndex, 0, section)
      
      await this.sectionRepository.manager.transaction(async (manager) => {
        for (let i = 0; i < filteredSections.length; i++) {
          await manager.update(Section, filteredSections[i].id, { orderIndex: i })
        }
      })
    }
    
    return this.findSectionById(id)
  }

  async reorderMaterialAdvanced(id: string, newOrderIndex: number, newSectionId?: string): Promise<Material> {
    const material = await this.findMaterialById(id)
    const oldSectionId = material.sectionId
    
    if (newSectionId && newSectionId !== oldSectionId) {
      // Moving to different section
      await this.findSectionById(newSectionId)
      
      await this.materialRepository.update(id, {
        sectionId: newSectionId,
        orderIndex: newOrderIndex
      })
      
      // Normalize order indexes in both sections
      await this.normalizeOrderIndexes('material', oldSectionId, 'sectionId')
      await this.normalizeOrderIndexes('material', newSectionId, 'sectionId')
    } else {
      // Reordering within same section
      const materials = await this.materialRepository.find({
        where: { sectionId: oldSectionId },
        order: { orderIndex: 'ASC' }
      })
      
      const filteredMaterials = materials.filter(m => m.id !== id)
      filteredMaterials.splice(newOrderIndex, 0, material)
      
      await this.materialRepository.manager.transaction(async (manager) => {
        for (let i = 0; i < filteredMaterials.length; i++) {
          await manager.update(Material, filteredMaterials[i].id, { orderIndex: i })
        }
      })
    }
    
    return this.findMaterialById(id)
  }

  /**
   * Normalizes order indexes to prevent gaps and conflicts
   */
  private async normalizeOrderIndexes(
    entityType: 'curriculum' | 'section' | 'material',
    parentId: string,
    parentField: string
  ): Promise<void> {
    let repository: Repository<any>
    let entityClass: any
    
    switch (entityType) {
      case 'curriculum':
        repository = this.curriculumRepository
        entityClass = Curriculum
        break
      case 'section':
        repository = this.sectionRepository
        entityClass = Section
        break
      case 'material':
        repository = this.materialRepository
        entityClass = Material
        break
    }
    
    const entities = await repository.find({
      where: { [parentField]: parentId },
      order: { orderIndex: 'ASC' }
    })
    
    await repository.manager.transaction(async (manager) => {
      for (let i = 0; i < entities.length; i++) {
        if (entities[i].orderIndex !== i) {
          await manager.update(entityClass, entities[i].id, { orderIndex: i })
        }
      }
    })
  }

  // GRID-BASED REORDER METHODS
  
  /**
   * Reorder topics (curricula) by course with specific order array
   */
  async reorderTopics(courseId: string, idsInOrder: string[]): Promise<Curriculum[]> {
    if (!idsInOrder || idsInOrder.length === 0) {
      throw new BadRequestException('idsInOrder array cannot be empty')
    }

    // Verify all curricula exist and belong to this course
    const existingCurricula = await this.curriculumRepository.find({
      where: { courseId },
      order: { orderIndex: 'ASC' }
    })

    // Validate that all provided IDs exist and belong to this course
    const existingIds = new Set(existingCurricula.map(c => c.id))
    const invalidIds = idsInOrder.filter(id => !existingIds.has(id))
    
    if (invalidIds.length > 0) {
      throw new BadRequestException(`Topics not found or don't belong to this course: ${invalidIds.join(', ')}`)
    }

    // Update order indexes in transaction
    await this.curriculumRepository.manager.transaction(async (manager) => {
      for (let i = 0; i < idsInOrder.length; i++) {
        await manager.update(Curriculum, idsInOrder[i], { orderIndex: i })
      }
    })

    // Return reordered curricula
    return this.findCurriculaByCourse(courseId)
  }

  /**
   * Reorder lessons (sections) by topic with specific order array
   */
  async reorderLessons(topicId: string, idsInOrder: string[]): Promise<Section[]> {
    if (!idsInOrder || idsInOrder.length === 0) {
      throw new BadRequestException('idsInOrder array cannot be empty')
    }

    // Verify topic exists
    await this.findCurriculumById(topicId)

    // Get existing sections for this curriculum
    const existingSections = await this.sectionRepository.find({
      where: { curriculumId: topicId },
      order: { orderIndex: 'ASC' }
    })

    // Validate that all provided IDs exist and belong to this curriculum
    const existingIds = new Set(existingSections.map(s => s.id))
    const invalidIds = idsInOrder.filter(id => !existingIds.has(id))
    
    if (invalidIds.length > 0) {
      throw new BadRequestException(`Lessons not found or don't belong to this topic: ${invalidIds.join(', ')}`)
    }

    // Update order indexes in transaction
    await this.sectionRepository.manager.transaction(async (manager) => {
      for (let i = 0; i < idsInOrder.length; i++) {
        await manager.update(Section, idsInOrder[i], { orderIndex: i })
      }
    })

    // Return reordered sections
    return this.sectionRepository.find({
      where: { curriculumId: topicId },
      order: { orderIndex: 'ASC' }
    })
  }

  /**
   * Reorder materials by lesson with specific order array
   */
  async reorderMaterials(lessonId: string, idsInOrder: string[]): Promise<Material[]> {
    if (!idsInOrder || idsInOrder.length === 0) {
      throw new BadRequestException('idsInOrder array cannot be empty')
    }

    // Verify lesson exists
    await this.findSectionById(lessonId)

    // Get existing materials for this section
    const existingMaterials = await this.materialRepository.find({
      where: { sectionId: lessonId },
      order: { orderIndex: 'ASC' }
    })

    // Validate that all provided IDs exist and belong to this lesson
    const existingIds = new Set(existingMaterials.map(m => m.id))
    const invalidIds = idsInOrder.filter(id => !existingIds.has(id))
    
    if (invalidIds.length > 0) {
      throw new BadRequestException(`Materials not found or don't belong to this lesson: ${invalidIds.join(', ')}`)
    }

    // Update order indexes in transaction
    await this.materialRepository.manager.transaction(async (manager) => {
      for (let i = 0; i < idsInOrder.length; i++) {
        await manager.update(Material, idsInOrder[i], { orderIndex: i })
      }
    })

    // Return reordered materials
    return this.materialRepository.find({
      where: { sectionId: lessonId },
      order: { orderIndex: 'ASC' }
    })
  }

  /**
   * Validates material content, specifically YouTube iframe codes
   * SECURITY CRITICAL: Prevents stored XSS vulnerabilities
   */
  private async validateMaterialContent(dto: CreateMaterialDto | UpdateMaterialDto): Promise<CreateMaterialDto | UpdateMaterialDto> {
    const validatedDto = { ...dto }

    // Validate YouTube iframe content if present
    if (dto.type === 'youtube' && dto.youtubeEmbedUrl) {
      const validationResult = this.youtubeValidator.validateAndSanitize(dto.youtubeEmbedUrl)
      
      if (!validationResult.isValid) {
        this.youtubeValidator.throwValidationError(validationResult)
      }

      // Store the sanitized embed URL (canonical src)
      validatedDto.youtubeEmbedUrl = validationResult.sanitizedSrc
      
      // Store additional metadata for future reference
      validatedDto.meta = {
        ...dto.meta,
        videoId: validationResult.videoId,
        embedUrl: validationResult.embedUrl,
        validatedAt: new Date().toISOString()
      }
    }

    return validatedDto
  }

  /**
   * Validates lesson completion percentages after material changes and logs warnings
   */
  private async validateLessonCompletionAfterMaterialChange(sectionId: string): Promise<void> {
    try {
      const validationResult = await this.curriculumValidationService.validateLessonCompletionPercentages(sectionId)
      
      if (!validationResult.isValid) {
        console.warn(`Lesson "${validationResult.lessonTitle}" completion validation failed:`, {
          currentTotal: validationResult.currentTotal,
          expectedTotal: validationResult.expectedTotal,
          issues: validationResult.issues
        })
        
        // For now, just log warnings. In future versions, this could throw validation errors
        // Uncomment the following line to enforce strict validation:
        // throw new BadRequestException(`Lesson completion validation failed: ${validationResult.issues.join(', ')}`)
      }
    } catch (error) {
      console.warn('Failed to validate lesson completion percentages:', error)
      // Don't throw error to avoid breaking material creation/update flows
    }
  }

  /**
   * Recalculates section (lesson) duration from sum of material durations
   * Material-first duration hierarchy: materials → lessons → topics
   */
  private async recalculateSectionDuration(sectionId: string): Promise<void> {
    try {
      // Get all materials for this section
      const materials = await this.materialRepository.find({
        where: { sectionId }
      })
      
      // Calculate total duration from materials (default to 30 if not set)
      const totalDuration = materials.reduce((sum, material) => {
        return sum + (material.duration || 30)
      }, 0)
      
      // Update section duration
      await this.sectionRepository.update(sectionId, { duration: totalDuration })
      
      console.log(`Recalculated section ${sectionId} duration: ${totalDuration} minutes from ${materials.length} materials`)
      
      // Get section to find curriculum and recalculate curriculum duration
      const section = await this.sectionRepository.findOne({ where: { id: sectionId } })
      if (section?.curriculumId) {
        await this.recalculateCurriculumDuration(section.curriculumId)
      }
    } catch (error) {
      console.warn('Failed to recalculate section duration:', error)
      // Don't throw error to avoid breaking material creation/update flows
    }
  }

  /**
   * Recalculates curriculum (topic) duration from sum of section (lesson) durations
   * Material-first duration hierarchy: materials → lessons → topics
   */
  private async recalculateCurriculumDuration(curriculumId: string): Promise<void> {
    try {
      // Get all sections for this curriculum
      const sections = await this.sectionRepository.find({
        where: { curriculumId }
      })
      
      // Calculate total duration from sections (default to 30 if not set)
      const totalDuration = sections.reduce((sum, section) => {
        return sum + (section.duration || 30)
      }, 0)
      
      // Update curriculum duration
      await this.curriculumRepository.update(curriculumId, { duration: totalDuration })
      
      console.log(`Recalculated curriculum ${curriculumId} duration: ${totalDuration} minutes from ${sections.length} sections`)
    } catch (error) {
      console.warn('Failed to recalculate curriculum duration:', error)
      // Don't throw error to avoid breaking flows
    }
  }

  /**
   * Validates course completion percentages for publishing using hierarchical system
   */
  async validateCourseForPublishing(courseId: string): Promise<{ canPublish: boolean; issues: string[] }> {
    try {
      // This now uses the hierarchical validation system
      const validation = await this.curriculumValidationService.validateCourseCompletionPercentages(courseId)
      
      return {
        canPublish: validation.canPublish,
        issues: validation.issues
      }
    } catch (error) {
      console.error('Failed to validate course for publishing:', error)
      return {
        canPublish: false,
        issues: ['Course validation failed due to internal error']
      }
    }
  }

  /**
   * Get detailed hierarchical validation breakdown for debugging
   */
  async getHierarchicalValidation(courseId: string) {
    try {
      return await this.curriculumValidationService.validateCourseHierarchical(courseId)
    } catch (error) {
      console.error('Failed to get hierarchical validation:', error)
      throw error
    }
  }
}