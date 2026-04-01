import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, In } from 'typeorm'
import { User, Course, Enrollment, Curriculum, Section, Material, MaterialProgress, EnrollmentStatus } from '@orion/db'

@Injectable()
export class LearnerService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Course)
    private courseRepository: Repository<Course>,
    @InjectRepository(Enrollment)
    private enrollmentRepository: Repository<Enrollment>,
    @InjectRepository(Curriculum)
    private curriculumRepository: Repository<Curriculum>,
    @InjectRepository(Section)
    private sectionRepository: Repository<Section>,
    @InjectRepository(Material)
    private materialRepository: Repository<Material>,
    @InjectRepository(MaterialProgress)
    private materialProgressRepository: Repository<MaterialProgress>,
  ) {}

  async getDashboardData(userId: string) {
    try {
      // Get user profile
      const user = await this.userRepository.findOne({
        where: { id: userId },
        select: ['id', 'name', 'email', 'avatarUrl']
      })

      if (!user) {
        throw new Error('User not found')
      }

      // Get user enrollments with courses (active and completed enrollments with valid batch assignment)
      // CRITICAL: Enrollments must have valid status (ACTIVE or COMPLETED) AND a batchId to be accessible
      // This prevents orphaned enrollments from showing up when:
      // 1. Learner is removed from batch (status set to CANCELLED, batchId set to NULL)
      // 2. Batch is deleted (batchId set to NULL for all enrollments)
      const enrollments = await this.enrollmentRepository
        .createQueryBuilder('enrollment')
        .leftJoinAndSelect('enrollment.course', 'course')
        .leftJoinAndSelect('enrollment.batch', 'batch')
        .where('enrollment.userId = :userId', { userId })
        .andWhere('enrollment.status IN (:...statuses)', { statuses: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] })
        .andWhere('enrollment.batchId IS NOT NULL')
        .andWhere('batch.id IS NOT NULL')  // Ensure batch actually exists
        .orderBy('enrollment.createdAt', 'DESC')
        .getMany()
      
      // Diagnostic logging
      console.log(`[getDashboardData] User ${userId} - Found ${enrollments.length} active/completed enrollments with valid batches`)

      // Calculate progress stats
      const totalCourses = enrollments.length
      
      // Calculate completed lessons by counting sections where all materials are completed
      let completedLessons = 0
      for (const enrollment of enrollments) {
        const sections = await this.sectionRepository.find({
          where: { 
            curriculum: { courseId: enrollment.course.id }
          },
          relations: ['materials'],
          select: ['id', 'materials']
        })
        
        for (const section of sections) {
          if (section.materials && section.materials.length > 0) {
            // Check if all materials in this section are completed by the user
            const materialIds = section.materials.map(m => m.id)
            const completedMaterials = await this.materialProgressRepository.count({
              where: {
                userId,
                materialId: In(materialIds)
              }
            })
            
            // If all materials in section are completed, count as completed lesson
            if (completedMaterials === section.materials.length) {
              completedLessons++
            }
          }
        }
      }
      
      const passedQuizzes = 0 // TODO: Calculate from quiz sessions
      const certificates = 0 // TODO: Calculate from certificates table

      // Format courses for strip display
      const coursesStrip = enrollments.map(enrollment => ({
        id: enrollment.course.id,
        title: enrollment.course.title,
        description: enrollment.course.description,
        thumbnailUrl: enrollment.course.coverUrl,
        status: this.getEnrollmentStatus(enrollment)
      }))

      return {
        profile: {
          name: user.name,
          email: user.email,
          avatarUrl: user.avatarUrl
        },
        progress: {
          totalCourses,
          completedLessons,
          passedQuizzes,
          certificates
        },
        coursesStrip
      }
    } catch (error) {
      console.error('Error fetching learner dashboard data:', error)
      throw error
    }
  }

  async getLearnerCourses(userId: string) {
    try {
      // Get user enrollments with courses and calculate progress
      // CRITICAL: Show enrollments that are ACTIVE or COMPLETED and have a valid batch assignment
      const enrollments = await this.enrollmentRepository
        .createQueryBuilder('enrollment')
        .leftJoinAndSelect('enrollment.course', 'course')
        .leftJoinAndSelect('enrollment.batch', 'batch')
        .where('enrollment.userId = :userId', { userId })
        .andWhere('enrollment.status IN (:...statuses)', { statuses: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] })
        .andWhere('enrollment.batchId IS NOT NULL')
        .andWhere('batch.id IS NOT NULL')  // Ensure batch actually exists
        .orderBy('enrollment.createdAt', 'DESC')
        .getMany()
      
      // Diagnostic logging
      console.log(`[getLearnerCourses] User ${userId} - Found ${enrollments.length} active/completed enrollments with valid batches`)

      // Calculate progress for each course
      const coursesWithProgress = []
      
      for (const enrollment of enrollments) {
        const course = enrollment.course
        
        // Get all sections and materials for this course
        const sections = await this.sectionRepository.find({
          where: { 
            curriculum: { courseId: course.id }
          },
          relations: ['materials'],
          select: ['id', 'materials']
        })
        
        // Calculate total materials and completed materials
        let totalMaterials = 0
        let completedMaterials = 0
        
        for (const section of sections) {
          if (section.materials && section.materials.length > 0) {
            totalMaterials += section.materials.length
            
            const materialIds = section.materials.map(m => m.id)
            const completed = await this.materialProgressRepository.count({
              where: {
                userId,
                materialId: In(materialIds)
              }
            })
            completedMaterials += completed
          }
        }
        
        // Calculate progress percentage
        const progressPercent = totalMaterials > 0 ? Math.round((completedMaterials / totalMaterials) * 100) : 0
        
        // Determine status based on progress
        let status = 'ASSIGNED_NOTSTARTED'
        if (progressPercent === 100) {
          status = 'COMPLETED'
        } else if (progressPercent > 0) {
          status = 'IN_PROGRESS'
        }
        
        coursesWithProgress.push({
          id: course.id,
          title: course.title,
          description: course.description,
          thumbnailUrl: course.coverUrl,
          status,
          progress: progressPercent,
          totalMaterials,
          completedMaterials
        })
      }

      return coursesWithProgress
    } catch (error) {
      console.error('Error fetching learner courses:', error)
      throw error
    }
  }

  async getLearnerCurricula(userId: string, courseId: string, userRole?: string) {
    try {
      // Admins and instructors can access any course curriculum
      // Only check enrollment for learners
      if (userRole !== 'admin' && userRole !== 'instructor') {
        // Check if user is enrolled in the course with a valid batch assignment
        // CRITICAL: Must have valid status (ACTIVE or COMPLETED) AND non-NULL batchId
        const enrollment = await this.enrollmentRepository
          .createQueryBuilder('enrollment')
          .leftJoinAndSelect('enrollment.course', 'course')
          .leftJoinAndSelect('enrollment.batch', 'batch')
          .where('enrollment.userId = :userId', { userId })
          .andWhere('enrollment.courseId = :courseId', { courseId })
          .andWhere('enrollment.status IN (:...statuses)', { statuses: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] })
          .andWhere('enrollment.batchId IS NOT NULL')
          .andWhere('batch.id IS NOT NULL')  // Ensure batch actually exists
          .getOne()

        if (!enrollment) {
          throw new ForbiddenException('You are not enrolled in this course or your enrollment has been cancelled')
        }
      }

      // Get course with full curriculum hierarchy
      const course = await this.courseRepository.findOne({
        where: { id: courseId }
      })

      if (!course) {
        throw new NotFoundException('Course not found')
      }

      // Get curricula with sections and materials, properly ordered
      const curricula = await this.curriculumRepository
        .createQueryBuilder('curriculum')
        .where('curriculum.courseId = :courseId', { courseId })
        .leftJoinAndSelect('curriculum.sections', 'sections')
        .leftJoinAndSelect('sections.materials', 'materials')
        .orderBy('curriculum.orderIndex', 'ASC')
        .addOrderBy('sections.orderIndex', 'ASC')
        .addOrderBy('materials.orderIndex', 'ASC')
        .getMany()

      // Calculate counts
      const totalCurricula = curricula.length
      const totalSections = curricula.reduce((sum, curr) => sum + (curr.sections?.length || 0), 0)
      const totalMaterials = curricula.reduce((sum, curr) => 
        sum + (curr.sections?.reduce((sectionSum, section) => 
          sectionSum + (section.materials?.length || 0), 0) || 0), 0)

      return {
        courseId,
        title: course.title,
        curricula: curricula.map(curriculum => ({
          id: curriculum.id,
          title: curriculum.title,
          description: curriculum.description,
          orderIndex: curriculum.orderIndex,
          day: curriculum.day,
          duration: curriculum.duration,
          sections: curriculum.sections?.map(section => ({
            id: section.id,
            title: section.title,
            descriptionRich: section.descriptionRich,
            description: section.descriptionRich, // Keep both for backward compatibility
            orderIndex: section.orderIndex,
            day: section.day,
            duration: section.duration,
            materials: section.materials?.map(material => ({
              id: material.id,
              title: material.title,
              descriptionRich: material.descriptionRich,
              description: material.descriptionRich, // Keep both for backward compatibility
              type: material.type,
              orderIndex: material.orderIndex,
              fileName: material.fileName,
              contentType: material.contentType,
              sizeBytes: material.sizeBytes,
              storageKey: material.storageKey,
              publicUrl: material.publicUrl,
              youtubeEmbedUrl: material.youtubeEmbedUrl,
              linkUrl: material.linkUrl,
              embedHtml: material.embedHtml,
              isUploadComplete: material.isUploadComplete,
              trainerOrAssessorRequired: material.trainerOrAssessorRequired,
              deadlineAt: material.deadlineAt,
              liveAt: material.liveAt,
              duration: material.duration
            })) || []
          })) || []
        })),
        counts: {
          curricula: totalCurricula,
          sections: totalSections,
          materials: totalMaterials
        }
      }
    } catch (error) {
      console.error('Error fetching learner curricula:', error)
      throw error
    }
  }

  private getEnrollmentStatus(enrollment: any): string {
    // TODO: Implement proper status logic based on progress
    // For now, return basic status mapping
    if (enrollment.completedAt) {
      return 'COMPLETED'
    } else if (enrollment.startedAt) {
      return 'IN_PROGRESS'
    } else {
      return 'ASSIGNED_NOTSTARTED'
    }
  }
}