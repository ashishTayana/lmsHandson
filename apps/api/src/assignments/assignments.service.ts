import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Enrollment, Course, User, EnrollmentStatus } from '@orion/db'
import { CreateEnrollmentDto, UpdateEnrollmentDto } from '@orion/types/dto'

@Injectable()
export class AssignmentsService {
  constructor(
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>,
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async assignUserToCourse(createEnrollmentDto: CreateEnrollmentDto): Promise<Enrollment> {
    const { courseId, userId } = createEnrollmentDto

    // Validate course exists
    const course = await this.courseRepository.findOne({
      where: { id: courseId }
    })
    if (!course) {
      throw new NotFoundException(`Course with ID "${courseId}" not found`)
    }

    // Validate user exists
    const user = await this.userRepository.findOne({
      where: { id: userId }
    })
    if (!user) {
      throw new NotFoundException(`User with ID "${userId}" not found`)
    }

    // Check if user is already enrolled in this course
    const existingEnrollment = await this.enrollmentRepository.findOne({
      where: { courseId, userId }
    })
    if (existingEnrollment) {
      throw new ConflictException('User is already enrolled in this course')
    }

    const enrollment = this.enrollmentRepository.create({
      ...createEnrollmentDto,
      status: EnrollmentStatus.ACTIVE,
    })
    
    return await this.enrollmentRepository.save(enrollment)
  }

  async findAllAssignments(courseId?: string, userId?: string): Promise<Enrollment[]> {
    const where: any = {}
    if (courseId) where.courseId = courseId
    if (userId) where.userId = userId

    return await this.enrollmentRepository.find({
      where,
      relations: ['course', 'user'],
      select: {
        course: {
          id: true,
          title: true,
          description: true,
          isPublished: true,


        },
        user: {
          id: true,
          name: true,
          email: true,
        }
      },
      order: { createdAt: 'DESC' }
    })
  }

  async findOneAssignment(id: string): Promise<Enrollment> {
    const enrollment = await this.enrollmentRepository.findOne({
      where: { id },
      relations: ['course', 'user'],
      select: {
        course: {
          id: true,
          title: true,
          description: true,
          isPublished: true,


        },
        user: {
          id: true,
          name: true,
          email: true,
        }
      }
    })
    
    if (!enrollment) {
      throw new NotFoundException(`Assignment with ID "${id}" not found`)
    }
    
    return enrollment
  }

  async updateAssignment(id: string, updateEnrollmentDto: UpdateEnrollmentDto): Promise<Enrollment> {
    const enrollment = await this.findOneAssignment(id)

    // Validate status transition
    if (updateEnrollmentDto.status && 
        enrollment.status === EnrollmentStatus.COMPLETED && 
        updateEnrollmentDto.status !== EnrollmentStatus.COMPLETED) {
      throw new BadRequestException('Cannot change status from completed')
    }

    await this.enrollmentRepository.update(id, updateEnrollmentDto)
    return this.findOneAssignment(id)
  }

  async removeAssignment(id: string): Promise<void> {
    const enrollment = await this.findOneAssignment(id)

    // Allow removal of any enrollment (simplified logic without batch constraints)
    const result = await this.enrollmentRepository.delete(id)
    if (result.affected === 0) {
      throw new NotFoundException(`Assignment with ID "${id}" not found`)
    }
  }

  async bulkAssignUsers(courseId: string, userIds: string[]): Promise<Enrollment[]> {
    const course = await this.courseRepository.findOne({
      where: { id: courseId }
    })
    
    if (!course) {
      throw new NotFoundException(`Course with ID "${courseId}" not found`)
    }

    const results: Enrollment[] = []
    const errors: string[] = []

    for (const userId of userIds) {
      try {
        const enrollment = await this.assignUserToCourse({
          courseId,
          userId,
          status: EnrollmentStatus.ACTIVE,
        })
        results.push(enrollment)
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

  async getEnrollmentStatistics(courseId: string) {
    const enrollments = await this.enrollmentRepository.find({
      where: { courseId },
      relations: ['user']
    })

    const statusCounts = {
      [EnrollmentStatus.ACTIVE]: 0,
      [EnrollmentStatus.CANCELLED]: 0,
      [EnrollmentStatus.COMPLETED]: 0,
    }

    enrollments.forEach(enrollment => {
      statusCounts[enrollment.status]++
    })

    return {
      courseId,
      totalEnrollments: enrollments.length,
      statusBreakdown: statusCounts,
      enrollments: enrollments.map(e => ({
        id: e.id,
        userId: e.userId,
        userName: e.user.name,
        userEmail: e.user.email,
        status: e.status,
        enrolledAt: e.createdAt,
      }))
    }
  }
}