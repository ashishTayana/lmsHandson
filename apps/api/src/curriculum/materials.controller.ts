import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  ParseUUIDPipe,
  Logger
} from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'
import { CurriculumService } from './curriculum.service'
import { UploadService } from '../upload/upload.service'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { UserRole } from '@orion/types'
import { CreateMaterialDto, UpdateMaterialDto } from '@orion/types'
import { Material } from '@orion/db'

@ApiTags('materials')
@Controller('materials')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
@ApiBearerAuth()
export class MaterialsController {
  private readonly logger = new Logger(MaterialsController.name)

  constructor(
    private readonly curriculumService: CurriculumService,
    private readonly uploadService: UploadService
  ) {}

  @Post(':sectionId/materials')
  @ApiOperation({ summary: 'Create material in section' })
  @ApiResponse({ status: 201, description: 'Material created successfully' })
  createMaterial(
    @Param('sectionId', new ParseUUIDPipe({ version: '4' })) sectionId: string,
    @Body() createMaterialDto: CreateMaterialDto
  ): Promise<Material> {
    return this.curriculumService.createMaterial(sectionId, createMaterialDto)
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get material by ID' })
  @ApiResponse({ status: 200, description: 'Return material by ID' })
  findMaterialById(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<Material> {
    return this.curriculumService.findMaterialById(id)
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update material by ID' })
  @ApiResponse({ status: 200, description: 'Material updated successfully' })
  updateMaterial(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() updateMaterialDto: UpdateMaterialDto
  ): Promise<Material> {
    return this.curriculumService.updateMaterial(id, updateMaterialDto)
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete material by ID' })
  @ApiResponse({ status: 200, description: 'Material deleted successfully' })
  async deleteMaterial(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    this.logger.log(`Starting deletion of material: ${id}`)
    
    const result = await this.curriculumService.deleteMaterial(id)
    
    // Initialize deletion status
    let fileDeleted = false
    let fileError: string | undefined
    
    // If material had a storage key, attempt cleanup
    if (result.storageKey && result.storageKey.trim() !== '') {
      this.logger.debug(`Attempting file cleanup for material ${id} with storage key: ${result.storageKey}`)
      
      const deleteResult = await this.uploadService.deleteFile(result.storageKey)
      
      if (deleteResult.success) {
        if (deleteResult.deleted) {
          this.logger.log(`Successfully cleaned up file: ${result.storageKey}`)
          fileDeleted = true
        } else {
          // File wasn't deleted (already gone, S3 not configured, etc.) - don't claim success
          this.logger.debug(`File cleanup completed but file was not deleted: ${deleteResult.error || 'File already deleted or S3 not configured'}`)
          fileError = deleteResult.error || 'File not found or storage not configured'
          // Keep fileDeleted = false
        }
      } else {
        this.logger.warn(`Failed to cleanup file ${result.storageKey}: ${deleteResult.error}`)
        fileError = deleteResult.error
        // Keep fileDeleted = false - don't throw error as material is already deleted from DB
      }
    } else {
      this.logger.debug(`Material ${id} had no storage key - no file cleanup needed`)
      // No storage key means no file to delete, which is valid
    }
    
    return { 
      message: 'Material deleted successfully',
      material: {
        id: result.material.id,
        title: result.material.title,
        type: result.material.type
      },
      fileDeleted,
      fileError
    }
  }

  @Patch(':id/complete-upload')
  @ApiOperation({ summary: 'Mark material upload as complete' })
  @ApiResponse({ status: 200, description: 'Material upload marked as complete' })
  markUploadComplete(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<Material> {
    return this.curriculumService.markMaterialUploadComplete(id)
  }

  @Post(':id/upload-url')
  @ApiOperation({ summary: 'Generate presigned URL for material upload' })
  @ApiResponse({ status: 201, description: 'Upload URL generated successfully' })
  async generateUploadUrl(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() uploadData: { fileName: string; contentType: string }
  ) {
    const { fileName, contentType } = uploadData

    if (!fileName || !contentType) {
      throw new Error('fileName and contentType are required')
    }

    // Generate presigned URL using the upload service
    const uploadUrl = await this.uploadService.generateMaterialUploadUrl(id, fileName, contentType)

    // Update material with upload metadata AND storage key
    await this.curriculumService.updateMaterial(id, {
      fileName,
      contentType,
      storageKey: uploadUrl.key,  // Save the storage key!
      isUploadComplete: false
    })

    return uploadUrl
  }

  @Get(':id/signed-url')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR, UserRole.LEARNER) // Allow learners to access material files
  @ApiOperation({ summary: 'Get signed URL for material access' })
  @ApiResponse({ status: 200, description: 'Signed URL generated successfully' })
  async getSignedUrl(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Query('expiresIn') expiresIn?: number
  ) {
    try {
      const material = await this.curriculumService.findMaterialById(id)

      // Handle case where material has no file uploaded yet
      // Allow access if EITHER:
      // 1. Material has storageKey AND isUploadComplete is true (private storage flow)
      // 2. Material has publicUrl (public storage or legacy materials)
      const hasValidFile = (material.storageKey && material.isUploadComplete) || material.publicUrl
      
      if (!hasValidFile) {
        return {
          error: 'NO_FILE_UPLOADED',
          message: 'Material does not have an associated file or upload is not complete',
          material: material
        }
      }

      // If publicUrl exists, use it directly (for materials uploaded to public bucket or legacy data)
      if (material.publicUrl) {
        this.logger.debug(`Using publicUrl for material ${id}: ${material.publicUrl}`)
        return {
          signedUrl: material.publicUrl,
          expiresAt: null, // Public URLs don't expire
          material: material
        }
      }

      // Otherwise generate a signed URL (for private bucket materials)
      const expires = expiresIn || 3600 // Default 1 hour
      const signedUrl = await this.uploadService.generateSignedUrl(material.storageKey, expires)

      return {
        signedUrl,
        expiresAt: new Date(Date.now() + expires * 1000).toISOString(),
        material: material
      }
    } catch (error) {
      this.logger.error(`Failed to generate signed URL for material ${id}:`, error)
      throw error
    }
  }
}