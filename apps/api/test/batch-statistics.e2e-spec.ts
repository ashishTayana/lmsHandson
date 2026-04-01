import { INestApplication } from '@nestjs/common'
import * as request from 'supertest'
import { Batch, Course, User, Enrollment } from '@orion/db'
import { UserRole, BatchStatus, EnrollmentStatus } from '@orion/types'
import {
  setupTestApp,
  teardownTestApp,
  createTestUser,
  createTestAdmin,
  createTestCourse,
  createTestBatch,
  createTestEnrollment,
  createAuthenticatedAdmin,
  expectValidBatchResponse,
  expectValidPaginatedResponse,
  cleanupDatabase
} from './utils/test-helpers'

describe('Batch Statistics & Filtering E2E Tests', () => {
  let app: INestApplication
  let adminAuth: any

  beforeAll(async () => {
    app = await setupTestApp()
  })

  afterAll(async () => {
    await teardownTestApp()
  })

  beforeEach(async () => {
    await cleanupDatabase()
    adminAuth = await createAuthenticatedAdmin()
  })

  describe('Batch Statistics', () => {
    describe('GET /batches/stats - Basic Statistics', () => {
      it('should return zero statistics when no batches exist', async () => {
        const response = await adminAuth.request
          .get('/batches/stats')
          .expect(200)

        expect(response.body).toEqual({
          totalBatches: 0,
          activeBatches: 0,
          upcomingBatches: 0,
          completedBatches: 0,
          totalStudents: 0
        })
      })

      it('should calculate statistics correctly with various batch statuses', async () => {
        const course1 = await createTestCourse()
        const course2 = await createTestCourse()
        
        // Create batches with different statuses
        const activeBatch = await createTestBatch(course1.id, {
          name: 'Active Batch',
          startDate: new Date('2024-01-01'),
          endDate: new Date('2024-12-31')
        })

        const upcomingBatch = await createTestBatch(course1.id, {
          name: 'Upcoming Batch',
          startDate: new Date('2025-01-01'),
          endDate: new Date('2025-12-31')
        })

        const completedBatch = await createTestBatch(course2.id, {
          name: 'Completed Batch',
          startDate: new Date('2023-01-01'),
          endDate: new Date('2023-12-31')
        })

        // Create another upcoming batch to test multiple counts
        await createTestBatch(course2.id, {
          name: 'Another Upcoming Batch',
          startDate: new Date('2025-06-01'),
          endDate: new Date('2025-12-31')
        })

        const response = await adminAuth.request
          .get('/batches/stats')
          .expect(200)

        expect(response.body.totalBatches).toBe(4)
        expect(response.body.activeBatches).toBe(1)
        expect(response.body.upcomingBatches).toBe(2)
        expect(response.body.completedBatches).toBe(1)
      })

      it('should calculate total students correctly', async () => {
        const course = await createTestCourse()
        const batch1 = await createTestBatch(course.id, {
          name: 'Batch 1',
          startDate: new Date('2024-01-01'),
          endDate: new Date('2024-12-31')
        })
        
        const batch2 = await createTestBatch(course.id, {
          name: 'Batch 2',
          startDate: new Date('2024-01-01'),
          endDate: new Date('2024-12-31')
        })

        // Create learners and enrollments
        const learner1 = await createTestUser({ name: 'Learner 1' })
        const learner2 = await createTestUser({ name: 'Learner 2' })
        const learner3 = await createTestUser({ name: 'Learner 3' })
        
        // Enroll learners in batches
        await createTestEnrollment(learner1.id, course.id, batch1.id)
        await createTestEnrollment(learner2.id, course.id, batch1.id)
        await createTestEnrollment(learner3.id, course.id, batch2.id)

        const response = await adminAuth.request
          .get('/batches/stats')
          .expect(200)

        expect(response.body.totalStudents).toBe(3)
      })

      it('should exclude inactive enrollments from student count', async () => {
        const course = await createTestCourse()
        const batch = await createTestBatch(course.id)
        
        const learner1 = await createTestUser({ name: 'Active Learner' })
        const learner2 = await createTestUser({ name: 'Inactive Learner' })
        
        // Create active and inactive enrollments
        await createTestEnrollment(learner1.id, course.id, batch.id, {
          status: EnrollmentStatus.ACTIVE
        })
        
        await createTestEnrollment(learner2.id, course.id, batch.id, {
          status: EnrollmentStatus.INACTIVE
        })

        const response = await adminAuth.request
          .get('/batches/stats')
          .expect(200)

        expect(response.body.totalStudents).toBe(1) // Only active enrollment counted
      })
    })
  })

  describe('Batch Filtering & Search', () => {
    let course1: Course
    let course2: Course
    let activeBatch: Batch
    let upcomingBatch: Batch
    let completedBatch: Batch

    beforeEach(async () => {
      course1 = await createTestCourse({ title: 'Web Development' })
      course2 = await createTestCourse({ title: 'Data Science' })

      activeBatch = await createTestBatch(course1.id, {
        name: 'Web Dev Active Batch',
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-12-31')
      })

      upcomingBatch = await createTestBatch(course1.id, {
        name: 'Web Dev Upcoming Batch',
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31')
      })

      completedBatch = await createTestBatch(course2.id, {
        name: 'Data Science Completed Batch',
        startDate: new Date('2023-01-01'),
        endDate: new Date('2023-12-31')
      })
    })

    describe('Status Filtering', () => {
      it('should filter batches by ACTIVE status', async () => {
        const response = await adminAuth.request
          .get(`/batches?status=${BatchStatus.ACTIVE}`)
          .expect(200)

        expectValidPaginatedResponse(response.body)
        expect(response.body.data).toHaveLength(1)
        expect(response.body.data[0].id).toBe(activeBatch.id)
        expect(response.body.data[0].status).toBe(BatchStatus.ACTIVE)
      })

      it('should filter batches by UPCOMING status', async () => {
        const response = await adminAuth.request
          .get(`/batches?status=${BatchStatus.UPCOMING}`)
          .expect(200)

        expect(response.body.data).toHaveLength(1)
        expect(response.body.data[0].id).toBe(upcomingBatch.id)
        expect(response.body.data[0].status).toBe(BatchStatus.UPCOMING)
      })

      it('should filter batches by COMPLETED status', async () => {
        const response = await adminAuth.request
          .get(`/batches?status=${BatchStatus.COMPLETED}`)
          .expect(200)

        expect(response.body.data).toHaveLength(1)
        expect(response.body.data[0].id).toBe(completedBatch.id)
        expect(response.body.data[0].status).toBe(BatchStatus.COMPLETED)
      })

      it('should return empty array for status with no matching batches', async () => {
        // Delete all batches and create only upcoming ones
        await cleanupDatabase()
        adminAuth = await createAuthenticatedAdmin()
        const course = await createTestCourse()
        await createTestBatch(course.id, {
          name: 'Only Upcoming',
          startDate: new Date('2025-01-01'),
          endDate: new Date('2025-12-31')
        })

        const response = await adminAuth.request
          .get(`/batches?status=${BatchStatus.ACTIVE}`)
          .expect(200)

        expect(response.body.data).toHaveLength(0)
        expect(response.body.total).toBe(0)
      })
    })

    describe('Course ID Filtering', () => {
      it('should filter batches by specific course ID', async () => {
        const response = await adminAuth.request
          .get(`/batches?courseId=${course1.id}`)
          .expect(200)

        expect(response.body.data).toHaveLength(2)
        response.body.data.forEach((batch: any) => {
          expect(batch.courseId).toBe(course1.id)
          expect(batch.course.id).toBe(course1.id)
        })
      })

      it('should return empty array for non-existent course ID', async () => {
        const nonExistentCourseId = '00000000-0000-4000-8000-000000000000'
        
        const response = await adminAuth.request
          .get(`/batches?courseId=${nonExistentCourseId}`)
          .expect(200)

        expect(response.body.data).toHaveLength(0)
        expect(response.body.total).toBe(0)
      })

      it('should validate UUID format for course ID filter', async () => {
        const response = await adminAuth.request
          .get('/batches?courseId=invalid-uuid')
          .expect(400)

        expect(response.body.message).toBeDefined()
      })
    })

    describe('Search Functionality', () => {
      it('should search batches by name (case insensitive)', async () => {
        const response = await adminAuth.request
          .get('/batches?search=web')
          .expect(200)

        expect(response.body.data).toHaveLength(2)
        response.body.data.forEach((batch: any) => {
          expect(batch.name.toLowerCase()).toContain('web')
        })
      })

      it('should search batches by partial name match', async () => {
        const response = await adminAuth.request
          .get('/batches?search=Active')
          .expect(200)

        expect(response.body.data).toHaveLength(1)
        expect(response.body.data[0].name).toContain('Active')
      })

      it('should return empty array for no matching search term', async () => {
        const response = await adminAuth.request
          .get('/batches?search=nonexistent')
          .expect(200)

        expect(response.body.data).toHaveLength(0)
        expect(response.body.total).toBe(0)
      })

      it('should handle empty search parameter', async () => {
        const response = await adminAuth.request
          .get('/batches?search=')
          .expect(200)

        // Should return all batches
        expect(response.body.data).toHaveLength(3)
      })

      it('should handle special characters in search', async () => {
        await createTestBatch(course1.id, {
          name: 'Batch with Special-Characters_2024',
          startDate: new Date('2024-06-01'),
          endDate: new Date('2024-12-31')
        })

        const response = await adminAuth.request
          .get('/batches?search=Special-Characters')
          .expect(200)

        expect(response.body.data).toHaveLength(1)
        expect(response.body.data[0].name).toContain('Special-Characters')
      })
    })

    describe('Combined Filtering', () => {
      it('should combine status and course ID filters', async () => {
        const response = await adminAuth.request
          .get(`/batches?status=${BatchStatus.UPCOMING}&courseId=${course1.id}`)
          .expect(200)

        expect(response.body.data).toHaveLength(1)
        expect(response.body.data[0].id).toBe(upcomingBatch.id)
        expect(response.body.data[0].status).toBe(BatchStatus.UPCOMING)
        expect(response.body.data[0].courseId).toBe(course1.id)
      })

      it('should combine search and status filters', async () => {
        const response = await adminAuth.request
          .get(`/batches?search=Web&status=${BatchStatus.ACTIVE}`)
          .expect(200)

        expect(response.body.data).toHaveLength(1)
        expect(response.body.data[0].id).toBe(activeBatch.id)
        expect(response.body.data[0].name).toContain('Web')
        expect(response.body.data[0].status).toBe(BatchStatus.ACTIVE)
      })

      it('should combine all filters (status, course, and search)', async () => {
        const response = await adminAuth.request
          .get(`/batches?status=${BatchStatus.UPCOMING}&courseId=${course1.id}&search=upcoming`)
          .expect(200)

        expect(response.body.data).toHaveLength(1)
        expect(response.body.data[0].id).toBe(upcomingBatch.id)
      })

      it('should return empty result when combined filters match nothing', async () => {
        const response = await adminAuth.request
          .get(`/batches?status=${BatchStatus.COMPLETED}&courseId=${course1.id}`)
          .expect(200)

        expect(response.body.data).toHaveLength(0)
        expect(response.body.total).toBe(0)
      })
    })

    describe('Pagination with Filtering', () => {
      beforeEach(async () => {
        // Create additional batches for pagination testing
        for (let i = 1; i <= 5; i++) {
          await createTestBatch(course1.id, {
            name: `Additional Batch ${i}`,
            startDate: new Date('2025-01-01'),
            endDate: new Date('2025-12-31')
          })
        }
      })

      it('should paginate filtered results correctly', async () => {
        const response = await adminAuth.request
          .get(`/batches?courseId=${course1.id}&page=1&limit=3`)
          .expect(200)

        expect(response.body.data).toHaveLength(3)
        expect(response.body.total).toBe(7) // 2 original + 5 additional for course1
        expect(response.body.page).toBe(1)
        expect(response.body.limit).toBe(3)
        expect(response.body.totalPages).toBe(3)
      })

      it('should handle pagination with search filter', async () => {
        const response = await adminAuth.request
          .get('/batches?search=Additional&page=2&limit=2')
          .expect(200)

        expect(response.body.data).toHaveLength(2)
        expect(response.body.page).toBe(2)
        expect(response.body.total).toBe(5)
        expect(response.body.totalPages).toBe(3)
      })
    })

    describe('Sorting and Ordering', () => {
      it('should sort batches by startDate in descending order by default', async () => {
        const response = await adminAuth.request
          .get('/batches')
          .expect(200)

        const batches = response.body.data
        expect(batches).toHaveLength(3)

        // Should be sorted by startDate DESC (most recent first)
        const startDates = batches.map((b: any) => new Date(b.startDate))
        for (let i = 0; i < startDates.length - 1; i++) {
          expect(startDates[i] >= startDates[i + 1]).toBe(true)
        }
      })

      it('should maintain consistent ordering with pagination', async () => {
        // Add more batches to test pagination ordering
        for (let i = 1; i <= 3; i++) {
          await createTestBatch(course1.id, {
            name: `Ordered Batch ${i}`,
            startDate: new Date(`2024-0${i}-01`),
            endDate: new Date(`2024-0${i + 3}-01`)
          })
        }

        const page1Response = await adminAuth.request
          .get('/batches?page=1&limit=2')
          .expect(200)

        const page2Response = await adminAuth.request
          .get('/batches?page=2&limit=2')
          .expect(200)

        // Verify no overlap between pages
        const page1Ids = page1Response.body.data.map((b: any) => b.id)
        const page2Ids = page2Response.body.data.map((b: any) => b.id)
        
        const intersection = page1Ids.filter((id: string) => page2Ids.includes(id))
        expect(intersection).toHaveLength(0)
      })
    })
  })

  describe('Performance and Load Testing', () => {
    it('should handle large number of batches efficiently', async () => {
      const course = await createTestCourse()
      
      // Create multiple batches
      const batchPromises = []
      for (let i = 1; i <= 50; i++) {
        batchPromises.push(createTestBatch(course.id, {
          name: `Performance Batch ${i}`,
          startDate: new Date('2024-01-01'),
          endDate: new Date('2024-12-31')
        }))
      }
      
      await Promise.all(batchPromises)

      const startTime = Date.now()
      const response = await adminAuth.request
        .get('/batches?limit=50')
        .expect(200)
      const endTime = Date.now()

      expect(response.body.data).toHaveLength(50)
      expect(endTime - startTime).toBeLessThan(5000) // Should complete within 5 seconds
    }, 10000) // Increase timeout for this test

    it('should handle concurrent requests to statistics endpoint', async () => {
      const course = await createTestCourse()
      await createTestBatch(course.id)

      const requests = []
      for (let i = 0; i < 10; i++) {
        requests.push(
          adminAuth.request.get('/batches/stats').expect(200)
        )
      }

      const responses = await Promise.all(requests)
      
      // All responses should be consistent
      const firstResponse = responses[0].body
      responses.forEach(response => {
        expect(response.body).toEqual(firstResponse)
      })
    })
  })
})