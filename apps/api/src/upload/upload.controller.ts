import { 
  Controller, 
  Post, 
  Body, 
  Delete,
  Param,
  UseGuards,
  BadRequestException,
  Req,
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiBody } from '@nestjs/swagger'
import { AuthGuard } from '@nestjs/passport'
import { IsString, IsNotEmpty, IsOptional, IsNumber } from 'class-validator'
import { UploadService, UploadMetadata } from './upload.service'
import { RolesGuard } from '../common/guards/roles.guard'
import { Roles } from '../common/decorators/roles.decorator'
import { UserRole } from '@orion/types'

export class GenerateUploadUrlDto {
  @IsString()
  @IsNotEmpty()
  fileName: string

  @IsString()
  @IsNotEmpty()
  contentType: string

  @IsOptional()
  @IsNumber()
  maxSize?: number

  @IsOptional()
  @IsString()
  folder?: string
}

export class GenerateGenericUploadDto {
  @IsString()
  @IsNotEmpty()
  fileName: string

  @IsString()
  @IsNotEmpty()
  contentType: string

  @IsOptional()
  @IsString()
  folder?: string
}

export class GenerateAvatarUploadDto {
  @IsString()
  @IsNotEmpty()
  userId: string

  @IsString()
  @IsNotEmpty()
  fileName: string

  @IsString()
  @IsNotEmpty()
  contentType: string
}

export class GenerateCourseContentUploadDto {
  @IsString()
  @IsNotEmpty()
  courseId: string

  @IsString()
  @IsNotEmpty()
  fileName: string

  @IsString()
  @IsNotEmpty()
  contentType: string
}

export class GenerateLessonContentUploadDto {
  @IsString()
  @IsNotEmpty()
  lessonId: string

  @IsString()
  @IsNotEmpty()
  fileName: string

  @IsString()
  @IsNotEmpty()
  contentType: string
}

export class GenerateCourseCoverUploadDto {
  @IsString()
  @IsNotEmpty()
  courseId: string

  @IsString()
  @IsNotEmpty()
  fileName: string

  @IsString()
  @IsNotEmpty()
  contentType: string
}

export class GenerateAssessmentUploadDto {
  @IsString()
  @IsNotEmpty()
  assessmentId: string

  @IsString()
  @IsNotEmpty()
  fileName: string

  @IsString()
  @IsNotEmpty()
  contentType: string
}

export class GenerateMaterialUploadDto {
  @IsString()
  @IsNotEmpty()
  materialId: string

  @IsString()
  @IsNotEmpty()
  fileName: string

  @IsString()
  @IsNotEmpty()
  contentType: string
}

export class GenerateLessonItemUploadDto {
  @IsString()
  @IsNotEmpty()
  lessonId: string

  @IsString()
  @IsNotEmpty()
  fileName: string

  @IsString()
  @IsNotEmpty()
  contentType: string
}

@ApiTags('Upload')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.ADMIN, UserRole.INSTRUCTOR)
@Controller('upload')
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post('presigned-url')
  @ApiOperation({ summary: 'Generate presigned URL for general file upload' })
  @ApiBody({ type: GenerateUploadUrlDto })
  @ApiResponse({ status: 201, description: 'Presigned URL generated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid file type or configuration' })
  generatePresignedUrl(@Body() generateUploadUrlDto: GenerateUploadUrlDto) {
    const { fileName, contentType, maxSize, folder } = generateUploadUrlDto

    if (!fileName || !contentType) {
      throw new BadRequestException('fileName and contentType are required')
    }

    const metadata: UploadMetadata = {
      fileName,
      contentType,
      maxSize,
      folder
    }

    return this.uploadService.generatePresignedUrl(metadata)
  }

  @Post('generic/presigned-url')
  @Roles(UserRole.ADMIN, UserRole.INSTRUCTOR, UserRole.LEARNER)
  @ApiOperation({ summary: 'Generate generic presigned URL for upload-first workflow' })
  @ApiBody({ type: GenerateGenericUploadDto })
  @ApiResponse({ status: 201, description: 'Generic presigned URL generated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid file type or configuration' })
  generateGenericPresignedUrl(
    @Body() generateGenericUploadDto: GenerateGenericUploadDto,
    @Req() req: any,
  ) {
    const { fileName, contentType, folder } = generateGenericUploadDto

    if (!fileName || !contentType) {
      throw new BadRequestException('fileName and contentType are required')
    }

    const userId = req.user?.sub || req.user?.userId || req.user?.id || 'anonymous'

    return this.uploadService.generateGenericUploadUrl(
      fileName,
      contentType,
      folder || 'temp/course-covers',
      userId
    )
  }

  @Post('avatar/presigned-url')
  @ApiOperation({ summary: 'Generate presigned URL for avatar upload' })
  @ApiBody({ type: GenerateAvatarUploadDto })
  @ApiResponse({ status: 201, description: 'Avatar upload URL generated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid image file type' })
  generateAvatarUploadUrl(@Body() generateAvatarUploadDto: GenerateAvatarUploadDto) {
    const { userId, fileName, contentType } = generateAvatarUploadDto

    if (!userId || !fileName || !contentType) {
      throw new BadRequestException('userId, fileName, and contentType are required')
    }

    return this.uploadService.generateAvatarUploadUrl(userId, fileName, contentType)
  }

  @Post('course-content/presigned-url')
  @ApiOperation({ summary: 'Generate presigned URL for course content upload' })
  @ApiBody({ type: GenerateCourseContentUploadDto })
  @ApiResponse({ status: 201, description: 'Course content upload URL generated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid file configuration' })
  generateCourseContentUploadUrl(@Body() generateCourseContentUploadDto: GenerateCourseContentUploadDto) {
    const { courseId, fileName, contentType } = generateCourseContentUploadDto

    if (!courseId || !fileName || !contentType) {
      throw new BadRequestException('courseId, fileName, and contentType are required')
    }

    return this.uploadService.generateCourseContentUploadUrl(courseId, fileName, contentType)
  }

  @Post('lesson-content/presigned-url')
  @ApiOperation({ summary: 'Generate presigned URL for lesson content upload' })
  @ApiBody({ type: GenerateLessonContentUploadDto })
  @ApiResponse({ status: 201, description: 'Lesson content upload URL generated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid file configuration' })
  generateLessonContentUploadUrl(@Body() generateLessonContentUploadDto: GenerateLessonContentUploadDto) {
    const { lessonId, fileName, contentType } = generateLessonContentUploadDto

    if (!lessonId || !fileName || !contentType) {
      throw new BadRequestException('lessonId, fileName, and contentType are required')
    }

    return this.uploadService.generateLessonContentUploadUrl(lessonId, fileName, contentType)
  }

  @Post('course-cover/presigned-url')
  @ApiOperation({ summary: 'Generate presigned URL for course cover upload' })
  @ApiBody({ type: GenerateCourseCoverUploadDto })
  @ApiResponse({ status: 201, description: 'Course cover upload URL generated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid image file type' })
  generateCourseCoverUploadUrl(@Body() generateCourseCoverUploadDto: GenerateCourseCoverUploadDto) {
    const { courseId, fileName, contentType } = generateCourseCoverUploadDto

    if (!courseId || !fileName || !contentType) {
      throw new BadRequestException('courseId, fileName, and contentType are required')
    }

    return this.uploadService.generateCourseCoverUploadUrl(courseId, fileName, contentType)
  }

  @Post('assessment/presigned-url')
  @ApiOperation({ summary: 'Generate presigned URL for assessment media upload' })
  @ApiBody({ type: GenerateAssessmentUploadDto })
  @ApiResponse({ status: 201, description: 'Assessment upload URL generated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid file configuration' })
  generateAssessmentUploadUrl(@Body() generateAssessmentUploadDto: GenerateAssessmentUploadDto) {
    const { assessmentId, fileName, contentType } = generateAssessmentUploadDto

    if (!assessmentId || !fileName || !contentType) {
      throw new BadRequestException('assessmentId, fileName, and contentType are required')
    }

    return this.uploadService.generateAssessmentUploadUrl(assessmentId, fileName, contentType)
  }

  @Post('material/presigned-post')
  @ApiOperation({ summary: 'Generate presigned URL for material upload' })
  @ApiBody({ type: GenerateMaterialUploadDto })
  @ApiResponse({ status: 201, description: 'Material upload URL generated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid file configuration' })
  generateMaterialUploadUrl(@Body() generateMaterialUploadDto: GenerateMaterialUploadDto) {
    const { materialId, fileName, contentType } = generateMaterialUploadDto

    if (!materialId || !fileName || !contentType) {
      throw new BadRequestException('materialId, fileName, and contentType are required')
    }

    return this.uploadService.generateMaterialUploadUrl(materialId, fileName, contentType)
  }

  @Post('lesson-item/presigned-url')
  @ApiOperation({ summary: 'Generate presigned URL for lesson item upload' })
  @ApiBody({ type: GenerateLessonItemUploadDto })
  @ApiResponse({ status: 201, description: 'Lesson item upload URL generated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid file configuration' })
  generateLessonItemUploadUrl(@Body() generateLessonItemUploadDto: GenerateLessonItemUploadDto) {
    const { lessonId, fileName, contentType } = generateLessonItemUploadDto

    if (!lessonId || !fileName || !contentType) {
      throw new BadRequestException('lessonId, fileName, and contentType are required')
    }

    return this.uploadService.generateLessonItemUploadUrl(lessonId, fileName, contentType)
  }

  @Delete(':key')
  @ApiOperation({ summary: 'Delete file from storage' })
  @ApiResponse({ status: 200, description: 'File deleted successfully' })
  @ApiResponse({ status: 400, description: 'Failed to delete file' })
  async deleteFile(@Param('key') key: string) {
    if (!key) {
      throw new BadRequestException('File key is required')
    }

    await this.uploadService.deleteFile(key)
    return { message: 'File deleted successfully' }
  }
}
