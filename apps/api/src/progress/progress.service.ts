import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, QueryFailedError } from 'typeorm'
import { Progress, User, Lesson, Course, Module, Enrollment, EnrollmentStatus, MaterialProgress } from '@orion/db'
import {
  CreateProgressDto,
  UpdateLessonProgressDto,
  UpdateTimeSpentDto,
  CompleteLessonDto,
  LessonProgressResponseDto,
  CourseProgressResponseDto,
  ProgressStatisticsDto
} from '@orion/types'

@Injectable()
export class ProgressService {
  constructor(
    @InjectRepository(Progress)
    private readonly progressRepository: Repository<Progress>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Lesson)
    private readonly lessonRepository: Repository<Lesson>,
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
    @InjectRepository(Module)
    private readonly moduleRepository: Repository<Module>,
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>,
    @InjectRepository(MaterialProgress)
    private readonly materialProgressRepository: Repository<MaterialProgress>
  ) {}

  /**
   * Create or get existing progress record for a lesson
   */
  async createProgressRecord(userId: string, lessonId: string): Promise<LessonProgressResponseDto> {
    // Validate user exists
    const user = await this.userRepository.findOne({ where: { id: userId } })
    if (!user) {
      throw new NotFoundException(`User with ID "${userId}" not found`)
    }

    // Validate lesson exists
    const lesson = await this.lessonRepository.findOne({
      where: { id: lessonId },
      relations: ['module', 'module.course']
    })
    if (!lesson) {
      throw new NotFoundException(`Lesson with ID "${lessonId}" not found`)
    }

    // Check if user is enrolled in the course
    const enrollment = await this.enrollmentRepository.findOne({
      where: { 
        userId, 
        courseId: lesson.module.courseId,
        status: EnrollmentStatus.ACTIVE
      }
    })
    if (!enrollment) {
      throw new BadRequestException('User is not enrolled in this course or enrollment is not active')
    }

    // Check if progress record already exists
    let progress = await this.progressRepository.findOne({
      where: { userId, lessonId },
      relations: ['lesson']
    })

    if (!progress) {
      // Create new progress record
      const progressData: CreateProgressDto = {
        userId,
        lessonId,
        percentage: 0
      }

      const newProgress = this.progressRepository.create(progressData)
      try {
        progress = await this.progressRepository.save(newProgress)
        // Load lesson relation after save
        progress = await this.progressRepository.findOne({
          where: { id: progress.id },
          relations: ['lesson']
        })!
      } catch (error) {
        if (error instanceof QueryFailedError && error.message.includes('duplicate key')) {
          // Handle race condition - fetch existing record
          progress = await this.progressRepository.findOne({
            where: { userId, lessonId },
            relations: ['lesson']
          })!
        } else {
          throw error
        }
      }
    } else {
      // Update last accessed date
      progress.lastAccessedAt = new Date()
      await this.progressRepository.save(progress)
    }

    return this.toProgressResponseDto(progress!)
  }

  /**
   * Update lesson progress percentage
   */
  async updateLessonProgress(
    userId: string, 
    lessonId: string, 
    updateDto: UpdateLessonProgressDto
  ): Promise<LessonProgressResponseDto> {
    // Ensure progress record exists
    let progress = await this.progressRepository.findOne({
      where: { userId, lessonId },
      relations: ['lesson']
    })

    if (!progress) {
      // Create progress record first
      await this.createProgressRecord(userId, lessonId)
      progress = await this.progressRepository.findOne({
        where: { userId, lessonId },
        relations: ['lesson']
      })!
    }

    // Update progress
    progress.percentage = updateDto.percentage
    progress.lastAccessedAt = new Date()

    // Mark as completed if percentage is 100% or explicitly marked
    if (updateDto.percentage === 100 || updateDto.isCompleted) {
      progress.percentage = 100
      progress.completedAt = new Date()
    }

    await this.progressRepository.save(progress)

    // Update enrollment progress percentage
    await this.updateEnrollmentProgress(userId, progress.lesson.moduleId)

    return this.toProgressResponseDto(progress)
  }

  /**
   * Mark lesson as completed
   */
  async markLessonCompleted(
    userId: string, 
    lessonId: string, 
    completeDto?: CompleteLessonDto
  ): Promise<LessonProgressResponseDto> {
    const updateDto: UpdateLessonProgressDto = {
      percentage: completeDto?.finalPercentage || 100,
      isCompleted: true
    }

    return this.updateLessonProgress(userId, lessonId, updateDto)
  }

  /**
   * Get lesson progress for a user
   */
  async getLessonProgress(userId: string, lessonId: string): Promise<LessonProgressResponseDto> {
    const progress = await this.progressRepository.findOne({
      where: { userId, lessonId },
      relations: ['lesson']
    })

    if (!progress) {
      // Create initial progress record
      return this.createProgressRecord(userId, lessonId)
    }

    return this.toProgressResponseDto(progress)
  }

  /**
   * Get complete course progress for a user
   */
  async getCourseProgress(userId: string, courseId: string): Promise<CourseProgressResponseDto> {
    // Validate user is enrolled
    const enrollment = await this.enrollmentRepository.findOne({
      where: { userId, courseId }
    })
    if (!enrollment) {
      throw new NotFoundException('User is not enrolled in this course')
    }

    // Get course with full hierarchy (curricula, sections, materials AND modules, lessons for backward compatibility)
    const course = await this.courseRepository.findOne({
      where: { id: courseId },
      relations: ['curricula', 'curricula.sections', 'curricula.sections.materials', 'modules', 'modules.lessons']
    })
    if (!course) {
      throw new NotFoundException(`Course with ID "${courseId}" not found`)
    }

    // Get all material progress records for this user and course
    const materialProgressRecords = await this.materialProgressRepository.createQueryBuilder('materialProgress')
      .leftJoin('materialProgress.material', 'material')
      .leftJoin('material.section', 'section') 
      .leftJoin('section.curriculum', 'curriculum')
      .where('materialProgress.userId = :userId', { userId })
      .andWhere('curriculum.courseId = :courseId', { courseId })
      .getMany()

    // Calculate totals based on materials
    const totalMaterials = course.curricula.reduce((sum, curriculum) => {
      return sum + curriculum.sections.reduce((sectionSum, section) => {
        return sectionSum + (section.materials?.length || 0)
      }, 0)
    }, 0)
    const completedMaterials = materialProgressRecords.length // Existence = completion
    const completionPercentage = totalMaterials > 0 ? Math.round((completedMaterials / totalMaterials) * 100) : 0
    
    // Update enrollment progress in database
    if (enrollment.progress !== completionPercentage) {
      enrollment.progress = completionPercentage
      enrollment.updatedAt = new Date()
      await this.enrollmentRepository.save(enrollment)
    }

    // Get all lesson progress records for detailed breakdown
    const progressRecords = await this.progressRepository.createQueryBuilder('progress')
      .leftJoinAndSelect('progress.lesson', 'lesson')
      .leftJoin('lesson.module', 'module')
      .where('progress.userId = :userId', { userId })
      .andWhere('module.courseId = :courseId', { courseId })
      .getMany()

    // Calculate lesson totals for compatibility (handle case where modules might be undefined)
    const totalLessons = course.modules?.reduce((sum, module) => sum + (module.lessons?.length || 0), 0) || 0
    const completedLessons = progressRecords.filter(p => p.percentage === 100).length

    // Calculate total time spent (we'll need to add this to Progress entity)
    const totalTimeSpentSec = 0 // progressRecords.reduce((sum, p) => sum + (p.timeSpentSec || 0), 0)

    // Find last accessed time from either material progress or lesson progress
    const materialLastAccessed = materialProgressRecords.length > 0
      ? new Date(Math.max(...materialProgressRecords.map(mp => mp.completedAt?.getTime() || 0).filter(time => time > 0)))
      : undefined
    const lessonLastAccessed = progressRecords.length > 0
      ? new Date(Math.max(...progressRecords.map(p => p.lastAccessedAt.getTime())))
      : undefined
    
    const lastAccessedAt = [materialLastAccessed, lessonLastAccessed]
      .filter(date => date && !isNaN(date.getTime()))
      .reduce((latest, current) => latest && latest > current ? latest : current, undefined)

    // Build module progress breakdown
    const modules = course.modules?.map(module => ({
      id: module.id,
      title: module.title,
      order: module.orderIndex,
      lessons: module.lessons.map(lesson => {
        const lessonProgress = progressRecords.find(p => p.lessonId === lesson.id)
        return {
          id: lesson.id,
          title: lesson.title,
          type: lesson.type,
          order: lesson.orderIndex,
          progress: lessonProgress ? this.toProgressResponseDto(lessonProgress) : undefined
        }
      })
    }))

    return {
      userId,
      courseId,
      totalLessons,
      completedLessons,
      completionPercentage,  // Now calculated from materials
      totalTimeSpentSec,
      lastAccessedAt,
      course: {
        id: course.id,
        title: course.title,
        slug: course.code
      },
      modules
    }
  }

  /**
   * Get progress statistics for a course
   */
  async getProgressStatistics(courseId: string): Promise<ProgressStatisticsDto> {
    const course = await this.courseRepository.findOne({
      where: { id: courseId },
      relations: ['modules', 'modules.lessons']
    })
    if (!course) {
      throw new NotFoundException(`Course with ID "${courseId}" not found`)
    }

    // Get all enrollments for this course
    const totalUsers = await this.enrollmentRepository.count({
      where: { courseId }
    })

    // Get users who have started any lesson
    const usersStartedQuery = this.progressRepository.createQueryBuilder('progress')
      .leftJoin('progress.lesson', 'lesson')
      .leftJoin('lesson.module', 'module')
      .select('DISTINCT progress.userId')
      .where('module.courseId = :courseId', { courseId })

    const usersStarted = await usersStartedQuery.getCount()

    // Get users who completed the course (all lessons at 100%)
    const totalLessons = course.modules?.reduce((sum, module) => sum + (module.lessons?.length || 0), 0) || 0
    
    const usersCompletedQuery = this.progressRepository.createQueryBuilder('progress')
      .leftJoin('progress.lesson', 'lesson')
      .leftJoin('lesson.module', 'module')
      .select('progress.userId')
      .addSelect('COUNT(*)', 'completedLessons')
      .where('module.courseId = :courseId', { courseId })
      .andWhere('progress.percentage = 100')
      .groupBy('progress.userId')
      .having('COUNT(*) = :totalLessons', { totalLessons })

    const usersCompleted = await usersCompletedQuery.getCount()

    // Calculate average completion percentage across all enrolled users
    const avgCompletionQuery = this.progressRepository.createQueryBuilder('progress')
      .leftJoin('progress.lesson', 'lesson')
      .leftJoin('lesson.module', 'module')
      .select('progress.userId')
      .addSelect('AVG(progress.percentage)', 'avgPercentage')
      .where('module.courseId = :courseId', { courseId })
      .groupBy('progress.userId')

    const userAvgResults = await avgCompletionQuery.getRawMany()
    const averageCompletionPercentage = userAvgResults.length > 0
      ? userAvgResults.reduce((sum, r) => sum + parseFloat(r.avgPercentage), 0) / userAvgResults.length
      : 0

    const completionRate = totalUsers > 0 ? (usersCompleted / totalUsers) * 100 : 0

    // Get lesson-wise statistics
    const lessonStats = await Promise.all(
      course.modules?.flatMap(module => 
        module.lessons.map(async lesson => {
          const totalStarted = await this.progressRepository.count({
            where: { lessonId: lesson.id }
          })
          
          const totalCompleted = await this.progressRepository.count({
            where: { lessonId: lesson.id, percentage: 100 }
          })

          const avgTimeResult = await this.progressRepository.createQueryBuilder('progress')
            .select('AVG(progress.percentage)', 'avgTime') // Would be timeSpentSec if we add it
            .where('progress.lessonId = :lessonId', { lessonId: lesson.id })
            .getRawOne()

          return {
            lessonId: lesson.id,
            lessonTitle: lesson.title,
            totalStarted,
            totalCompleted,
            averageTimeSpentSec: 0, // parseFloat(avgTimeResult?.avgTime || '0')
            completionRate: totalStarted > 0 ? (totalCompleted / totalStarted) * 100 : 0
          }
        })
      )
    )

    return {
      courseId,
      totalUsers,
      usersStarted,
      usersCompleted,
      averageCompletionPercentage,
      averageTimeSpentSec: 0, // Will need to be calculated when we add timeSpentSec field
      completionRate,
      lessonStats
    }
  }

  /**
   * Update enrollment progress percentage based on lesson completions
   */
  private async updateEnrollmentProgress(userId: string, moduleId: string): Promise<void> {
    // Get module to find course
    const module = await this.moduleRepository.findOne({
      where: { id: moduleId },
      relations: ['course']
    })
    if (!module) return

    const courseId = module.courseId

    // Get enrollment
    const enrollment = await this.enrollmentRepository.findOne({
      where: { userId, courseId }
    })
    if (!enrollment) return

    // Calculate course progress
    const course = await this.courseRepository.findOne({
      where: { id: courseId },
      relations: ['modules', 'modules.lessons']
    })
    if (!course) return

    const totalLessons = course.modules?.reduce((sum, mod) => sum + (mod.lessons?.length || 0), 0) || 0
    
    const completedLessons = await this.progressRepository.createQueryBuilder('progress')
      .leftJoin('progress.lesson', 'lesson')
      .leftJoin('lesson.module', 'lessonModule')
      .where('progress.userId = :userId', { userId })
      .andWhere('lessonModule.courseId = :courseId', { courseId })
      .andWhere('progress.percentage = 100')
      .getCount()

    const progressPct = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0

    // Update enrollment progress
    await this.enrollmentRepository.update(enrollment.id, { 
      progress: progressPct,
      ...(progressPct === 100 ? { status: EnrollmentStatus.COMPLETED } : {})
    })
  }

  /**
   * Get overall completion rate for academy stats
   */
  async getOverallCompletionRate(): Promise<number> {
    // Get total number of active enrollments
    const totalEnrollments = await this.enrollmentRepository.count({
      where: { status: EnrollmentStatus.ACTIVE }
    })

    if (totalEnrollments === 0) {
      return 0
    }

    // Get number of completed enrollments 
    const completedEnrollments = await this.enrollmentRepository.count({
      where: { status: EnrollmentStatus.COMPLETED }
    })

    // Calculate percentage
    return Math.round((completedEnrollments / totalEnrollments) * 100)
  }

  /**
   * Convert Progress entity to response DTO
   */
  private toProgressResponseDto(progress: Progress): LessonProgressResponseDto {
    return {
      id: progress.id,
      userId: progress.userId,
      lessonId: progress.lessonId,
      percentage: progress.percentage,
      completedAt: progress.completedAt,
      lastAccessedAt: progress.lastAccessedAt,
      createdAt: progress.createdAt,
      lesson: progress.lesson ? {
        id: progress.lesson.id,
        title: progress.lesson.title,
        type: progress.lesson.type,
        durationSec: progress.lesson.durationMinutes ? progress.lesson.durationMinutes * 60 : undefined,
        order: progress.lesson.orderIndex,
        moduleId: progress.lesson.moduleId
      } : undefined
    }
  }
}