import { Injectable, NotFoundException, ConflictException, BadRequestException, Logger } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, Between, Like, IsNull, Not, FindOptionsWhere } from 'typeorm'
import { Certificate, User, Course, Enrollment, EnrollmentStatus, Progress } from '@orion/db'
import { CertificateTemplateService } from './certificate-template.service'
import { CertificateStorageService } from './certificate-storage.service'
import { EmailService } from '../mail/mail.service'
import { Response } from 'express'
import {
  GenerateCertificateDto,
  RegenerateCertificateDto,
  CertificateDetailResponseDto,
  MyCertificatesResponseDto,
  CertificateListResponseDto,
  VerifyCertificateResponseDto,
  CertificateStatisticsResponseDto,
  GenerateCertificateResponseDto,
  CertificateData
} from '@orion/types'

@Injectable()
export class CertificatesService {
  private readonly logger = new Logger(CertificatesService.name)

  constructor(
    @InjectRepository(Certificate)
    private readonly certificateRepository: Repository<Certificate>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>,
    @InjectRepository(Progress)
    private readonly progressRepository: Repository<Progress>,
    private readonly certificateTemplateService: CertificateTemplateService,
    private readonly certificateStorageService: CertificateStorageService,
    private readonly emailService: EmailService
  ) {}

  /**
   * Generate a new certificate for a user completing a course
   */
  async generateCertificate(generateDto: GenerateCertificateDto): Promise<GenerateCertificateResponseDto> {
    const { userId, courseId, issuedBy, sendEmail = true, regenerateIfExists = false } = generateDto

    // Validate user exists and is active
    const user = await this.userRepository.findOne({ 
      where: { id: userId, isActive: true } 
    })
    if (!user) {
      throw new NotFoundException('User not found or inactive')
    }

    // Validate course exists and is published
    const course = await this.courseRepository.findOne({ 
      where: { id: courseId, isPublished: true } 
    })
    if (!course) {
      throw new NotFoundException('Course not found or not published')
    }

    // Check if user has completed the course
    const hasCompletedCourse = await this.validateCourseCompletion(userId, courseId)
    if (!hasCompletedCourse) {
      throw new BadRequestException('User has not completed this course')
    }

    // Check for existing certificate
    const existingCertificate = await this.certificateRepository.findOne({
      where: { userId, courseId }
    })

    if (existingCertificate && !regenerateIfExists) {
      throw new ConflictException('Certificate already exists for this user and course')
    }

    let certificate: Certificate

    if (existingCertificate && regenerateIfExists) {
      // Update existing certificate
      certificate = existingCertificate
      certificate.issuedAt = new Date()
      certificate.issuedBy = issuedBy
      certificate.emailSentAt = undefined // Reset email status
    } else {
      // Generate new certificate
      const serialNo = await this.generateSerialNumber()
      
      certificate = this.certificateRepository.create({
        userId,
        courseId,
        serialNo,
        issuedAt: new Date(),
        issuedBy
      })
    }

    // Save certificate to database
    certificate = await this.certificateRepository.save(certificate)

    // Generate and upload PDF
    const pdfUrl = await this.generateAndUploadCertificatePDF(certificate, user, course)
    certificate.pdfUrl = pdfUrl
    certificate = await this.certificateRepository.save(certificate)

    // Send email if requested
    let emailSent = false
    if (sendEmail) {
      emailSent = await this.sendCertificateEmail(certificate, user, course)
      if (emailSent) {
        certificate.emailSentAt = new Date()
        await this.certificateRepository.save(certificate)
      }
    }

    this.logger.log(`Certificate generated successfully: ${certificate.serialNo} for user ${user.email}`)

    return {
      success: true,
      certificateId: certificate.id,
      serialNo: certificate.serialNo,
      pdfUrl: certificate.pdfUrl,
      emailSent,
      message: `Certificate ${certificate.serialNo} generated successfully${emailSent ? ' and sent via email' : ''}`
    }
  }

  /**
   * Validate if user has completed the course (100% progress on all lessons)
   */
  private async validateCourseCompletion(userId: string, courseId: string): Promise<boolean> {
    // Check enrollment status
    const enrollment = await this.enrollmentRepository.findOne({
      where: { userId, courseId, status: EnrollmentStatus.ACTIVE }
    })
    
    if (!enrollment) {
      return false
    }

    // For now, we'll check if enrollment progress is 100%
    // This can be enhanced to check individual lesson completions
    return enrollment.progress === 100
  }

  /**
   * Generate unique serial number in ORN-YYYY-XXXX format
   */
  private async generateSerialNumber(): Promise<string> {
    const currentYear = new Date().getFullYear()
    const yearPrefix = `ORN-${currentYear}-`
    
    // Find the highest serial number for current year
    const lastCertificate = await this.certificateRepository
      .createQueryBuilder('certificate')
      .where('certificate.serialNo LIKE :prefix', { prefix: `${yearPrefix}%` })
      .orderBy('certificate.serialNo', 'DESC')
      .getOne()

    let nextSequence = 1
    if (lastCertificate) {
      const lastSequence = parseInt(lastCertificate.serialNo.split('-')[2])
      nextSequence = lastSequence + 1
    }

    const sequenceStr = nextSequence.toString().padStart(4, '0')
    return `${yearPrefix}${sequenceStr}`
  }

  /**
   * Generate PDF and upload to storage
   */
  private async generateAndUploadCertificatePDF(
    certificate: Certificate, 
    user: User, 
    course: Course
  ): Promise<string> {
    try {
      this.logger.log(`Generating PDF for certificate ${certificate.serialNo}`)
      
      // Prepare certificate data for template
      const certificateData: CertificateData = {
        recipientName: user.name,
        courseTitle: course.title,
        completionDate: new Date().toISOString(), // Should be actual completion date
        serialNumber: certificate.serialNo,
        issuedDate: certificate.issuedAt.toISOString(),
        organizationName: 'Tayana Academy'
      }

      // Generate PDF buffer using template service
      const pdfBuffer = await this.certificateTemplateService.generateCertificatePDF(certificateData)

      // Upload PDF to storage
      const pdfUrl = await this.certificateStorageService.uploadCertificatePDF(
        pdfBuffer, 
        certificate.serialNo
      )

      this.logger.log(`Successfully generated and uploaded PDF for certificate ${certificate.serialNo}`)
      return pdfUrl

    } catch (error) {
      this.logger.error(`Failed to generate PDF for certificate ${certificate.serialNo}:`, error)
      throw new Error(`Failed to generate certificate PDF: ${(error as Error).message}`)
    }
  }

  /**
   * Send certificate email with PDF attachment
   */
  private async sendCertificateEmail(
    certificate: Certificate, 
    user: User, 
    course: Course
  ): Promise<boolean> {
    try {
      this.logger.log(`Sending certificate email to ${user.email}`)
      
      // Send certificate completion email with details
      await this.emailService.sendCertificateEmail(
        user.email,
        user.name,
        course.title,
        certificate.serialNo,
        certificate.pdfUrl
      )

      this.logger.log(`Certificate email sent successfully to ${user.email}`)
      return true
      
    } catch (error) {
      this.logger.error(`Failed to send certificate email to ${user.email}:`, error)
      return false
    }
  }

  /**
   * Get user's certificates
   */
  async getMyCertificates(userId: string): Promise<MyCertificatesResponseDto> {
    const certificates = await this.certificateRepository.find({
      where: { userId },
      relations: ['course'],
      order: { issuedAt: 'DESC' }
    })

    const certificateData = certificates.map(cert => ({
      id: cert.id,
      serialNo: cert.serialNo,
      courseId: cert.courseId,
      courseTitle: cert.course.title,
      courseSlug: cert.course.code,
      issuedAt: cert.issuedAt,
      pdfUrl: cert.pdfUrl,
      canDownload: !!cert.pdfUrl
    }))

    return {
      certificates: certificateData,
      totalCertificates: certificates.length
    }
  }

  /**
   * Verify certificate authenticity
   */
  async verifyCertificate(
    serialNumber: string, 
    includeDetails: boolean = false
  ): Promise<VerifyCertificateResponseDto> {
    const certificate = await this.certificateRepository.findOne({
      where: { serialNo: serialNumber },
      relations: ['user', 'course']
    })

    if (!certificate) {
      return {
        isValid: false,
        error: 'Certificate not found'
      }
    }

    const response: VerifyCertificateResponseDto = {
      isValid: true,
      certificate: {
        serialNo: certificate.serialNo,
        recipientName: certificate.user.name,
        courseTitle: certificate.course.title,
        issuedAt: certificate.issuedAt,
        organizationName: 'Tayana Academy'
      }
    }

    return response
  }

  /**
   * Get certificate details
   */
  async getCertificateDetails(
    id: string, 
    userId?: string
  ): Promise<CertificateDetailResponseDto> {
    const whereCondition: FindOptionsWhere<Certificate> = { id }
    
    // If userId is provided, ensure user can only access their own certificates
    if (userId) {
      whereCondition.userId = userId
    }

    const certificate = await this.certificateRepository.findOne({
      where: whereCondition,
      relations: ['user', 'course', 'issuedByUser']
    })

    if (!certificate) {
      throw new NotFoundException('Certificate not found or access denied')
    }

    return this.mapToDetailResponseDto(certificate)
  }

  /**
   * Download certificate PDF
   */
  async downloadCertificate(
    id: string, 
    userId: string, 
    res: Response
  ): Promise<void> {
    const certificate = await this.certificateRepository.findOne({
      where: { id, userId }
    })

    if (!certificate) {
      throw new NotFoundException('Certificate not found')
    }

    if (!certificate.pdfUrl) {
      throw new NotFoundException('Certificate PDF not available')
    }

    // TODO: Implement PDF download from storage
    // This will redirect or stream the PDF file
    res.redirect(certificate.pdfUrl)
  }

  /**
   * Get all certificates with filtering (admin)
   */
  async getAllCertificates(query: any): Promise<CertificateListResponseDto> {
    // TODO: Implement comprehensive filtering and pagination
    const certificates = await this.certificateRepository.find({
      relations: ['user', 'course', 'issuedByUser'],
      order: { issuedAt: 'DESC' },
      take: query.limit || 20,
      skip: query.offset || 0
    })

    const data = certificates.map(cert => ({
      id: cert.id,
      serialNo: cert.serialNo,
      userId: cert.userId,
      courseId: cert.courseId,
      pdfUrl: cert.pdfUrl,
      issuedBy: cert.issuedBy,
      issuedAt: cert.issuedAt,
      emailSentAt: cert.emailSentAt,
      userName: cert.user.name,
      userEmail: cert.user.email,
      courseTitle: cert.course.title,
      courseSlug: cert.course.code,
      issuedByName: cert.issuedByUser?.name
    }))

    return {
      data,
      pagination: {
        page: Math.floor((query.offset || 0) / (query.limit || 20)) + 1,
        limit: query.limit || 20,
        total: certificates.length,
        totalPages: Math.ceil(certificates.length / (query.limit || 20)),
        hasNextPage: (query.offset || 0) + (query.limit || 20) < certificates.length,
        hasPrevPage: (query.offset || 0) > 0
      }
    }
  }

  /**
   * Regenerate certificate
   */
  async regenerateCertificate(
    id: string,
    regenerateDto: RegenerateCertificateDto,
    issuedBy?: string
  ): Promise<GenerateCertificateResponseDto> {
    const certificate = await this.certificateRepository.findOne({
      where: { id },
      relations: ['user', 'course']
    })

    if (!certificate) {
      throw new NotFoundException('Certificate not found')
    }

    // Regenerate the certificate
    const regenerateRequest: GenerateCertificateDto = {
      userId: certificate.userId,
      courseId: certificate.courseId,
      issuedBy,
      sendEmail: regenerateDto.resendEmail,
      regenerateIfExists: true
    }

    return this.generateCertificate(regenerateRequest)
  }

  /**
   * Resend certificate email
   */
  async resendCertificateEmail(id: string): Promise<{ success: boolean; message: string }> {
    const certificate = await this.certificateRepository.findOne({
      where: { id },
      relations: ['user', 'course']
    })

    if (!certificate) {
      throw new NotFoundException('Certificate not found')
    }

    const emailSent = await this.sendCertificateEmail(certificate, certificate.user, certificate.course)
    
    if (emailSent) {
      certificate.emailSentAt = new Date()
      await this.certificateRepository.save(certificate)
    }

    return {
      success: emailSent,
      message: emailSent ? 'Email sent successfully' : 'Failed to send email'
    }
  }

  /**
   * Get certificate statistics
   */
  async getCertificateStatistics(): Promise<CertificateStatisticsResponseDto> {
    // TODO: Implement comprehensive statistics
    const totalCertificates = await this.certificateRepository.count()
    
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const startOfYear = new Date(now.getFullYear(), 0, 1)

    const certificatesThisMonth = await this.certificateRepository.count({
      where: { issuedAt: Between(startOfMonth, now) }
    })

    const certificatesThisYear = await this.certificateRepository.count({
      where: { issuedAt: Between(startOfYear, now) }
    })

    const emailsSent = await this.certificateRepository.count({
      where: { emailSentAt: Not(IsNull()) }
    })

    const emailDeliveryRate = totalCertificates > 0 ? (emailsSent / totalCertificates) * 100 : 0

    return {
      totalCertificates,
      certificatesThisMonth,
      certificatesThisYear,
      topCourses: [], // TODO: Implement top courses calculation
      emailDeliveryRate,
      recentActivity: [] // TODO: Implement recent activity calculation
    }
  }

  /**
   * Map certificate entity to detail response DTO
   */
  private mapToDetailResponseDto(certificate: Certificate): CertificateDetailResponseDto {
    return {
      id: certificate.id,
      serialNo: certificate.serialNo,
      userId: certificate.userId,
      courseId: certificate.courseId,
      pdfUrl: certificate.pdfUrl,
      issuedBy: certificate.issuedBy,
      issuedAt: certificate.issuedAt,
      emailSentAt: certificate.emailSentAt,
      createdAt: certificate.createdAt,
      updatedAt: certificate.updatedAt,
      user: certificate.user ? {
        id: certificate.user.id,
        name: certificate.user.name,
        email: certificate.user.email
      } : undefined,
      course: certificate.course ? {
        id: certificate.course.id,
        title: certificate.course.title,
        slug: certificate.course.code
      } : undefined,
      issuedByUser: certificate.issuedByUser ? {
        id: certificate.issuedByUser.id,
        name: certificate.issuedByUser.name,
        email: certificate.issuedByUser.email
      } : undefined
    }
  }
}