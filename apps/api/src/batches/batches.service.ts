import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, QueryFailedError, In } from 'typeorm'
import { Batch, Course, Enrollment, User, EnrollmentStatus, MaterialProgress } from '@orion/db'
import { CreateBatchDto, UpdateBatchDto, AddLearnersToBatchDto } from '@orion/types/dto'
import { 
  BatchResponseDto, 
  BatchDetailResponseDto, 
  BatchListResponseDto,
  BatchFilterOptions,
  BatchStatus,
  BatchStatsDto,
  BatchEnrollmentDto
} from '@orion/types'

@Injectable()
export class BatchesService {
  constructor(
    @InjectRepository(Batch)
    private readonly batchRepository: Repository<Batch>,
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(MaterialProgress)
    private readonly materialProgressRepository: Repository<MaterialProgress>,
  ) {}

  async createBatch(createBatchDto: CreateBatchDto): Promise<BatchResponseDto> {
    const { courseId, startDate, endDate, name, description, instructorId, maxEnrollments, location, schedule, isOnline, curriculumIds } = createBatchDto

    // Validate course exists
    const course = await this.courseRepository.findOne({
      where: { id: courseId },
      select: ['id', 'title', 'code', 'isPublished']
    })

    if (!course) {
      throw new NotFoundException(`Course with ID "${courseId}" not found`)
    }

    // Validate instructor exists if provided
    if (instructorId) {
      const instructor = await this.userRepository.findOne({
        where: { id: instructorId },
        select: ['id', 'name', 'role']
      })

      if (!instructor) {
        throw new NotFoundException(`Instructor with ID "${instructorId}" not found`)
      }

      if (instructor.role !== 'instructor' && instructor.role !== 'admin') {
        throw new BadRequestException(`User with ID "${instructorId}" is not an instructor`)
      }
    }

    // Validate curriculumIds if provided
    if (curriculumIds && curriculumIds.length > 0) {
      // Note: In a complete implementation, you would validate that these curriculum IDs
      // belong to the specified course. For now, we'll accept them as provided.
      // This validation could be added by injecting the Curriculum repository.
    }

    // Validate date range
    const start = new Date(startDate)
    const end = new Date(endDate)

    if (end < start) {
      throw new BadRequestException('End date must be equal to or after start date')
    }

    // Check for duplicate batch name within the same course
    const existingBatch = await this.batchRepository.findOne({
      where: { name, courseId }
    })

    if (existingBatch) {
      throw new ConflictException(`A batch with name "${name}" already exists for this course`)
    }

    const batch = this.batchRepository.create({
      name,
      description,
      startDate: start,
      endDate: end,
      courseId,
      instructorId,
      maxEnrollments: maxEnrollments || 25,
      location,
      schedule,
      isOnline: isOnline || false,
      curriculumIds: curriculumIds || []
    })

    try {
      const savedBatch = await this.batchRepository.save(batch)
      
      return this.formatBatchResponse(savedBatch, course)
    } catch (error) {
      console.error('Database error when creating batch:', error);
      if (error instanceof QueryFailedError) {
        console.error('QueryFailedError details:', {
          code: error.driverError?.code,
          constraint: error.driverError?.constraint,
          detail: error.driverError?.detail,
          message: error.message
        });
        throw new ConflictException(`Failed to create batch due to database constraints: ${error.message}`)
      }
      throw error
    }
  }

  async findAllBatches(filterOptions: BatchFilterOptions = {}): Promise<BatchListResponseDto> {
    try {
      const {
        courseId,
        status,
        search,
        page = 1,
        limit = 10,
        instructorId,
        startDateFrom,
        startDateTo,
        endDateFrom,
        endDateTo,
        createdFrom,
        createdTo,
      } = filterOptions
      
      const query = this.batchRepository.createQueryBuilder('batch')
        .leftJoinAndSelect('batch.course', 'course')
        .leftJoinAndSelect('batch.instructor', 'instructor')

    // Apply filters
    if (courseId) {
      query.andWhere('batch.courseId = :courseId', { courseId })
    }

    // Filter by instructor if instructorId is provided (for trainer-specific access)
    if (instructorId) {
      query.andWhere('batch.instructorId = :instructorId', { instructorId })
    }

    if (search) {
      query.andWhere('batch.name ILIKE :search', { search: `%${search}%` })
    }

    // Apply status filter based on current date
    if (status) {
      const now = new Date()
      switch (status) {
        case BatchStatus.UPCOMING:
          query.andWhere('batch.startDate > :now', { now })
          break
        case BatchStatus.ACTIVE:
          query.andWhere('batch.startDate <= :now AND batch.endDate >= :now', { now })
          break
        case BatchStatus.COMPLETED:
          query.andWhere('batch.endDate < :now', { now })
          break
      }
    }

    if (startDateFrom) {
      query.andWhere('batch.startDate >= :startDateFrom', { startDateFrom })
    }

    if (startDateTo) {
      query.andWhere('batch.startDate <= :startDateTo', { startDateTo })
    }

    if (endDateFrom) {
      query.andWhere('batch.endDate >= :endDateFrom', { endDateFrom })
    }

    if (endDateTo) {
      query.andWhere('batch.endDate <= :endDateTo', { endDateTo })
    }

    if (createdFrom) {
      query.andWhere('batch.createdAt >= :createdFrom', { createdFrom })
    }

    if (createdTo) {
      query.andWhere('batch.createdAt <= :createdTo', { createdTo })
    }

    // Get total count for pagination
    const total = await query.getCount()

    // Apply pagination and get results
    const batches = await query
      .orderBy('batch.startDate', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany()

    // Get enrollment counts for each batch
    const batchesWithCounts = await Promise.all(
      batches.map(async (batch) => {
        const enrollmentCount = await this.enrollmentRepository.count({
          where: { 
            batchId: batch.id,
            status: EnrollmentStatus.ACTIVE
          }
        })
        
        return this.formatBatchResponse(batch, batch.course, enrollmentCount)
      })
    )

    return {
      data: batchesWithCounts,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
    } catch (error) {
      console.error('Error in findAllBatches:', error);
      if (error instanceof Error) {
        console.error('Error name:', error.name);
        console.error('Error message:', error.message);
        console.error('Error stack:', error.stack);
      }
      throw error;
    }
  }

  async findBatchById(id: string, includeEnrollments = false): Promise<BatchResponseDto | BatchDetailResponseDto> {
    const batch = await this.batchRepository.findOne({
      where: { id },
      relations: ['course', 'instructor']
    })

    if (!batch) {
      throw new NotFoundException(`Batch with ID "${id}" not found`)
    }

    if (!includeEnrollments) {
      const enrollmentCount = await this.enrollmentRepository.count({
        where: { batchId: id, status: EnrollmentStatus.ACTIVE }
      })
      
      return this.formatBatchResponse(batch, batch.course, enrollmentCount)
    }

    // Get detailed enrollments
    const enrollments = await this.enrollmentRepository.find({
      where: { batchId: id },
      relations: ['user'],
      select: {
        id: true,
        userId: true,
        status: true,
        progress: true,
        createdAt: true,
        user: {
          id: true,
          name: true,
          email: true,
          role: true
        }
      },
      order: { createdAt: 'DESC' }
    })

    const detailResponse: BatchDetailResponseDto = {
      ...this.formatBatchResponse(batch, batch.course, enrollments.length),
      enrollments: enrollments.map(enrollment => ({
        id: enrollment.id,
        userId: enrollment.userId,
        user: {
          id: enrollment.user.id,
          name: enrollment.user.name,
          email: enrollment.user.email,
          role: enrollment.user.role
        },
        status: enrollment.status,
        progressPct: enrollment.progress,
        createdAt: enrollment.createdAt.toISOString()
      }))
    }

    return detailResponse
  }

  async updateBatch(id: string, updateBatchDto: UpdateBatchDto): Promise<BatchResponseDto> {
    const batch = await this.batchRepository.findOne({
      where: { id },
      relations: ['course', 'instructor']
    })

    if (!batch) {
      throw new NotFoundException(`Batch with ID "${id}" not found`)
    }

    // If dates are being updated, validate the range
    if (updateBatchDto.startDate || updateBatchDto.endDate) {
      const startDate = updateBatchDto.startDate ? new Date(updateBatchDto.startDate) : batch.startDate
      const endDate = updateBatchDto.endDate ? new Date(updateBatchDto.endDate) : batch.endDate

      if (endDate < startDate) {
        throw new BadRequestException('End date must be equal to or after start date')
      }
    }

    // If course is being changed, validate it exists
    if (updateBatchDto.courseId && updateBatchDto.courseId !== batch.courseId) {
      const course = await this.courseRepository.findOne({
        where: { id: updateBatchDto.courseId }
      })

      if (!course) {
        throw new NotFoundException(`Course with ID "${updateBatchDto.courseId}" not found`)
      }
    }

    // Check for duplicate name if name is being updated
    if (updateBatchDto.name && updateBatchDto.name !== batch.name) {
      const existingBatch = await this.batchRepository.findOne({
        where: { 
          name: updateBatchDto.name, 
          courseId: updateBatchDto.courseId || batch.courseId,
          id: id // Exclude current batch
        }
      })

      if (existingBatch && existingBatch.id !== id) {
        throw new ConflictException(`A batch with name "${updateBatchDto.name}" already exists for this course`)
      }
    }

    // Update the batch
    const updateData = { ...updateBatchDto }
    if (updateData.startDate) updateData.startDate = new Date(updateData.startDate) as any
    if (updateData.endDate) updateData.endDate = new Date(updateData.endDate) as any

    await this.batchRepository.update(id, updateData)

    // Return updated batch
    return this.findBatchById(id) as Promise<BatchResponseDto>
  }

  async deleteBatch(id: string): Promise<void> {
    const batch = await this.batchRepository.findOne({ where: { id } })

    if (!batch) {
      throw new NotFoundException(`Batch with ID "${id}" not found`)
    }

    // Check if there are active enrollments
    const activeEnrollments = await this.enrollmentRepository.count({
      where: { 
        batchId: id,
        status: EnrollmentStatus.ACTIVE
      }
    })

    if (activeEnrollments > 0) {
      throw new ConflictException(`Cannot delete batch with ${activeEnrollments} active enrollments. Remove learners first.`)
    }

    // Remove batch reference from any remaining enrollments
    await this.enrollmentRepository.update(
      { batchId: id },
      { batchId: null }
    )

    // Delete the batch
    await this.batchRepository.delete(id)
  }

  async getBatchEnrollments(batchId: string): Promise<BatchEnrollmentDto[]> {
    const batch = await this.batchRepository.findOne({ 
      where: { id: batchId },
      relations: ['course', 'course.curricula', 'course.curricula.sections', 'course.curricula.sections.materials']
    })

    if (!batch) {
      throw new NotFoundException(`Batch with ID "${batchId}" not found`)
    }

    const enrollments = await this.enrollmentRepository.find({
      where: { batchId },
      relations: ['user'],
      select: {
        id: true,
        userId: true,
        status: true,
        progress: true,
        createdAt: true,
        updatedAt: true,
        user: {
          id: true,
          name: true,
          email: true,
          role: true
        }
      },
      order: { createdAt: 'DESC' }
    })

    // Calculate total materials in the course
    let totalMaterials = 0;
    
    if (batch.course?.curricula) {
      for (const curriculum of batch.course.curricula) {
        if (curriculum.sections) {
          for (const section of curriculum.sections) {
            if (section.materials) {
              totalMaterials += section.materials.length;
            }
          }
        }
      }
    }

    // Use simple calculation: (total materials * progress percentage) / 100
    return enrollments.map(enrollment => {
      const progressPct = parseFloat(enrollment.progress.toString()) || 0;
      const completedMaterials = Math.round((totalMaterials * progressPct) / 100);

      return {
        id: enrollment.id,
        userId: enrollment.userId,
        user: {
          id: enrollment.user.id,
          name: enrollment.user.name,
          email: enrollment.user.email,
          role: enrollment.user.role
        },
        status: enrollment.status,
        progressPct: enrollment.progress,
        createdAt: enrollment.createdAt.toISOString(),
        updatedAt: enrollment.updatedAt.toISOString(),
        totalMaterials,
        completedMaterials
      };
    })
  }

  async addLearnersToBatch(batchId: string, addLearnersDto: AddLearnersToBatchDto): Promise<BatchEnrollmentDto[]> {
    const { userIds } = addLearnersDto

    // Validate batch exists
    const batch = await this.batchRepository.findOne({
      where: { id: batchId },
      relations: ['course']
    })

    if (!batch) {
      throw new NotFoundException(`Batch with ID "${batchId}" not found`)
    }

    // Check capacity validation if batch has maxEnrollments set
    if (batch.maxEnrollments) {
      const currentEnrollmentCount = await this.enrollmentRepository.count({
        where: { 
          batchId,
          status: EnrollmentStatus.ACTIVE 
        }
      })
      
      const newEnrollmentCount = userIds.length
      const totalAfterEnrollment = currentEnrollmentCount + newEnrollmentCount
      
      if (totalAfterEnrollment > batch.maxEnrollments) {
        throw new BadRequestException(
          `Enrollment would exceed batch capacity. Current: ${currentEnrollmentCount}, ` +
          `Trying to add: ${newEnrollmentCount}, Max allowed: ${batch.maxEnrollments}`
        )
      }
    }

    // Validate all users exist and are learners
    const users = await this.userRepository.find({
      where: { id: In(userIds) },
      select: ['id', 'name', 'email', 'role']
    })

    if (users.length !== userIds.length) {
      const foundIds = users.map(u => u.id)
      const missingIds = userIds.filter(id => !foundIds.includes(id))
      throw new NotFoundException(`Users not found: ${missingIds.join(', ')}`)
    }

    const results: BatchEnrollmentDto[] = []
    const errors: string[] = []

    for (const userId of userIds) {
      try {
        // Check if user is already enrolled in this course
        let enrollment = await this.enrollmentRepository.findOne({
          where: { userId, courseId: batch.courseId }
        })

        if (!enrollment) {
          // Create new enrollment
          enrollment = this.enrollmentRepository.create({
            userId,
            courseId: batch.courseId,
            batchId,
            status: EnrollmentStatus.ACTIVE,
            progress: 0
          })
          console.log(`[Enrollment Creation] Creating new enrollment for user ${userId} in batch ${batchId}`)
        } else {
          // Update existing enrollment to assign to batch
          if (enrollment.batchId && enrollment.batchId !== batchId) {
            errors.push(`User ${userId} is already assigned to another batch`)
            continue
          }
          
          console.log(`[Enrollment Update] Reactivating existing enrollment ${enrollment.id} for user ${userId}`, {
            previousStatus: enrollment.status,
            previousBatchId: enrollment.batchId,
            newBatchId: batchId
          })
          
          enrollment.batchId = batchId
          enrollment.status = EnrollmentStatus.ACTIVE
        }

        // Validate: ACTIVE enrollments must have a batchId
        if (enrollment.status === EnrollmentStatus.ACTIVE && !enrollment.batchId) {
          throw new Error(`Cannot create ACTIVE enrollment without batchId for user ${userId}`)
        }

        const savedEnrollment = await this.enrollmentRepository.save(enrollment)
        
        const user = users.find(u => u.id === userId)!
        results.push({
          id: savedEnrollment.id,
          userId,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role
          },
          status: savedEnrollment.status,
          progressPct: savedEnrollment.progress,
          createdAt: savedEnrollment.createdAt.toISOString()
        })
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error'
        errors.push(`User ${userId}: ${errorMessage}`)
      }
    }

    if (errors.length > 0 && results.length === 0) {
      throw new BadRequestException(`All assignments failed: ${errors.join(', ')}`)
    }

    return results
  }

  async removeLearnerFromBatch(batchId: string, enrollmentId: string): Promise<void> {
    // Validate batch exists
    const batch = await this.batchRepository.findOne({ where: { id: batchId } })
    if (!batch) {
      throw new NotFoundException(`Batch with ID "${batchId}" not found`)
    }

    // Find and validate enrollment
    const enrollment = await this.enrollmentRepository.findOne({
      where: { id: enrollmentId, batchId },
      relations: ['user', 'course']
    })

    if (!enrollment) {
      throw new NotFoundException(`Enrollment with ID "${enrollmentId}" not found in this batch`)
    }

    console.log(`[Enrollment Removal] Removing learner from batch:`, {
      enrollmentId,
      userId: enrollment.userId,
      userName: enrollment.user?.name,
      courseId: enrollment.courseId,
      courseTitle: enrollment.course?.title,
      batchId,
      previousStatus: enrollment.status
    })

    // Cancel enrollment and remove batch assignment
    // This ensures the learner can no longer access the course or see it in "My Courses" or Dashboard
    await this.enrollmentRepository.update(enrollmentId, { 
      batchId: null,
      status: EnrollmentStatus.CANCELLED
    })

    console.log(`[Enrollment Removal] Successfully cancelled enrollment ${enrollmentId} - Status set to CANCELLED, batchId set to NULL`)
  }

  async getBatchStats(): Promise<BatchStatsDto> {
    const now = new Date()
    
    const [
      totalBatches,
      activeBatches,
      upcomingBatches,
      completedBatches,
      totalStudents
    ] = await Promise.all([
      this.batchRepository.count(),
      this.batchRepository
        .createQueryBuilder('batch')
        .where('batch.startDate <= :now AND batch.endDate >= :now', { now })
        .getCount(),
      this.batchRepository
        .createQueryBuilder('batch')
        .where('batch.startDate > :now', { now })
        .getCount(),
      this.batchRepository
        .createQueryBuilder('batch')
        .where('batch.endDate < :now', { now })
        .getCount(),
      // Total unique students enrolled in batches
      this.enrollmentRepository
        .createQueryBuilder('enrollment')
        .where('enrollment.batchId IS NOT NULL')
        .andWhere('enrollment.status = :status', { status: EnrollmentStatus.ACTIVE })
        .getCount()
    ])

    return {
      totalBatches,
      activeBatches,
      upcomingBatches,
      completedBatches,
      totalStudents
    }
  }

  private formatBatchResponse(batch: Batch, course?: Course, enrollmentCount = 0): BatchResponseDto {
    const now = new Date()
    let status: BatchStatus

    if (new Date(batch.startDate) > now) {
      status = BatchStatus.UPCOMING
    } else if (new Date(batch.endDate) < now) {
      status = BatchStatus.COMPLETED
    } else {
      status = BatchStatus.ACTIVE
    }

    return {
      id: batch.id,
      name: batch.name,
      description: batch.description,
      startDate: new Date(batch.startDate).toISOString().split('T')[0],
      endDate: new Date(batch.endDate).toISOString().split('T')[0],
      courseId: batch.courseId,
      maxEnrollments: batch.maxEnrollments,
      course: course ? {
        id: course.id,
        slug: course.code,
        title: course.title,
        isPublished: course.isPublished
      } : undefined,
      instructor: batch.instructor ? {
        id: batch.instructor.id,
        name: batch.instructor.name,
        email: batch.instructor.email,
        role: batch.instructor.role
      } : undefined,
      enrollmentCount,
      status,
      curriculumIds: batch.curriculumIds || [],
      createdAt: new Date(batch.createdAt).toISOString(),
      updatedAt: new Date(batch.updatedAt).toISOString()
    }
  }
}