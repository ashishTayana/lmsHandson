import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { User, Course, Batch, Certificate, Enrollment, Quiz } from '@orion/db'

@Injectable()
export class AppService {
  getHello(): string {
    return 'Orion LMS API is running!'
  }

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
    @InjectRepository(Batch)
    private readonly batchRepository: Repository<Batch>,
    @InjectRepository(Certificate)
    private readonly certificateRepository: Repository<Certificate>,
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>,
    @InjectRepository(Quiz)
    private readonly quizRepository: Repository<Quiz>,
  ) {}

  getHealth() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      version: '1.0.0',
    }
  }

  async getDashboardStats() {
    const now = new Date()
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    
    try {
      const [totalUsers, totalCourses, totalBatches, totalAssessments, activeUsers, recentUsers, activeBatches, completedCertificates] = await Promise.all([
        this.userRepository.count(),
        this.courseRepository.count({ where: { isPublished: true } }),
        this.batchRepository.count(),
        this.quizRepository.count(),
        this.userRepository.count({ where: { isActive: true } }),
        this.userRepository.find({ 
          order: { createdAt: 'DESC' }, 
          take: 5,
          select: ['id', 'name', 'email', 'role', 'createdAt']
        }),
        this.batchRepository
          .createQueryBuilder('batch')
          .where('batch.startDate <= :now AND batch.endDate >= :now', { now })
          .getCount(),
        this.certificateRepository
          .createQueryBuilder('certificate')
          .where('certificate.createdAt >= :thirtyDaysAgo', { thirtyDaysAgo })
          .getCount()
      ])
      
      // Generate recent activity data
      const recentActivity = [
        {
          id: '1',
          type: 'user',
          description: `${recentUsers[0]?.name || 'New user'} registered`,
          timestamp: recentUsers[0]?.createdAt?.toISOString() || now.toISOString(),
          user: 'System'
        },
        {
          id: '2', 
          type: 'batch',
          description: `${activeBatches} batches are currently active`,
          timestamp: new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString(),
          user: 'System'
        },
        {
          id: '3',
          type: 'certificate',
          description: `${completedCertificates} certificates issued this month`,
          timestamp: new Date(now.getTime() - 4 * 60 * 60 * 1000).toISOString(),
          user: 'System'
        }
      ]
      
      return {
        totalUsers,
        totalCourses,
        totalBatches,
        totalAssessments,
        activeUsers,
        activeBatches,
        completedCertificates,
        recentActivity
      }
    } catch (error) {
      console.error('Error fetching dashboard stats:', error)
      // Return fallback data in case of error
      return {
        totalUsers: 0,
        totalCourses: 0,
        totalBatches: 0,
        totalAssessments: 0,
        activeUsers: 0,
        activeBatches: 0,
        completedCertificates: 0,
        recentActivity: []
      }
    }
  }

  // Public method for landing page stats - no authentication required
  async getPublicStats(): Promise<{
    totalUsers: number;
    totalCourses: number;
    totalBatches: number;
    activeUsers: number;
    activeBatches: number;
    completedCertificates: number;
  }> {
    const now = new Date()
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    
    try {
      const [totalUsers, totalCourses, totalBatches, activeUsers, activeBatches, completedCertificates] = await Promise.all([
        this.userRepository.count(),
        this.courseRepository.count({ where: { isPublished: true } }),
        this.batchRepository.count(),
        this.userRepository.count({ where: { isActive: true } }),
        this.batchRepository
          .createQueryBuilder('batch')
          .where('batch.startDate <= :now AND batch.endDate >= :now', { now })
          .getCount(),
        this.certificateRepository
          .createQueryBuilder('certificate')
          .where('certificate.createdAt >= :thirtyDaysAgo', { thirtyDaysAgo })
          .getCount()
      ])
      
      return {
        totalUsers,
        totalCourses,
        totalBatches,
        activeUsers,
        activeBatches,
        completedCertificates
      }
    } catch (error) {
      console.error('Error fetching public stats:', error)
      // Return zero stats instead of fake data in case of error
      return {
        totalUsers: 0,
        totalCourses: 0,
        totalBatches: 0,
        activeUsers: 0,
        activeBatches: 0,
        completedCertificates: 0
      }
    }
  }
}