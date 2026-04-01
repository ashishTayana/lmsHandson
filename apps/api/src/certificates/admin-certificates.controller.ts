import { Controller, Get, Post, Put, Param, Body, Query, UseGuards, Req } from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { UserRole } from '@orion/db'
import { CertificatesService } from './certificates.service'
import type { 
  GenerateCertificateDto,
  RegenerateCertificateDto,
  ResendEmailDto,
  CertificateListResponseDto,
  CertificateStatisticsResponseDto,
  GenerateCertificateResponseDto,
  CertificateDetailResponseDto
} from '@orion/types'
import type { PaginationQuery } from '@orion/types'
import type { Request } from 'express'

@Controller('admin/certificates')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
export class AdminCertificatesController {
  constructor(private readonly certificatesService: CertificatesService) {}

  /**
   * Generate certificate for a user completing a course
   */
  @Post('generate/:userId/:courseId')
  async generateCertificate(
    @Param('userId') userId: string,
    @Param('courseId') courseId: string,
    @Body() generateDto: GenerateCertificateDto,
    @Req() req: Request
  ): Promise<GenerateCertificateResponseDto> {
    const issuedBy = (req.user as any)?.userId
    generateDto.userId = userId
    generateDto.courseId = courseId
    generateDto.issuedBy = issuedBy
    
    return this.certificatesService.generateCertificate(generateDto)
  }

  /**
   * Get all certificates with filtering and pagination
   */
  @Get()
  async getAllCertificates(
    @Query() query: PaginationQuery & {
      search?: string
      userId?: string
      courseId?: string
      hasEmailSent?: boolean
      hasPdf?: boolean
      dateFrom?: string
      dateTo?: string
    }
  ): Promise<CertificateListResponseDto> {
    return this.certificatesService.getAllCertificates(query)
  }

  /**
   * Get certificate details (admin view)
   */
  @Get(':id')
  async getCertificateDetails(@Param('id') id: string): Promise<CertificateDetailResponseDto> {
    return this.certificatesService.getCertificateDetails(id)
  }

  /**
   * Regenerate certificate PDF
   */
  @Put(':id/regenerate')
  async regenerateCertificate(
    @Param('id') id: string,
    @Body() regenerateDto: RegenerateCertificateDto,
    @Req() req: Request
  ): Promise<GenerateCertificateResponseDto> {
    const issuedBy = (req.user as any)?.userId
    return this.certificatesService.regenerateCertificate(id, regenerateDto, issuedBy)
  }

  /**
   * Resend certificate email
   */
  @Post(':id/resend-email')
  async resendCertificateEmail(
    @Param('id') id: string,
    @Body() resendDto: ResendEmailDto
  ): Promise<{ success: boolean; message: string }> {
    return this.certificatesService.resendCertificateEmail(id)
  }

  /**
   * Get certificate statistics and analytics
   */
  @Get('statistics/overview')
  async getCertificateStatistics(): Promise<CertificateStatisticsResponseDto> {
    return this.certificatesService.getCertificateStatistics()
  }
}