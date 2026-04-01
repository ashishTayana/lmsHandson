import { Injectable, NotFoundException, ConflictException, BadRequestException, Inject, forwardRef } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, QueryFailedError, Like } from 'typeorm'
import { Course, Module, Lesson, Curriculum, Section, Material } from '@orion/db'
import { CreateCourseDto, UpdateCourseDto, CreateModuleDto, UpdateModuleDto, CreateLessonDto, UpdateLessonDto } from '@orion/types/dto'
import { CurriculumValidationService } from '../curriculum/curriculum-validation.service'

// Utility function to convert title to kebab-case slug
function toSlug(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

@Injectable()
export class CoursesService {
  constructor(
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
    @InjectRepository(Module)
    private readonly moduleRepository: Repository<Module>,
    @InjectRepository(Lesson)
    private readonly lessonRepository: Repository<Lesson>,
    @Inject(forwardRef(() => CurriculumValidationService))
    private readonly curriculumValidationService: CurriculumValidationService,
  ) {}

  async create(createCourseDto: CreateCourseDto): Promise<Course> {
    // Generate slug if not provided
    let slug = createCourseDto.slug
    if (!slug) {
      slug = toSlug(createCourseDto.title)
      
      // Check for slug collisions and append suffix if needed
      let counter = 0
      let uniqueSlug = slug
      while (await this.courseRepository.findOne({ where: { code: uniqueSlug } })) {
        counter++
        uniqueSlug = `${slug}-${counter}`
      }
      slug = uniqueSlug
    }

    const courseData = {
      ...createCourseDto,
      code: slug,  // Map slug to code property
      description: createCourseDto.summary,  // Map summary to description property
      summary: undefined  // Remove the original summary to avoid conflicts
    }

    const course = this.courseRepository.create(courseData)
    
    try {
      return await this.courseRepository.save(course) as unknown as Course
    } catch (error) {
      if (error instanceof QueryFailedError && error.message.includes('duplicate key')) {
        throw new ConflictException('A course with this slug already exists')
      }
      throw error
    }
  }

  // Public method - find published courses with search and pagination
  async findPublishedCourses(search?: string, page = 1, limit = 10): Promise<{ courses: Course[], total: number, page: number, totalPages: number }> {
    const query = this.courseRepository.createQueryBuilder('course')
      .where('course.isPublished = :published', { published: true })
      .orderBy('course.createdAt', 'DESC')

    if (search) {
      query.andWhere(
        '(course.title ILIKE :search OR course.description ILIKE :search)',
        { search: `%${search}%` }
      )
    }

    const [courses, total] = await query
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount()

    return {
      courses,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    }
  }

  // Public method - get featured courses for landing page
  async getFeaturedCourses(limit = 6): Promise<Course[]> {
    return this.courseRepository.find({
      where: { isPublished: true },
      order: { 
        // Order by creation date desc to show newest courses as featured
        createdAt: 'DESC' 
      },
      take: limit
    })
  }

  // Public method - get total number of published courses for academy stats
  async getTotalCourses(): Promise<number> {
    return await this.courseRepository.count({
      where: { isPublished: true }
    })
  }

  // Admin method - find all courses with enhanced filtering
  async findAll(
    search?: string,
    page = 1,
    limit = 10,
    status?: string,
    createdFrom?: Date,
    createdTo?: Date,
    updatedFrom?: Date,
    updatedTo?: Date
  ): Promise<{ courses: Course[], total: number, page: number, totalPages: number }> {
    const query = this.courseRepository.createQueryBuilder('course')
      .orderBy('course.createdAt', 'DESC')

    // Add search filter
    if (search) {
      query.andWhere(
        '(course.title ILIKE :search OR course.description ILIKE :search)',
        { search: `%${search}%` }
      )
    }

    // Add status filter
    if (status) {
      if (status === 'published') {
        query.andWhere('course.isPublished = :published', { published: true })
      } else if (status === 'draft') {
        query.andWhere('course.isPublished = :published', { published: false })
      }
    }

    if (createdFrom) {
      query.andWhere('course.createdAt >= :createdFrom', { createdFrom })
    }

    if (createdTo) {
      query.andWhere('course.createdAt <= :createdTo', { createdTo })
    }

    if (updatedFrom) {
      query.andWhere('course.updatedAt >= :updatedFrom', { updatedFrom })
    }

    if (updatedTo) {
      query.andWhere('course.updatedAt <= :updatedTo', { updatedTo })
    }

    const [courses, total] = await query
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount()

    return {
      courses,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    }
  }

  // Find course by ID with optional hierarchy
  async findOne(id: string, includeHierarchy = false): Promise<Course> {
    const course = await this.courseRepository.findOne({
      where: { id },
      relations: includeHierarchy ? ['curricula', 'curricula.sections', 'curricula.sections.materials'] : []
    })
    
    if (!course) {
      throw new NotFoundException(`Course with ID "${id}" not found`)
    }
    
    return course
  }

  // Find course by slug with full hierarchy (public method)
  async findBySlug(slug: string): Promise<Course> {
    const course = await this.courseRepository.findOne({
      where: { code: slug, isPublished: true },
      relations: ['curricula', 'curricula.sections', 'curricula.sections.materials'],
      order: {
        curricula: { orderIndex: 'ASC' }
      }
    })
    
    if (!course) {
      throw new NotFoundException(`Course with slug "${slug}" not found or not published`)
    }
    
    return course
  }

  async update(id: string, updateCourseDto: UpdateCourseDto): Promise<Course> {
    // If publishing the course, validate it meets requirements
    if (updateCourseDto.isPublished === true) {
      await this.validateCourseForPublishing(id)
    }
    
    // Handle field mapping for updates like we do for create
    const updateData = {
      ...updateCourseDto,
      // Map summary to description property if summary is provided
      ...(updateCourseDto.summary !== undefined && {
        description: updateCourseDto.summary,
        summary: undefined  // Remove the original summary to avoid conflicts
      })
    }
    
    await this.courseRepository.update(id, updateData)
    return this.findOne(id)
  }

  // Enhanced publishing validation with grid-based rules
  private async validateCourseForPublishing(courseId: string): Promise<void> {
    const validation = await this.getPublishValidation(courseId)
    
    if (!validation.canPublish) {
      throw new BadRequestException(validation.issues.join('. '))
    }
  }

  // Get detailed validation results using new grid-based validation system
  async getPublishValidation(courseId: string): Promise<{
    canPublish: boolean
    issues: string[]
    recommendations: string[]
    curriculumValidations: Array<{
      curriculumId: string
      curriculumTitle: string
      isValid: boolean
      sectionCount: number
      sectionsWithMaterial: number
      missingSections: number
    }>
    completionValidation?: any
  }> {
    const course = await this.courseRepository.findOne({
      where: { id: courseId },
      relations: ['curricula', 'curricula.sections', 'curricula.sections.materials']
    })

    if (!course) {
      throw new NotFoundException(`Course with ID "${courseId}" not found`)
    }

    const issues: string[] = []
    const recommendations: string[] = []
    const curriculumValidations: Array<{
      curriculumId: string
      curriculumTitle: string
      isValid: boolean
      sectionCount: number
      sectionsWithMaterial: number
      missingSections: number
    }> = []

    // Validate course has at least 1 topic (curriculum)
    if (!course.curricula || course.curricula.length === 0) {
      issues.push('Course must have at least one topic and lesson, and each lesson\'s items must total 100%')
      recommendations.push('Add your first topic to get started')
      return { canPublish: false, issues, recommendations, curriculumValidations }
    }

    // Use the new completion percentage validation service
    let completionValidation
    try {
      completionValidation = await this.curriculumValidationService.validateCourseCompletionPercentages(courseId)
      
      if (!completionValidation.canPublish) {
        issues.push(completionValidation.summary)
        issues.push(...completionValidation.issues)
      }
    } catch (error) {
      // Fallback to legacy validation if new service fails
      console.warn('Completion validation failed, using legacy validation:', error)
      completionValidation = null
    }

    // Legacy validation for backwards compatibility and additional checks
    let validCurricula = 0
    let curriculaWithSections = 0
    let totalSectionsWithMaterial = 0

    for (const curriculum of course.curricula) {
      const sections = curriculum.sections || []
      const sectionCount = sections.length
      
      if (sectionCount === 0) {
        recommendations.push(`Consider adding lessons to topic "${curriculum.title}" or remove the empty topic`)
        
        curriculumValidations.push({
          curriculumId: curriculum.id,
          curriculumTitle: curriculum.title,
          isValid: false,
          sectionCount: 0,
          sectionsWithMaterial: 0,
          missingSections: 0
        })
        continue
      }

      curriculaWithSections++
      
      // Check each section has material
      let sectionsWithMaterial = 0
      const sectionsWithoutMaterial: string[] = []

      for (const section of sections) {
        const completedMaterials = (section.materials || []).filter(material => material.isUploadComplete)
        if (completedMaterials.length > 0) {
          sectionsWithMaterial++
          totalSectionsWithMaterial++
        } else {
          sectionsWithoutMaterial.push(section.title)
        }
      }

      // A curriculum is valid if it has at least one section with material
      const isValid = sectionsWithMaterial > 0
      const missingSections = sectionCount - sectionsWithMaterial

      curriculumValidations.push({
        curriculumId: curriculum.id,
        curriculumTitle: curriculum.title,
        isValid,
        sectionCount,
        sectionsWithMaterial,
        missingSections
      })

      if (isValid) {
        validCurricula++
        if (sectionsWithoutMaterial.length > 0) {
          recommendations.push(`Consider adding materials to remaining ${missingSections} lesson(s) in topic "${curriculum.title}": ${sectionsWithoutMaterial.join(', ')}`)
        }
      } else {
        recommendations.push(`Add materials to at least one lesson in topic "${curriculum.title}"`)  
      }
    }

    // Check minimum viable publishing condition
    if (curriculaWithSections === 0) {
      if (!issues.some(i => i.includes('topic and lesson'))) {
        issues.push('Course needs at least one topic with lessons to be published')
      }
      recommendations.push('Add lessons to at least one topic')
    } else if (totalSectionsWithMaterial === 0 && (!completionValidation || completionValidation.canPublish)) {
      if (!issues.some(i => i.includes('topic and lesson'))) {
        issues.push('Course needs at least one lesson with completed learning items to be published')
      }
      recommendations.push('Upload materials to at least one lesson in any topic')
    }

    // Add recommendations for overall course improvement
    if (curriculaWithSections > 0 && validCurricula < curriculaWithSections) {
      const invalidCount = curriculaWithSections - validCurricula
      recommendations.push(`To improve the course, consider adding materials to ${invalidCount} additional topic(s)`)
    }

    // Course can be published if completion validation passes OR legacy validation passes
    const canPublish = completionValidation ? completionValidation.canPublish : (issues.length === 0 && totalSectionsWithMaterial > 0)

    return {
      canPublish,
      issues,
      recommendations,
      curriculumValidations,
      completionValidation
    }
  }

  // Publish course with validation
  async publishCourse(courseId: string): Promise<{ course: Course; message: string }> {
    await this.validateCourseForPublishing(courseId)
    
    await this.courseRepository.update(courseId, { isPublished: true })
    const course = await this.findOne(courseId, true)
    
    return {
      course,
      message: 'Course published successfully'
    }
  }

  // Unpublish course
  async unpublishCourse(courseId: string): Promise<{ course: Course; message: string }> {
    const course = await this.findOne(courseId)
    
    if (!course.isPublished) {
      throw new BadRequestException('Course is already unpublished')
    }
    
    await this.courseRepository.update(courseId, { isPublished: false })
    const updatedCourse = await this.findOne(courseId, true)
    
    return {
      course: updatedCourse,
      message: 'Course unpublished successfully'
    }
  }

  async remove(id: string): Promise<void> {
    const course = await this.findOne(id)
    
    // Cascading delete: first delete lessons, then modules, then course
    await this.lessonRepository.delete({ moduleId: id })
    await this.moduleRepository.delete({ courseId: id })
    
    const result = await this.courseRepository.delete(id)
    if (result.affected === 0) {
      throw new NotFoundException(`Course with ID "${id}" not found`)
    }
  }

  // Module management methods
  async createModule(courseId: string, createModuleDto: CreateModuleDto): Promise<Module> {
    // Verify course exists
    await this.findOne(courseId)
    
    const moduleData = {
      ...createModuleDto,
      courseId
    }

    const module = this.moduleRepository.create(moduleData)
    
    try {
      return await this.moduleRepository.save(module) as unknown as Module
    } catch (error) {
      throw new ConflictException('Failed to create module')
    }
  }

  async updateModule(id: string, updateModuleDto: UpdateModuleDto): Promise<Module> {
    const module = await this.moduleRepository.findOne({ where: { id } })
    if (!module) {
      throw new NotFoundException(`Module with ID "${id}" not found`)
    }

    await this.moduleRepository.update(id, updateModuleDto)
    return await this.moduleRepository.findOne({ where: { id } }) as Module
  }

  async deleteModule(id: string): Promise<void> {
    const module = await this.moduleRepository.findOne({ where: { id } })
    if (!module) {
      throw new NotFoundException(`Module with ID "${id}" not found`)
    }

    // Delete all lessons in this module first
    await this.lessonRepository.delete({ moduleId: id })
    
    // Then delete the module
    await this.moduleRepository.delete(id)
  }

  // Lesson management methods
  async createLesson(moduleId: string, createLessonDto: CreateLessonDto): Promise<Lesson> {
    // Verify module exists
    const module = await this.moduleRepository.findOne({ where: { id: moduleId } })
    if (!module) {
      throw new NotFoundException(`Module with ID "${moduleId}" not found`)
    }
    
    const lessonData = {
      ...createLessonDto,
      moduleId
    }

    const lesson = this.lessonRepository.create(lessonData)
    
    try {
      return await this.lessonRepository.save(lesson) as unknown as Lesson
    } catch (error) {
      throw new ConflictException('Failed to create lesson')
    }
  }

  async updateLesson(id: string, updateLessonDto: UpdateLessonDto): Promise<Lesson> {
    const lesson = await this.lessonRepository.findOne({ where: { id } })
    if (!lesson) {
      throw new NotFoundException(`Lesson with ID "${id}" not found`)
    }

    await this.lessonRepository.update(id, updateLessonDto)
    return await this.lessonRepository.findOne({ where: { id } }) as Lesson
  }

  async deleteLesson(id: string): Promise<void> {
    const result = await this.lessonRepository.delete(id)
    if (result.affected === 0) {
      throw new NotFoundException(`Lesson with ID "${id}" not found`)
    }
  }

  // Reordering methods
  async reorderModule(id: string, orderIndex: number): Promise<Module> {
    const module = await this.moduleRepository.findOne({ where: { id } })
    if (!module) {
      throw new NotFoundException(`Module with ID "${id}" not found`)
    }

    await this.moduleRepository.update(id, { orderIndex })
    return await this.moduleRepository.findOne({ where: { id } }) as Module
  }

  async reorderLesson(id: string, orderIndex: number): Promise<Lesson> {
    const lesson = await this.lessonRepository.findOne({ where: { id } })
    if (!lesson) {
      throw new NotFoundException(`Lesson with ID "${id}" not found`)
    }

    await this.lessonRepository.update(id, { orderIndex })
    return await this.lessonRepository.findOne({ where: { id } }) as Lesson
  }

  // Note: Curricula methods are now handled via CurriculumService injection in CoursesController
}