import { Injectable, Logger } from '@nestjs/common'
import { ObjectStorageService } from '../upload/object-storage.service'

@Injectable()
export class CertificateStorageService {
  private readonly logger = new Logger(CertificateStorageService.name)

  constructor(private readonly objectStorageService: ObjectStorageService) {}

  /**
   * Upload certificate PDF to object storage
   */
  async uploadCertificatePDF(pdfBuffer: Buffer, serialNumber: string): Promise<string> {
    try {
      this.logger.log(`Uploading certificate PDF for ${serialNumber}`)
      
      const fileName = `${serialNumber}.pdf`
      const filePath = `certificates/${fileName}`
      
      // Upload to object storage
      const uploadUrl = await this.objectStorageService.uploadFile(
        pdfBuffer,
        filePath,
        {
          contentType: 'application/pdf',
          metadata: {
            serialNumber,
            type: 'certificate',
            createdAt: new Date().toISOString()
          }
        }
      )

      this.logger.log(`Successfully uploaded certificate PDF to: ${uploadUrl}`)
      return uploadUrl

    } catch (error) {
      this.logger.error(`Failed to upload certificate PDF for ${serialNumber}:`, error)
      throw new Error(`Failed to upload certificate PDF: ${(error as Error).message}`)
    }
  }

  /**
   * Generate presigned URL for certificate download
   */
  async generateDownloadUrl(pdfPath: string, expiresIn: number = 3600): Promise<string> {
    try {
      const downloadUrl = await this.objectStorageService.getSignedUrl(pdfPath, 'GET', expiresIn)
      return downloadUrl
    } catch (error) {
      this.logger.error(`Failed to generate download URL for ${pdfPath}:`, error)
      throw new Error(`Failed to generate download URL: ${(error as Error).message}`)
    }
  }

  /**
   * Delete certificate PDF from storage
   */
  async deleteCertificatePDF(pdfPath: string): Promise<void> {
    try {
      await this.objectStorageService.deleteFile(pdfPath)
      this.logger.log(`Successfully deleted certificate PDF: ${pdfPath}`)
    } catch (error) {
      this.logger.error(`Failed to delete certificate PDF ${pdfPath}:`, error)
      throw new Error(`Failed to delete certificate PDF: ${(error as Error).message}`)
    }
  }
}