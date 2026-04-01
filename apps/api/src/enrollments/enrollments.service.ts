import { Injectable, NotFoundException, ConflictException, ForbiddenException, BadRequestException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, QueryFailedError } from 'typeorm'
import { Enrollment, User, Course, Batch, Progress, EnrollmentStatus } from '@orion/db'
import { 
  CreateEnrollmentDto, 
  UpdateEnrollmentDto, 
  SelfEnrollmentDto,
  BulkEnrollmentDto,
  EnrollmentResponseDto,
  EnrollmentDetailResponseDto,
  EnrollmentStatisticsDto,
  CourseEnrollmentStatsDto,
  BatchEnrollmentStatsDto
} from '@orion/types/enrollment'
import { UserRole } from '@orion/types'

@Injectable()
export class EnrollmentsService {
  constructor(
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
    @InjectRepository(Batch)
    private readonly batchRepository: Repository<Batch>,
    @InjectRepository(Progress)
    private readonly progressRepository: Repository<Progress>
  ) {}

  /**
   * Create enrollment (admin only)
   */
  async createEnrollment(createEnrollmentDto: CreateEnrollmentDto): Promise<EnrollmentResponseDto> {
    // Validate user exists
    const user = await this.userRepository.findOne({ where: { id: createEnrollmentDto.userId } })
    if (!user) {
      throw new NotFoundException(`User with ID "${createEnrollmentDto.userId}" not found`)
    }

    // Validate course exists and is published
    const course = await this.courseRepository.findOne({ where: { id: createEnrollmentDto.courseId } })
    if (!course) {
      throw new NotFoundException(`Course with ID "${createEnrollmentDto.courseId}" not found`)
    }

    // Validate batch if provided
    if (createEnrollmentDto.batchId) {
      const batch = await this.batchRepository.findOne({ 
        where: { id: createEnrollmentDto.batchId, courseId: createEnrollmentDto.courseId } 
      })
      if (!batch) {
        throw new NotFoundException(`Batch with ID "${createEnrollmentDto.batchId}" not found for this course`)
      }
    }

    // Check for duplicate enrollment
    const existingEnrollment = await this.enrollmentRepository.findOne({
      where: { 
        userId: createEnrollmentDto.userId, 
        courseId: createEnrollmentDto.courseId 
      }
    })
    if (existingEnrollment) {
      throw new ConflictException('User is already enrolled in this course')
    }

    const enrollment = this.enrollmentRepository.create(createEnrollmentDto)
    
    try {
      const savedEnrollment = await this.enrollmentRepository.save(enrollment)
      return this.toResponseDto(savedEnrollment)
    } catch (error) {
      if (error instanceof QueryFailedError && error.message.includes('duplicate key')) {
        throw new ConflictException('Enrollment already exists')
      }
      throw error
    }
  }

  /**
   * Self-enrollment for learners
   */
  async selfEnrollInCourse(userId: string, courseId: string, batchId?: string): Promise<EnrollmentResponseDto> {
    // Validate course exists and is published
    const course = await this.courseRepository.findOne({ 
      where: { id: courseId, isPublished: true } 
    })
    if (!course) {
      throw new NotFoundException('Course not found or not available for enrollment')
    }

    // Validate batch if provided
    if (batchId) {
      const batch = await this.batchRepository.findOne({ 
        where: { id: batchId, courseId: courseId } 
      })
      if (!batch) {
        throw new NotFoundException('Batch not found for this course')
      }
      
      // Check if batch enrollment period is still open
      const now = new Date()
      if (now > batch.endDate) {
        throw new BadRequestException('Batch enrollment period has ended')
      }
    }

    // Check for duplicate enrollment
    const existingEnrollment = await this.enrollmentRepository.findOne({
      where: { userId, courseId }
    })
    if (existingEnrollment) {
      throw new ConflictException('You are already enrolled in this course')
    }

    const enrollmentData: CreateEnrollmentDto = {
      userId,
      courseId,
      batchId,
      status: EnrollmentStatus.ACTIVE
    }

    return this.createEnrollment(enrollmentData)
  }

  /**
   * Bulk enrollment (admin only)
   */
  async bulkEnrollment(bulkEnrollmentDto: BulkEnrollmentDto): Promise<EnrollmentResponseDto[]> {
    const results: EnrollmentResponseDto[] = []
    const errors: { userId: string; error: string }[] = []

    for (const userId of bulkEnrollmentDto.userIds) {
      try {
        const enrollment = await this.createEnrollment({
          userId,
          courseId: bulkEnrollmentDto.courseId,
          batchId: bulkEnrollmentDto.batchId,
          status: bulkEnrollmentDto.status
        })
        results.push(enrollment)
      } catch (error: any) {
        errors.push({ userId, error: error.message })
      }
    }

    if (errors.length > 0) {
      throw new BadRequestException({
        message: 'Some enrollments failed',
        successful: results,
        failed: errors
      })
    }

    return results
  }

  /**
   * Get all enrollments with filtering
   */
  async findAllEnrollments(
    courseId?: string,
    batchId?: string,
    userId?: string,
    status?: EnrollmentStatus,
    page = 1,
    limit = 20
  ): Promise<{ enrollments: EnrollmentResponseDto[], total: number, page: number, totalPages: number }> {
    const query = this.enrollmentRepository.createQueryBuilder('enrollment')
      .leftJoinAndSelect('enrollment.user', 'user')
      .leftJoinAndSelect('enrollment.course', 'course')
      .leftJoinAndSelect('enrollment.batch', 'batch')
      .orderBy('enrollment.createdAt', 'DESC')

    if (courseId) {
      query.andWhere('enrollment.courseId = :courseId', { courseId })
    }
    if (batchId) {
      query.andWhere('enrollment.batchId = :batchId', { batchId })
    }
    if (userId) {
      query.andWhere('enrollment.userId = :userId', { userId })
    }
    if (status) {
      query.andWhere('enrollment.status = :status', { status })
    }

    const [enrollments, total] = await query
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount()

    return {
      enrollments: enrollments.map(enrollment => this.toResponseDto(enrollment)),
      total,
      page,
      totalPages: Math.ceil(total / limit)
    }
  }

  /**
   * Get enrollment by ID with detailed progress
   */
  async findEnrollmentById(id: string): Promise<EnrollmentDetailResponseDto> {
    const enrollment = await this.enrollmentRepository.findOne({
      where: { id },
      relations: ['user', 'course', 'batch', 'course.modules', 'course.modules.lessons']
    })

    if (!enrollment) {
      throw new NotFoundException(`Enrollment with ID "${id}" not found`)
    }

    // Get progress information
    const progressInfo = await this.getEnrollmentProgress(enrollment.userId, enrollment.courseId)

    return {
      ...this.toResponseDto(enrollment),
      progress: progressInfo
    }
  }

  /**
   * Get user's enrollments
   */
  async getMyEnrollments(userId: string): Promise<EnrollmentResponseDto[]> {
    const enrollments = await this.enrollmentRepository.find({
      where: { userId },
      relations: ['course', 'batch'],
      order: { createdAt: 'DESC' }
    })

    return enrollments.map(enrollment => this.toResponseDto(enrollment))
  }

  /**
   * Update enrollment
   */
  async updateEnrollment(id: string, updateEnrollmentDto: UpdateEnrollmentDto): Promise<EnrollmentResponseDto> {
    const enrollment = await this.enrollmentRepository.findOne({ where: { id } })
    if (!enrollment) {
      throw new NotFoundException(`Enrollment with ID "${id}" not found`)
    }

    // Validate batch if changing
    if (updateEnrollmentDto.batchId) {
      const batch = await this.batchRepository.findOne({ 
        where: { id: updateEnrollmentDto.batchId, courseId: enrollment.courseId } 
      })
      if (!batch) {
        throw new NotFoundException('Batch not found for this course')
      }
    }

    await this.enrollmentRepository.update(id, updateEnrollmentDto)
    return this.findEnrollmentById(id)
  }

  /**
   * Delete enrollment and associated progress
   */
  async deleteEnrollment(id: string): Promise<void> {
    const enrollment = await this.enrollmentRepository.findOne({ where: { id } })
    if (!enrollment) {
      throw new NotFoundException(`Enrollment with ID "${id}" not found`)
    }

    // Delete associated progress records
    await this.progressRepository.delete({ userId: enrollment.userId })

    // Delete enrollment
    await this.enrollmentRepository.delete(id)
  }

  /**
   * Get course enrollment statistics
   */
  async getCourseStatistics(courseId: string): Promise<CourseEnrollmentStatsDto> {
    const course = await this.courseRepository.findOne({ where: { id: courseId } })
    if (!course) {
      throw new NotFoundException(`Course with ID "${courseId}" not found`)
    }

    const query = this.enrollmentRepository.createQueryBuilder('enrollment')
      .where('enrollment.courseId = :courseId', { courseId })

    const [
      totalEnrollments,
      activeEnrollments,
      completedEnrollments,
      cancelledEnrollments
    ] = await Promise.all([
      query.getCount(),
      query.clone().andWhere('enrollment.status = :status', { status: EnrollmentStatus.ACTIVE }).getCount(),
      query.clone().andWhere('enrollment.status = :status', { status: EnrollmentStatus.COMPLETED }).getCount(),
      query.clone().andWhere('enrollment.status = :status', { status: EnrollmentStatus.CANCELLED }).getCount()
    ])

    // Calculate average progress
    const avgProgress = await query
      .select('AVG(enrollment.progressPct)', 'average')
      .getRawOne()

    const averageProgress = parseFloat(avgProgress?.average || '0')
    const completionRate = totalEnrollments > 0 ? (completedEnrollments / totalEnrollments) * 100 : 0

    // Get enrollment stats by batch
    const batchStats = await this.enrollmentRepository.createQueryBuilder('enrollment')
      .leftJoin('enrollment.batch', 'batch')
      .select([
        'enrollment.batchId as batchId',
        'batch.name as batchName',
        'COUNT(*) as count'
      ])
      .where('enrollment.courseId = :courseId', { courseId })
      .groupBy('enrollment.batchId, batch.name')
      .getRawMany()

    return {
      courseId,
      courseTitle: course.title,
      totalEnrollments,
      activeEnrollments,
      completedEnrollments,
      cancelledEnrollments,
      averageProgress,
      totalTimeSpentSec: 0, // Will be calculated from progress records
      completionRate,
      enrollmentsByBatch: batchStats.map(stat => ({
        batchId: stat.batchId,
        batchName: stat.batchName || 'No Batch',
        count: parseInt(stat.count)
      }))
    }
  }

  /**
   * Get batch enrollment statistics
   */
  async getBatchStatistics(batchId: string): Promise<BatchEnrollmentStatsDto> {
    const batch = await this.batchRepository.findOne({ 
      where: { id: batchId },
      relations: ['course']
    })
    if (!batch) {
      throw new NotFoundException(`Batch with ID "${batchId}" not found`)
    }

    const query = this.enrollmentRepository.createQueryBuilder('enrollment')
      .where('enrollment.batchId = :batchId', { batchId })

    const [
      totalEnrollments,
      activeEnrollments,
      completedEnrollments,
      cancelledEnrollments
    ] = await Promise.all([
      query.getCount(),
      query.clone().andWhere('enrollment.status = :status', { status: EnrollmentStatus.ACTIVE }).getCount(),
      query.clone().andWhere('enrollment.status = :status', { status: EnrollmentStatus.COMPLETED }).getCount(),
      query.clone().andWhere('enrollment.status = :status', { status: EnrollmentStatus.CANCELLED }).getCount()
    ])

    const avgProgress = await query
      .select('AVG(enrollment.progressPct)', 'average')
      .getRawOne()

    const averageProgress = parseFloat(avgProgress?.average || '0')
    const completionRate = totalEnrollments > 0 ? (completedEnrollments / totalEnrollments) * 100 : 0

    return {
      batchId,
      batchName: batch.name,
      courseId: batch.courseId,
      courseTitle: batch.course.title,
      totalEnrollments,
      activeEnrollments,
      completedEnrollments,
      cancelledEnrollments,
      averageProgress,
      totalTimeSpentSec: 0, // Will be calculated from progress records
      completionRate
    }
  }

  /**
   * Helper method to get enrollment progress details
   */
  private async getEnrollmentProgress(userId: string, courseId: string) {
    // Get course with modules and lessons
    const course = await this.courseRepository.findOne({
      where: { id: courseId },
      relations: ['modules', 'modules.lessons']
    })

    if (!course) return null

    const totalLessons = course.modules.reduce((sum, module) => sum + module.lessons.length, 0)

    // Get progress records for this user and course
    const progressRecords = await this.progressRepository.createQueryBuilder('progress')
      .leftJoin('progress.lesson', 'lesson')
      .leftJoin('lesson.module', 'module')
      .where('progress.userId = :userId', { userId })
      .andWhere('module.courseId = :courseId', { courseId })
      .getMany()

    const completedLessons = progressRecords.filter(p => p.percentage === 100).length
    const completionPercentage = totalLessons > 0 ? (completedLessons / totalLessons) * 100 : 0

    const totalTimeSpentSec = progressRecords.reduce((sum, p) => sum + (p.percentage || 0), 0)
    const lastAccessedAt = progressRecords.length > 0 
      ? new Date(Math.max(...progressRecords.map(p => p.lastAccessedAt.getTime())))
      : null

    return {
      totalLessons,
      completedLessons,
      completionPercentage,
      totalTimeSpentSec,
      lastAccessedAt
    }
  }

  /**
   * Convert entity to response DTO
   */
  private toResponseDto(enrollment: Enrollment): EnrollmentResponseDto {
    return {
      id: enrollment.id,
      userId: enrollment.userId,
      courseId: enrollment.courseId,
      batchId: enrollment.batchId,
      status: enrollment.status,
      progressPct: enrollment.progress,
      createdAt: enrollment.createdAt,
      updatedAt: enrollment.updatedAt,
      user: enrollment.user ? {
        id: enrollment.user.id,
        name: enrollment.user.name,
        email: enrollment.user.email
      } : undefined,
      course: enrollment.course ? {
        id: enrollment.course.id,
        title: enrollment.course.title,
        slug: enrollment.course.code,
        description: enrollment.course.description,
        level: enrollment.course.level,
        coverUrl: enrollment.course.coverUrl,
        status: enrollment.course.status,
        isPublished: enrollment.course.isPublished
      } : undefined,
      batch: enrollment.batch ? {
        id: enrollment.batch.id,
        name: enrollment.batch.name,
        startDate: enrollment.batch.startDate,
        endDate: enrollment.batch.endDate
      } : undefined
    }
  }
}