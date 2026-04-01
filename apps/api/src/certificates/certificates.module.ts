import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Certificate, User, Course, Enrollment, Progress, Lesson, Module as CourseModule, MaterialProgress } from '@orion/db'
import { CertificatesController } from './certificates.controller'
import { CertificatesService } from './certificates.service'
import { AdminCertificatesController } from './admin-certificates.controller'
import { CertificateTemplateService } from './certificate-template.service'
import { CertificateStorageService } from './certificate-storage.service'
import { CertificateHooksService } from './certificate-hooks.service'
import { ObjectStorageService } from '../upload/object-storage.service'
import { EmailService } from '../mail/mail.service'
import { ProgressService } from '../progress/progress.service'

@Module({
  imports: [
    TypeOrmModule.forFeature([Certificate, User, Course, Enrollment, Progress, Lesson, CourseModule, MaterialProgress])
  ],
  controllers: [CertificatesController, AdminCertificatesController],
  providers: [
    CertificatesService, 
    CertificateTemplateService, 
    CertificateStorageService,
    CertificateHooksService,
    ObjectStorageService,
    EmailService, 
    ProgressService
  ],
  exports: [CertificatesService, CertificateHooksService]
})
export class CertificatesModule {}