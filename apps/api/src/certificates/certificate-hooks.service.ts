import { Injectable, Logger } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Certificate, Enrollment, EnrollmentStatus } from '@orion/db'
import { CertificatesService } from './certificates.service'

@Injectable()
export class CertificateHooksService {
  private readonly logger = new Logger(CertificateHooksService.name)

  constructor(
    @InjectRepository(Certificate)
    private readonly certificateRepository: Repository<Certificate>,
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>,
    private readonly certificatesService: CertificatesService
  ) {}

  /**
   * Hook to trigger certificate generation on course completion
   * This should be called when a student's progress reaches 100%
   */
  async onCourseCompleted(userId: string, courseId: string): Promise<void> {
    try {
      this.logger.log(`Checking for certificate generation: User ${userId}, Course ${courseId}`)

      // Check if certificate already exists
      const existingCertificate = await this.certificateRepository.findOne({
        where: { userId, courseId }
      })

      if (existingCertificate) {
        this.logger.log(`Certificate already exists for User ${userId}, Course ${courseId}`)
        return
      }

      // Verify enrollment is completed
      const enrollment = await this.enrollmentRepository.findOne({
        where: { 
          userId, 
          courseId, 
          status: EnrollmentStatus.COMPLETED,
          progress: 100 
        }
      })

      if (!enrollment) {
        this.logger.warn(`Course not completed or enrollment not found for User ${userId}, Course ${courseId}`)
        return
      }

      // Generate certificate automatically
      this.logger.log(`Auto-generating certificate for User ${userId}, Course ${courseId}`)
      
      const certificateResult = await this.certificatesService.generateCertificate({
        userId,
        courseId,
        sendEmail: true,
        regenerateIfExists: false
      })

      this.logger.log(
        `Certificate auto-generated successfully: ${certificateResult.serialNo} for User ${userId}`
      )

    } catch (error) {
      this.logger.error(
        `Failed to auto-generate certificate for User ${userId}, Course ${courseId}:`, 
        error
      )
      // Don't throw error to prevent breaking the completion flow
    }
  }

  /**
   * Hook to trigger certificate generation on quiz completion with passing score
   * This should be called when a student completes a final course quiz with passing score
   */
  async onQuizCompletedWithPassingScore(
    userId: string, 
    courseId: string, 
    quizScore: number,
    passingScore: number
  ): Promise<void> {
    try {
      if (quizScore < passingScore) {
        this.logger.log(`Quiz score ${quizScore} below passing score ${passingScore} - no certificate generated`)
        return
      }

      this.logger.log(`Quiz passed (${quizScore}/${passingScore}) - checking for certificate generation`)
      
      // Check if this is a course-ending quiz that should trigger certificate generation
      // This logic can be enhanced based on course/quiz configuration
      await this.onCourseCompleted(userId, courseId)

    } catch (error) {
      this.logger.error(
        `Failed to process quiz completion for certificate generation: User ${userId}, Course ${courseId}:`, 
        error
      )
    }
  }

  /**
   * Check if certificate should be generated for a batch of enrollments
   * Useful for bulk operations or migration scenarios
   */
  async processPendingCertificates(): Promise<void> {
    try {
      this.logger.log('Processing pending certificate generations...')

      // Find completed enrollments without certificates
      const completedEnrollments = await this.enrollmentRepository
        .createQueryBuilder('enrollment')
        .leftJoin('enrollment.user', 'user')
        .leftJoin('enrollment.course', 'course')
        .leftJoin(Certificate, 'certificate', 'certificate.userId = enrollment.userId AND certificate.courseId = enrollment.courseId')
        .where('enrollment.status = :status', { status: EnrollmentStatus.COMPLETED })
        .andWhere('enrollment.progress = :progress', { progress: 100 })
        .andWhere('certificate.id IS NULL') // No certificate exists
        .andWhere('user.isActive = :isActive', { isActive: true })
        .andWhere('course.isPublished = :isPublished', { isPublished: true })
        .select(['enrollment.userId', 'enrollment.courseId'])
        .limit(10) // Process in batches to avoid overwhelming the system
        .getRawMany()

      this.logger.log(`Found ${completedEnrollments.length} enrollments pending certificate generation`)

      for (const enrollment of completedEnrollments) {
        await this.onCourseCompleted(enrollment.userId, enrollment.courseId)
        
        // Add small delay to prevent overwhelming the system
        await new Promise(resolve => setTimeout(resolve, 1000))
      }

      this.logger.log('Completed processing pending certificates')

    } catch (error) {
      this.logger.error('Failed to process pending certificates:', error)
    }
  }
}