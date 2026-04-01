import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { CurriculumController } from './curriculum.controller'
import { CurriculumsController } from './curriculums.controller'
import { SectionsController } from './sections.controller'
import { MaterialsController } from './materials.controller'
import { CompletionController } from './completion.controller'
import { CurriculumService } from './curriculum.service'
import { CurriculumValidationService } from './curriculum-validation.service'
import { CompletionService } from './completion.service'
import { Curriculum, Section, Material, MaterialProgress, User } from '@orion/db'
import { UploadModule } from '../upload/upload.module'
import { YouTubeIframeValidator } from '../common/validators/youtube-iframe.validator'

@Module({
  imports: [
    TypeOrmModule.forFeature([Curriculum, Section, Material, MaterialProgress, User]),
    UploadModule
  ],
  controllers: [
    CurriculumController, // Keep for backwards compatibility
    CurriculumsController,
    SectionsController,
    MaterialsController,
    CompletionController
  ],
  providers: [CurriculumService, CurriculumValidationService, CompletionService, YouTubeIframeValidator],
  exports: [CurriculumService, CurriculumValidationService, CompletionService]
})
export class CurriculumModule {}