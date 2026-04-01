import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler'
import { APP_GUARD } from '@nestjs/core'
import { AppController } from './app.controller'
import { AppService } from './app.service'
import { User, Course, Batch, Certificate, Enrollment, Quiz, MaterialProgress } from '@orion/db'
import { AuthModule } from './auth/auth.module'
import { UsersModule } from './users/users.module'
import { CoursesModule } from './courses/courses.module'
import { ModulesModule } from './modules/modules.module'
import { LessonsModule } from './lessons/lessons.module'
import { CurriculumModule } from './curriculum/curriculum.module'
import { AssignmentsModule } from './assignments/assignments.module'
import { UploadModule } from './upload/upload.module'
import { BatchesModule } from './batches/batches.module'
import { PeopleModule } from './people/people.module'
import { EnrollmentsModule } from './enrollments/enrollments.module'
import { ProgressModule } from './progress/progress.module'
import { QuizzesModule } from './quizzes/quizzes.module'
import { QuizSessionsModule } from './quiz-sessions/quiz-sessions.module'
import { CertificatesModule } from './certificates/certificates.module'
import { LearnerModule } from './learner/learner.module'
import { DatabaseMigrationService } from './common/database/database-migration.service'
import { NotesModule } from './notes/notes.module'
import { getTypeOrmConfig } from '@orion/db'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRoot(getTypeOrmConfig()),
    // Rate limiting configuration
    ThrottlerModule.forRoot([
      {
        name: 'short',
        ttl: 1000, // 1 second
        limit: process.env.NODE_ENV === 'production' ? 3 : 10, // Stricter in production
      },
      {
        name: 'medium',
        ttl: 10000, // 10 seconds
        limit: process.env.NODE_ENV === 'production' ? 20 : 100,
      },
      {
        name: 'long',
        ttl: 60000, // 1 minute
        limit: process.env.NODE_ENV === 'production' ? 100 : 500,
      },
    ]),
    TypeOrmModule.forFeature([User, Course, Batch, Certificate, Enrollment, Quiz, MaterialProgress]),
    AuthModule,
    UsersModule,
    CoursesModule,
    ModulesModule,
    LessonsModule,
    CurriculumModule,
    AssignmentsModule,
    UploadModule,
    BatchesModule,
    PeopleModule,
    EnrollmentsModule,
    ProgressModule,
    QuizzesModule,
    QuizSessionsModule,
    CertificatesModule,
    LearnerModule,
    NotesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Apply rate limiting globally
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    DatabaseMigrationService,
  ],
})
export class AppModule {}
