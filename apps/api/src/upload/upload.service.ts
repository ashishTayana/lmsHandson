import { Injectable, BadRequestException, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { S3Client } from '@aws-sdk/client-s3'
import { createPresignedPost } from '@aws-sdk/s3-presigned-post'

export interface PresignedUrlResponse {
  url: string
  fields: Record<string, string>
  publicUrl: string
  key: string  // Add the storage key to the response
}

export interface UploadMetadata {
  fileName: string
  contentType: string
  maxSize?: number
  folder?: string
}

@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name)
  private readonly s3Client: S3Client
  private readonly s3Endpoint: string
  private readonly s3AccessKeyId: string
  private readonly s3SecretAccessKey: string
  private readonly bucketName: string
  private readonly s3PublicBaseUrl: string
  private readonly azureClientId: string
  private readonly azureTenantId: string
  private readonly azureClientSecret: string
  private readonly maxFileSize = 20 * 1024 * 1024 // 20MB default

  constructor(private configService: ConfigService) {
    this.s3Endpoint = this.configService.get('S3_ENDPOINT')
    this.s3AccessKeyId = this.configService.get('S3_ACCESS_KEY_ID')
    this.s3SecretAccessKey = this.configService.get('S3_SECRET_ACCESS_KEY')
    this.bucketName = this.configService.get('S3_BUCKET')
    this.s3PublicBaseUrl = this.configService.get('S3_PUBLIC_BASE_URL')
    this.azureClientId = this.configService.get('AZURE_CLIENT_ID')
    this.azureTenantId = this.configService.get('AZURE_TENANT_ID')
    this.azureClientSecret = this.configService.get('AZURE_CLIENT_SECRET')

    // Initialize S3 client for Supabase S3-compatible storage
    this.s3Client = new S3Client({
      region: 'us-east-1', // Supabase S3 default region
      endpoint: this.s3Endpoint,
      forcePathStyle: true, // Required for S3-compatible services like Supabase
      credentials: {
        accessKeyId: this.s3AccessKeyId,
        secretAccessKey: this.s3SecretAccessKey,
      },
    })

    // In development, don't throw error if config is missing
    const isDevelopment = this.configService.get('NODE_ENV') !== 'production'
    
    // Log current configuration status for debugging
    this.logger.debug(`S3 Configuration Status:
      S3_ENDPOINT: ${this.s3Endpoint ? 'configured' : 'missing'}
      S3_ACCESS_KEY_ID: ${this.s3AccessKeyId ? 'configured' : 'missing'}
      S3_SECRET_ACCESS_KEY: ${this.s3SecretAccessKey ? 'configured' : 'missing'}
      S3_BUCKET: ${this.bucketName}
      S3_PUBLIC_BASE_URL: ${this.s3PublicBaseUrl ? 'configured' : 'missing'}
      AZURE_CLIENT_ID: ${this.azureClientId ? 'configured' : 'missing'}
      AZURE_TENANT_ID: ${this.azureTenantId ? 'configured' : 'missing'}
      AZURE_CLIENT_SECRET: ${this.azureClientSecret ? 'configured' : 'missing'}
    `)
    
    if (!this.s3Endpoint || !this.s3AccessKeyId || !this.s3SecretAccessKey) {
      if (isDevelopment) {
        this.logger.warn('S3 configuration is missing - upload functionality will be disabled in development')
        return
      }
      throw new Error('S3 configuration is missing')
    }
    
    this.logger.log('S3 upload service initialized successfully')
  }

  /**
   * Generate presigned URL for file upload to S3 Storage
   */
  async generatePresignedUrl(metadata: UploadMetadata): Promise<PresignedUrlResponse> {
    const { fileName, contentType, maxSize, folder = 'general' } = metadata

    // Validate file size
    const sizeLimit = maxSize || this.maxFileSize
    // Note: Actual file size validation happens on the client side or during upload

    // Validate content type
    if (!this.isAllowedContentType(contentType)) {
      throw new BadRequestException(`Content type ${contentType} is not allowed`)
    }

    // Generate unique file key
    const timestamp = Date.now()
    const randomString = Math.random().toString(36).substring(2, 15)
    const sanitizedFileName = this.sanitizeFileName(fileName)
    const fileExtension = this.getFileExtension(fileName)
    
    const key = `${folder}/${timestamp}-${randomString}-${sanitizedFileName}${fileExtension}`

    try {
      // Generate presigned POST URL for Supabase S3-compatible storage
      const presignedData = await this.createSupabasePresignedPost(key, contentType, sizeLimit)
      
      // Generate public URL
      const publicUrl = this.s3PublicBaseUrl
        ? `${this.s3PublicBaseUrl}/${key}`
        : `${this.s3Endpoint.replace('/s3', '')}/object/public/${this.bucketName}/${key}`

      return {
        url: presignedData.url,
        fields: presignedData.fields,
        publicUrl,
        key  // Return the generated storage key
      }
    } catch (error) {
      this.logger.error('Failed to generate presigned URL:', error)
      throw new BadRequestException('Failed to generate upload URL')
    }
  }

  /**
   * Generate presigned URL for avatar uploads
   */
  async generateAvatarUploadUrl(userId: string, fileName: string, contentType: string): Promise<PresignedUrlResponse> {
    if (!this.isImageContentType(contentType)) {
      throw new BadRequestException('Only image files are allowed for avatars')
    }

    return this.generatePresignedUrl({
      fileName,
      contentType,
      maxSize: 20 * 1024 * 1024, // 20MB for avatars
      folder: `avatars/${userId}`
    })
  }

  /**
   * Generate presigned URL for course content uploads
   */
  async generateCourseContentUploadUrl(courseId: string, fileName: string, contentType: string): Promise<PresignedUrlResponse> {
    // Validate content type for course content (allow videos, PDFs, images, HTML)
    const allowedTypes = [
      'video/mp4', 'video/webm', 'video/ogg', // Videos
      'application/pdf', // PDFs
      'image/jpeg', 'image/png', 'image/gif', 'image/webp', // Images
      'text/html', // HTML files
    ]
    
    if (!allowedTypes.includes(contentType)) {
      throw new BadRequestException(`Content type ${contentType} is not allowed for course content`)
    }

    return this.generatePresignedUrl({
      fileName,
      contentType,
      maxSize: 20 * 1024 * 1024, // 20MB for course content
      folder: `courses/${courseId}/content`
    })
  }

  /**
   * Generate presigned URL for lesson content uploads
   */
  async generateLessonContentUploadUrl(lessonId: string, fileName: string, contentType: string): Promise<PresignedUrlResponse> {
    const allowedTypes = [
      'video/mp4', 'video/webm', 'video/ogg', // Videos
      'application/pdf', // PDFs
      'image/jpeg', 'image/png', 'image/gif', 'image/webp', // Images
      'text/html', // HTML files
    ]
    
    if (!allowedTypes.includes(contentType)) {
      throw new BadRequestException(`Content type ${contentType} is not allowed for lesson content`)
    }

    return this.generatePresignedUrl({
      fileName,
      contentType,
      maxSize: 20 * 1024 * 1024, // 20MB for lesson content
      folder: `lessons/${lessonId}/content`
    })
  }

  /**
   * Generic upload method for upload-first workflow (no courseId needed)
   */
  async generateGenericUploadUrl(fileName: string, contentType: string, folder: string = 'temp', userId?: string): Promise<PresignedUrlResponse & { key: string }> {
    if (!this.isAllowedContentType(contentType)) {
      throw new BadRequestException(`Content type ${contentType} is not allowed`)
    }

    // For temporary uploads, include userId to avoid conflicts
    const folderPath = userId ? `${folder}/${userId}` : folder
    
    // Generate unique file key
    const timestamp = Date.now()
    const randomString = Math.random().toString(36).substring(2, 15)
    const sanitizedFileName = this.sanitizeFileName(fileName)
    const fileExtension = this.getFileExtension(fileName)
    const key = `${folderPath}/${timestamp}-${randomString}-${sanitizedFileName}${fileExtension}`
    
    const maxSize = this.maxFileSize

    try {
      const response = await this.createSupabasePresignedPost(key, contentType, maxSize)
      
      return {
        url: response.url,
        fields: response.fields,
        publicUrl: response.publicUrl,
        key
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      this.logger.error(`Failed to generate generic upload URL: ${errorMessage}`)
      throw new BadRequestException(`Failed to generate upload URL: ${errorMessage}`)
    }
  }

  /**
   * Generate presigned URL for course cover images
   */
  async generateCourseCoverUploadUrl(courseId: string, fileName: string, contentType: string): Promise<PresignedUrlResponse> {
    if (!this.isImageContentType(contentType)) {
      throw new BadRequestException('Only image files are allowed for course covers')
    }

    return this.generatePresignedUrl({
      fileName,
      contentType,
      maxSize: 20 * 1024 * 1024, // 20MB for course covers
      folder: `courses/${courseId}/covers`
    })
  }

  /**
   * Generate presigned URL for assessment media uploads
   */
  async generateAssessmentUploadUrl(assessmentId: string, fileName: string, contentType: string): Promise<PresignedUrlResponse> {
    return this.generatePresignedUrl({
      fileName,
      contentType,
      maxSize: 20 * 1024 * 1024, // 20MB for assessment media
      folder: `assessments/${assessmentId}/media`
    })
  }

  /**
   * Generate presigned URL for material uploads (curriculum materials)
   */
  async generateMaterialUploadUrl(materialId: string, fileName: string, contentType: string): Promise<PresignedUrlResponse> {
    // Validate content type for materials (allow videos, PDFs, images, docs, audio)
    // SECURITY: SVG removed due to script injection risks
    const allowedTypes = [
      'video/mp4', 'video/webm', 'video/ogg', // Videos
      'audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/ogg', // Audio
      'application/pdf', // PDFs
      'application/msword', // DOC
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // DOCX
      'image/jpeg', 'image/png', 'image/gif', 'image/webp', // Images (SVG excluded for security)
    ]
    
    if (!allowedTypes.includes(contentType)) {
      throw new BadRequestException(`Content type ${contentType} is not allowed for materials`)
    }

    return this.generatePresignedUrl({
      fileName,
      contentType,
      maxSize: 20 * 1024 * 1024, // 20MB for materials
      folder: `materials/${materialId}`
    })
  }

  /**
   * Generate presigned URL for lesson item uploads
   */
  async generateLessonItemUploadUrl(lessonId: string, fileName: string, contentType: string): Promise<PresignedUrlResponse> {
    // Validate content type for lesson items (allow videos, PDFs, images, docs, audio)
    // SECURITY: SVG removed due to script injection risks
    const allowedTypes = [
      'video/mp4', 'video/webm', 'video/ogg', // Videos
      'audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/ogg', // Audio
      'application/pdf', // PDFs
      'application/msword', // DOC
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // DOCX
      'application/vnd.ms-excel', // XLS
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // XLSX
      'application/vnd.ms-powerpoint', // PPT
      'application/vnd.openxmlformats-officedocument.presentationml.presentation', // PPTX
      'image/jpeg', 'image/png', 'image/gif', 'image/webp', // Images (SVG excluded for security)
      'text/plain', 'text/csv', // Text files
    ]
    
    if (!allowedTypes.includes(contentType)) {
      throw new BadRequestException(`Content type ${contentType} is not allowed for lesson items`)
    }

    // Determine size limit based on content type
    // Videos get 40MB limit, everything else gets 20MB limit
    const isVideo = contentType.startsWith('video/')
    const maxSize = isVideo ? 40 * 1024 * 1024 : 20 * 1024 * 1024 // 40MB for videos, 20MB for others

    return this.generatePresignedUrl({
      fileName,
      contentType,
      maxSize,
      folder: `lessons/${lessonId}/items`
    })
  }

  /**
   * Generate signed URL for secure file access (for private materials)
   */
  async generateSignedUrl(storageKey: string, expiresIn: number = 3600): Promise<string> {
    try {
      // For Supabase S3-compatible storage, generate signed URL
      const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner')
      const { GetObjectCommand } = await import('@aws-sdk/client-s3')
      
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: storageKey,
        ResponseContentDisposition: 'inline'  // Force inline display instead of download
      })

      const signedUrl = await getSignedUrl(this.s3Client, command, { expiresIn })
      
      this.logger.debug(`Generated signed URL for key: ${storageKey}`)
      return signedUrl
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      this.logger.error(`Failed to generate signed URL: ${errorMessage}`)
      throw new BadRequestException(`Failed to generate signed URL: ${errorMessage}`)
    }
  }

  /**
   * Delete file from S3 Storage
   */
  async deleteFile(key: string): Promise<{ success: boolean; deleted: boolean; error?: string }> {
    // Validate input
    if (!key || key.trim() === '') {
      this.logger.warn('Delete file called with empty key')
      return { success: false, deleted: false, error: 'Invalid storage key' }
    }

    // Check if S3 is configured
    if (!this.s3Endpoint || !this.s3SecretAccessKey || !this.bucketName) {
      this.logger.warn('S3 configuration missing - skipping file deletion')
      return { success: true, deleted: false, error: 'S3 not configured' }
    }

    try {
      this.logger.debug(`Attempting to delete file with key: ${key}`)
      
      // Use proper AWS S3 SDK for deletion instead of invalid fetch approach
      const { DeleteObjectCommand } = await import('@aws-sdk/client-s3')
      
      const command = new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      })

      const response = await this.s3Client.send(command)
      
      // S3 delete always returns success even if file doesn't exist
      // Check if the file actually existed by looking at the response
      this.logger.log(`Successfully processed delete request for file: ${key}`)
      
      // For S3, we consider this a successful deletion
      // Note: S3 DeleteObject is idempotent - it succeeds even if file doesn't exist
      return { success: true, deleted: true }
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      const errorCode = (error as any)?.name || (error as any)?.code
      
      this.logger.error(`Failed to delete file ${key}: ${errorMessage} (Code: ${errorCode})`, error)
      
      // Handle specific S3 errors
      if (errorCode === 'NoSuchKey' || errorCode === 'NotFound') {
        // File doesn't exist - this is OK, maybe already deleted
        this.logger.debug(`File not found during deletion (already deleted?): ${key}`)
        return { success: true, deleted: false, error: 'File not found' }
      }
      
      // Other errors indicate real problems
      return { success: false, deleted: false, error: `${errorCode || 'DeleteError'}: ${errorMessage}` }
    }
  }

  async deleteFiles(keys: string[]): Promise<void> {
    if (!Array.isArray(keys) || keys.length === 0) {
      return
    }

    const sanitizedKeys = keys.filter(key => typeof key === 'string' && key.trim() !== '')
    if (sanitizedKeys.length === 0) {
      this.logger.debug('deleteFiles called with no valid keys, skipping')
      return
    }

    if (!this.s3Endpoint || !this.s3SecretAccessKey || !this.bucketName) {
      this.logger.warn('S3 configuration missing - skipping bulk file deletion')
      return
    }

    try {
      const { DeleteObjectsCommand } = await import('@aws-sdk/client-s3')
      const command = new DeleteObjectsCommand({
        Bucket: this.bucketName,
        Delete: {
          Objects: sanitizedKeys.map(key => ({ Key: key })),
          Quiet: true,
        },
      })

      await this.s3Client.send(command)
      this.logger.log(`Bulk deleted ${sanitizedKeys.length} attachment(s)`) 
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      this.logger.error(`Failed to bulk delete files: ${errorMessage}`)

      // Fallback to single deletions to ensure cleanup attempts
      for (const key of sanitizedKeys) {
        await this.deleteFile(key)
      }
    }
  }

  private async createSupabasePresignedPost(key: string, contentType: string, maxSize: number): Promise<{ url: string; fields: Record<string, string>; publicUrl: string }> {
    try {
      // Use AWS SDK to generate proper S3 presigned POST for Supabase
      const presignedPost = await createPresignedPost(this.s3Client, {
        Bucket: this.bucketName,
        Key: key,
        Conditions: [
          { 'Content-Type': contentType },
          ['content-length-range', 0, maxSize]
        ],
        Expires: 3600, // 1 hour expiration
      })

      // Create public URL
      const publicUrl = this.s3PublicBaseUrl 
        ? `${this.s3PublicBaseUrl}/${key}`
        : `${this.s3Endpoint.replace('/s3', '')}/object/public/${this.bucketName}/${key}`
      
      this.logger.debug(`Generated AWS S3 presigned POST for key: ${key}`)
      
      return {
        url: presignedPost.url,
        fields: presignedPost.fields,
        publicUrl
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      const stack = error instanceof Error ? error.stack : undefined
      this.logger.error(`Failed to generate AWS S3 presigned POST: ${errorMessage}`, stack)
      throw new BadRequestException(`Failed to generate presigned URL: ${errorMessage}`)
    }
  }

  private isAllowedContentType(contentType: string): boolean {
    // SECURITY: Removed SVG and archive files due to security risks
    const allowedTypes = [
      // Images (SVG excluded - can contain scripts)
      'image/jpeg', 'image/png', 'image/gif', 'image/webp',
      // Documents
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/plain',
      'text/csv',
      'text/html',
      // Video
      'video/mp4', 'video/webm', 'video/ogg',
      // Audio
      'audio/mpeg', 'audio/wav', 'audio/ogg'
      // Archives removed for security (zip, rar can contain malicious files)
    ]

    return allowedTypes.includes(contentType)
  }

  private isImageContentType(contentType: string): boolean {
    // SECURITY: Explicitly allow only safe image types, exclude SVG
    const safeImageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
    return safeImageTypes.includes(contentType)
  }

  private sanitizeFileName(fileName: string): string {
    // SECURITY: Enhanced filename sanitization to prevent path traversal and other attacks
    if (!fileName || fileName.trim() === '') {
      return `file-${Date.now()}`
    }
    
    // Remove extension and sanitize
    const baseName = fileName.substring(0, fileName.lastIndexOf('.')) || fileName
    
    // Remove dangerous characters and sequences
    let sanitized = baseName
      .trim()
      .toLowerCase()
      .replace(/\.\./g, '') // Remove path traversal attempts
      .replace(/[\/<>:"\|\?\*\\]/g, '') // Remove filesystem dangerous chars
      .replace(/[\x00-\x1f\x80-\x9f]/g, '') // Remove control characters
      .replace(/^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i, 'file') // Avoid Windows reserved names
      .replace(/[^a-z0-9.-]/g, '-') // Replace remaining non-alphanumeric with hyphens
      .replace(/-+/g, '-') // Replace multiple hyphens with single
      .replace(/^-|-$/g, '') // Remove leading/trailing hyphens
      .substring(0, 100) // Limit length to prevent issues
    
    // Ensure we have a valid name
    if (!sanitized || sanitized.length === 0) {
      sanitized = `file-${Date.now()}`
    }
    
    return sanitized
  }

  private getFileExtension(fileName: string): string {
    const lastDot = fileName.lastIndexOf('.')
    return lastDot !== -1 ? fileName.substring(lastDot) : ''
  }
}
