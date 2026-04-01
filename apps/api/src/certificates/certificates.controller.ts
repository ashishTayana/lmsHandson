import { Controller, Get, Post, Param, Query, UseGuards, Req, Res, NotFoundException } from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import { CertificatesService } from './certificates.service'
import type { 
  MyCertificatesResponseDto, 
  VerifyCertificateResponseDto,
  CertificateDetailResponseDto 
} from '@orion/types'
import type { Request, Response } from 'express'

@Controller('certificates')
export class CertificatesController {
  constructor(private readonly certificatesService: CertificatesService) {}

  /**
   * Get current user's certificates
   */
  @Get('my')
  @UseGuards(AuthGuard('jwt'))
  async getMyCertificates(@Req() req: Request): Promise<MyCertificatesResponseDto> {
    const userId = (req.user as any)?.userId
    if (!userId) {
      throw new NotFoundException('User not found')
    }
    
    return this.certificatesService.getMyCertificates(userId)
  }

  /**
   * Verify certificate by serial number (protected route)
   */
  @Get('verify/:serialNumber')
  @UseGuards(AuthGuard('jwt'))
  async verifyCertificate(
    @Param('serialNumber') serialNumber: string
  ): Promise<VerifyCertificateResponseDto> {
    return this.certificatesService.verifyCertificate(serialNumber, true)
  }

  /**
   * Get certificate details (protected)
   */
  @Get(':id')
  @UseGuards(AuthGuard('jwt'))
  async getCertificateDetails(
    @Param('id') id: string,
    @Req() req: Request
  ): Promise<CertificateDetailResponseDto> {
    const userId = (req.user as any)?.userId
    return this.certificatesService.getCertificateDetails(id, userId)
  }

  /**
   * Download certificate PDF (protected)
   */
  @Get(':id/download')
  @UseGuards(AuthGuard('jwt'))
  async downloadCertificate(
    @Param('id') id: string,
    @Req() req: Request,
    @Res() res: Response
  ): Promise<void> {
    const userId = (req.user as any)?.userId
    await this.certificatesService.downloadCertificate(id, userId, res)
  }

  /**
   * Public certificate verification endpoint
   */
  @Get('public/verify/:serialNumber')
  async verifyPublicCertificate(
    @Param('serialNumber') serialNumber: string
  ): Promise<VerifyCertificateResponseDto> {
    return this.certificatesService.verifyCertificate(serialNumber, false)
  }
}