import { Injectable, BadRequestException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Material, Section, Curriculum } from '@orion/db'

export interface LessonValidationResult {
  isValid: boolean
  lessonId: string
  lessonTitle: string
  currentTotal: number
  expectedTotal: number
  materials: Array<{
    id: string
    title: string
    completionPercent: number
  }>
  issues: string[]
}

export interface TopicValidationResult {
  isValid: boolean
  topicId: string
  topicTitle: string
  lessonResults: LessonValidationResult[]
  overallIssues: string[]
}

export interface CourseCompletionValidation {
  isValid: boolean
  canPublish: boolean
  topicResults: TopicValidationResult[]
  issues: string[]
  summary: string
}

export interface HierarchicalValidationResult {
  isValid: boolean
  canPublish: boolean
  coursePercentage: number
  totalTopics: number
  totalLessons: number
  topicBreakdown: Array<{
    topicId: string
    topicTitle: string
    topicPercentageOfCourse: number
    totalLessons: number
    lessons: Array<{
      lessonId: string
      lessonTitle: string
      lessonPercentageOfTopic: number
      lessonPercentageOfCourse: number
      materialCount: number
      materialsTotal: number
      isValid: boolean
      issues: string[]
    }>
    isValid: boolean
    issues: string[]
  }>
  issues: string[]
  summary: string
}

@Injectable()
export class CurriculumValidationService {
  constructor(
    @InjectRepository(Curriculum)
    private readonly curriculumRepository: Repository<Curriculum>,
    @InjectRepository(Section)
    private readonly sectionRepository: Repository<Section>,
    @InjectRepository(Material)
    private readonly materialRepository: Repository<Material>
  ) {}

  /**
   * Validates that all lessons in a topic have materials that sum to exactly 100% completion
   */
  async validateTopicCompletionPercentages(topicId: string): Promise<TopicValidationResult> {
    const topic = await this.curriculumRepository.findOne({
      where: { id: topicId },
      relations: ['sections', 'sections.materials']
    })

    if (!topic) {
      throw new BadRequestException(`Topic with ID "${topicId}" not found`)
    }

    const lessonResults: LessonValidationResult[] = []
    const overallIssues: string[] = []
    let allLessonsValid = true

    // Check each lesson (section) in this topic
    for (const section of topic.sections || []) {
      const lessonResult = await this.validateLessonCompletionPercentages(section.id)
      lessonResults.push(lessonResult)
      
      if (!lessonResult.isValid) {
        allLessonsValid = false
        overallIssues.push(`Lesson "${section.title}" has completion percentage issues`)
      }
    }

    // Check if topic has at least one lesson
    if (lessonResults.length === 0) {
      allLessonsValid = false
      overallIssues.push(`Topic "${topic.title}" must have at least one lesson`)
    }

    return {
      isValid: allLessonsValid && overallIssues.length === 0,
      topicId: topic.id,
      topicTitle: topic.title,
      lessonResults,
      overallIssues
    }
  }

  /**
   * Validates that materials in a lesson sum to exactly 100% completion
   */
  async validateLessonCompletionPercentages(lessonId: string): Promise<LessonValidationResult> {
    const lesson = await this.sectionRepository.findOne({
      where: { id: lessonId },
      relations: ['materials']
    })

    if (!lesson) {
      throw new BadRequestException(`Lesson with ID "${lessonId}" not found`)
    }

    const materials = lesson.materials || []
    const issues: string[] = []
    
    // Calculate total completion percentage
    const currentTotal = materials.reduce((sum, material) => {
      return sum + (material.completionPercent || 0)
    }, 0)

    // Use hierarchical validation: 0 < total <= 100, no longer requiring exactly 100%
    const isValid = currentTotal > 0 && currentTotal <= 100 && materials.length > 0

    // Generate specific validation issues for hierarchical system
    if (materials.length === 0) {
      issues.push('Lesson must have at least one learning item')
    } else if (currentTotal === 0) {
      issues.push('All learning items have 0% completion weight - please set completion percentages')
    } else if (currentTotal > 100) {
      issues.push(`Completion percentages sum to ${currentTotal}% which exceeds the maximum of 100%`)
    }
    // Note: In hierarchical system, we no longer require exactly 100% - any meaningful percentage (1-100%) is valid

    // Check for materials with upload requirements but incomplete uploads
    for (const material of materials) {
      if (material.sourceKind === 'file' && !material.isUploadComplete) {
        issues.push(`Material "${material.title}" requires file upload to be completed`)
      }
    }

    return {
      isValid,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      currentTotal,
      expectedTotal: 100, // Keep for compatibility but validation is now hierarchical
      materials: materials.map(m => ({
        id: m.id,
        title: m.title,
        completionPercent: m.completionPercent || 0
      })),
      issues
    }
  }

  /**
   * Validates completion percentages for an entire course
   * UPDATED: Now uses hierarchical validation system instead of requiring all lessons = 100%
   */
  async validateCourseCompletionPercentages(courseId: string): Promise<CourseCompletionValidation> {
    // Use the new hierarchical validation system
    const hierarchicalResult = await this.validateCourseHierarchical(courseId)
    
    // Convert hierarchical result to old format for backward compatibility
    const topicResults: TopicValidationResult[] = []
    
    for (const topicBreakdown of hierarchicalResult.topicBreakdown) {
      const lessonResults: LessonValidationResult[] = []
      
      for (const lesson of topicBreakdown.lessons) {
        lessonResults.push({
          isValid: lesson.isValid,
          lessonId: lesson.lessonId,
          lessonTitle: lesson.lessonTitle,
          currentTotal: lesson.materialsTotal,
          expectedTotal: 100, // Keep this for UI compatibility, but validation is now flexible
          materials: [], // We don't need to populate this for the hierarchical system
          issues: lesson.issues
        })
      }
      
      topicResults.push({
        isValid: topicBreakdown.isValid,
        topicId: topicBreakdown.topicId,
        topicTitle: topicBreakdown.topicTitle,
        lessonResults,
        overallIssues: topicBreakdown.issues
      })
    }

    return {
      isValid: hierarchicalResult.isValid,
      canPublish: hierarchicalResult.canPublish,
      topicResults,
      issues: hierarchicalResult.issues,
      summary: hierarchicalResult.summary
    }
  }

  /**
   * LEGACY: Validates completion percentages for an entire course using old flat system
   * This method is kept for backward compatibility and debugging
   */
  async validateCourseCompletionPercentagesLegacy(courseId: string): Promise<CourseCompletionValidation> {
    const topics = await this.curriculumRepository.find({
      where: { courseId },
      relations: ['sections', 'sections.materials'],
      order: { orderIndex: 'ASC' }
    })

    if (topics.length === 0) {
      return {
        isValid: false,
        canPublish: false,
        topicResults: [],
        issues: ['Course must have at least one topic'],
        summary: 'Course has no topics - cannot publish'
      }
    }

    const topicResults: TopicValidationResult[] = []
    const issues: string[] = []
    let validTopics = 0
    let totalLessons = 0
    let validLessons = 0

    // Validate each topic
    for (const topic of topics) {
      const topicResult = await this.validateTopicCompletionPercentages(topic.id)
      topicResults.push(topicResult)

      totalLessons += topicResult.lessonResults.length
      validLessons += topicResult.lessonResults.filter(l => l.isValid).length

      if (topicResult.isValid) {
        validTopics++
      } else {
        issues.push(`Topic "${topic.title}": ${topicResult.overallIssues.join(', ')}`)
      }
    }

    // Overall validation
    const isValid = validTopics === topics.length && totalLessons > 0
    const canPublish = isValid && validLessons === totalLessons

    // Generate summary message
    let summary: string
    if (totalLessons === 0) {
      summary = 'Course must have at least one topic and lesson to be published'
    } else if (!canPublish) {
      summary = `Course has ${validLessons}/${totalLessons} lessons with valid completion percentages. All lessons must have items totaling exactly 100% to publish.`
    } else {
      summary = `Course is valid: ${validTopics} topic(s) with ${validLessons} properly configured lesson(s)`
    }

    return {
      isValid,
      canPublish,
      topicResults,
      issues,
      summary
    }
  }

  /**
   * Helper method to suggest completion percentage distributions
   */
  suggestCompletionDistribution(materialCount: number): number[] {
    if (materialCount <= 0) return []
    if (materialCount === 1) return [100]
    
    // Distribute evenly and handle remainder
    const basePercentage = Math.floor(100 / materialCount)
    const remainder = 100 % materialCount
    
    const suggestions = new Array(materialCount).fill(basePercentage)
    
    // Distribute remainder to first few materials
    for (let i = 0; i < remainder; i++) {
      suggestions[i] += 1
    }
    
    return suggestions
  }

  /**
   * Auto-fix completion percentages for a lesson by distributing evenly
   */
  async autoFixLessonCompletionPercentages(lessonId: string): Promise<LessonValidationResult> {
    const lesson = await this.sectionRepository.findOne({
      where: { id: lessonId },
      relations: ['materials']
    })

    if (!lesson) {
      throw new BadRequestException(`Lesson with ID "${lessonId}" not found`)
    }

    const materials = lesson.materials || []
    if (materials.length === 0) {
      throw new BadRequestException('Cannot auto-fix: lesson has no materials')
    }

    // Calculate even distribution
    const suggestions = this.suggestCompletionDistribution(materials.length)
    
    // Update each material with the suggested percentage
    for (let i = 0; i < materials.length; i++) {
      await this.materialRepository.update(materials[i].id, {
        completionPercent: suggestions[i]
      })
    }

    // Return validation result after fixes
    return this.validateLessonCompletionPercentages(lessonId)
  }

  /**
   * Validates course using hierarchical percentage system
   * This is the NEW validation system that allows lessons with materials < 100%
   */
  async validateCourseHierarchical(courseId: string): Promise<HierarchicalValidationResult> {
    const topics = await this.curriculumRepository.find({
      where: { courseId },
      relations: ['sections', 'sections.materials'],
      order: { orderIndex: 'ASC' }
    })

    if (topics.length === 0) {
      return {
        isValid: false,
        canPublish: false,
        coursePercentage: 0,
        totalTopics: 0,
        totalLessons: 0,
        topicBreakdown: [],
        issues: ['Course must have at least one topic'],
        summary: 'Course has no topics - cannot publish'
      }
    }

    const totalTopics = topics.length
    const topicPercentageOfCourse = totalTopics > 0 ? Math.round(100 / totalTopics) : 0
    const topicBreakdown: HierarchicalValidationResult['topicBreakdown'] = []
    const issues: string[] = []
    let totalLessonsInCourse = 0
    let validTopics = 0

    // Validate each topic using hierarchical system
    for (let i = 0; i < topics.length; i++) {
      const topic = topics[i]
      const sections = topic.sections || []
      const totalLessonsInTopic = sections.length
      totalLessonsInCourse += totalLessonsInTopic

      if (totalLessonsInTopic === 0) {
        topicBreakdown.push({
          topicId: topic.id,
          topicTitle: topic.title,
          topicPercentageOfCourse,
          totalLessons: 0,
          lessons: [],
          isValid: false,
          issues: ['Topic must have at least one lesson']
        })
        issues.push(`Topic "${topic.title}" must have at least one lesson`)
        continue
      }

      const lessonPercentageOfTopic = Math.round(100 / totalLessonsInTopic)
      const lessonPercentageOfCourse = Math.round((topicPercentageOfCourse * lessonPercentageOfTopic) / 100)
      const lessons: HierarchicalValidationResult['topicBreakdown'][0]['lessons'] = []
      const topicIssues: string[] = []
      let validLessonsInTopic = 0

      // Validate each lesson in the topic
      for (const section of sections) {
        const materials = section.materials || []
        const materialCount = materials.length
        const materialsTotal = materials.reduce((sum, m) => sum + (m.completionPercent || 0), 0)
        const lessonIssues: string[] = []

        // For hierarchical system, we check if lesson has at least one material
        // and if materials have reasonable completion percentages (not all 0)
        let isLessonValid = true

        if (materialCount === 0) {
          isLessonValid = false
          lessonIssues.push('Lesson must have at least one learning item')
        } else if (materialsTotal === 0) {
          isLessonValid = false
          lessonIssues.push('All learning items have 0% completion weight - please set completion percentages')
        } else {
          // In hierarchical system, materials should sum to 100% within the lesson
          // but we're more flexible - they just need to have meaningful percentages
          if (materialsTotal > 100) {
            isLessonValid = false
            lessonIssues.push(`Lesson completion percentages sum to ${materialsTotal}% which exceeds 100%`)
          }
          // Check for incomplete uploads
          for (const material of materials) {
            if (material.sourceKind === 'file' && !material.isUploadComplete) {
              isLessonValid = false
              lessonIssues.push(`Material "${material.title}" requires file upload to be completed`)
            }
          }
        }

        lessons.push({
          lessonId: section.id,
          lessonTitle: section.title,
          lessonPercentageOfTopic,
          lessonPercentageOfCourse,
          materialCount,
          materialsTotal,
          isValid: isLessonValid,
          issues: lessonIssues
        })

        if (isLessonValid) {
          validLessonsInTopic++
        } else {
          topicIssues.push(`Lesson "${section.title}": ${lessonIssues.join(', ')}`)
        }
      }

      const isTopicValid = validLessonsInTopic > 0 // At least one valid lesson makes topic valid
      if (isTopicValid) {
        validTopics++
      }

      topicBreakdown.push({
        topicId: topic.id,
        topicTitle: topic.title,
        topicPercentageOfCourse,
        totalLessons: totalLessonsInTopic,
        lessons,
        isValid: isTopicValid,
        issues: topicIssues
      })

      issues.push(...topicIssues)
    }

    // Overall validation for hierarchical system
    const isValid = validTopics > 0 && totalLessonsInCourse > 0
    const canPublish = isValid

    // Generate summary message
    let summary: string
    if (totalLessonsInCourse === 0) {
      summary = 'Course must have at least one topic with lessons to be published'
    } else if (!canPublish) {
      summary = `Course has ${validTopics}/${totalTopics} topics with valid lessons. At least one topic must have valid lessons to publish.`
    } else {
      summary = `Course is valid using hierarchical percentage system: ${validTopics} topic(s) with ${totalLessonsInCourse} lesson(s)`
    }

    return {
      isValid,
      canPublish,
      coursePercentage: 100,
      totalTopics,
      totalLessons: totalLessonsInCourse,
      topicBreakdown,
      issues,
      summary
    }
  }

  /**
   * Get hierarchical percentage breakdown for UI display
   */
  getHierarchicalPercentages(courseId: string): Promise<{
    course: { percentage: number }
    topics: Array<{
      id: string
      title: string
      percentageOfCourse: number
      lessons: Array<{
        id: string
        title: string
        percentageOfTopic: number
        percentageOfCourse: number
        materials: Array<{
          id: string
          title: string
          percentageOfLesson: number
        }>
      }>
    }>
  }> {
    // This method would provide percentage breakdowns for UI display
    // Implementation would be similar to validateCourseHierarchical but focused on percentage calculations
    throw new Error('Method not implemented yet')
  }
}