import { INestApplication } from '@nestjs/common'
import * as request from 'supertest'
import { Repository } from 'typeorm'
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
  createAuthenticatedLearner,
  generateTestJWT,
  expectValidBatchResponse,
  expectValidPaginatedResponse,
  cleanupDatabase
} from './utils/test-helpers'

describe('Batches E2E Tests', () => {
  let app: INestApplication

  beforeAll(async () => {
    app = await setupTestApp()
  })

  afterAll(async () => {
    await teardownTestApp()
  })

  beforeEach(async () => {
    await cleanupDatabase()
  })

  describe('Authentication & Authorization', () => {
    it('should require authentication for all batch endpoints', async () => {
      const endpoints = [
        { method: 'get', path: '/batches' },
        { method: 'post', path: '/batches' },
        { method: 'get', path: '/batches/stats' },
        { method: 'get', path: '/batches/test-id' },
        { method: 'patch', path: '/batches/test-id' },
        { method: 'delete', path: '/batches/test-id' },
        { method: 'get', path: '/batches/test-id/enrollments' },
        { method: 'post', path: '/batches/test-id/enrollments' },
        { method: 'delete', path: '/batches/test-id/enrollments/test-enrollment-id' }
      ]

      for (const endpoint of endpoints) {
        const response = await request(app.getHttpServer())
          [endpoint.method](endpoint.path)
        
        expect(response.status).toBe(401)
      }
    })

    it('should require admin role for batch operations', async () => {
      const { request: learnerRequest } = await createAuthenticatedLearner()
      
      const endpoints = [
        { method: 'get', path: '/batches' },
        { method: 'post', path: '/batches' },
        { method: 'get', path: '/batches/stats' }
      ]

      for (const endpoint of endpoints) {
        const response = await learnerRequest[endpoint.method](endpoint.path)
        expect(response.status).toBe(403)
      }
    })

    it('should allow admin access to batch operations', async () => {
      const { request: adminRequest } = await createAuthenticatedAdmin()
      
      const response = await adminRequest.get('/batches')
      expect(response.status).not.toBe(401)
      expect(response.status).not.toBe(403)
    })
  })

  describe('Batch CRUD Operations', () => {
    let adminAuth: any
    let testCourse: Course

    beforeEach(async () => {
      adminAuth = await createAuthenticatedAdmin()
      testCourse = await createTestCourse()
    })

    describe('POST /batches - Create Batch', () => {
      it('should create a new batch successfully', async () => {
        const batchData = {
          name: 'Spring 2024 Batch',
          description: 'Spring semester batch',
          courseId: testCourse.id,
          curriculumIds: ['curriculum-1', 'curriculum-2'],
          startDate: '2024-03-01',
          endDate: '2024-05-31',
          maxEnrollments: 30,
          location: 'Main Campus',
          schedule: 'Mon-Wed-Fri 10:00-12:00',
          isOnline: false
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(201)

        expectValidBatchResponse(response.body)
        expect(response.body.name).toBe(batchData.name)
        expect(response.body.description).toBe(batchData.description)
        expect(response.body.courseId).toBe(testCourse.id)
        expect(response.body.enrollmentCount).toBe(0)
        expect(response.body.status).toBe(BatchStatus.UPCOMING)
        expect(response.body.course).toBeDefined()
        expect(response.body.course.id).toBe(testCourse.id)
        expect(response.body.course.title).toBe(testCourse.title)
      })

      it('should validate required fields', async () => {
        const invalidData = {
          description: 'Missing required fields'
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(invalidData)
          .expect(400)

        expect(response.body.message).toBeDefined()
      })

      it('should validate date range (end date must be after start date)', async () => {
        const invalidDateData = {
          name: 'Invalid Date Batch',
          courseId: testCourse.id,
          curriculumIds: ['curriculum-1'],
          startDate: '2024-05-31',
          endDate: '2024-03-01' // End date before start date
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(invalidDateData)
          .expect(400)

        expect(response.body.message).toContain('after')
      })

      it('should validate course exists', async () => {
        const invalidCourseData = {
          name: 'Test Batch',
          courseId: 'non-existent-course-id',
          curriculumIds: ['curriculum-1'],
          startDate: '2024-03-01',
          endDate: '2024-05-31'
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(invalidCourseData)
          .expect(404)

        expect(response.body.message).toContain('Course')
        expect(response.body.message).toContain('not found')
      })

      it('should prevent duplicate batch names for same course', async () => {
        const batchData = {
          name: 'Duplicate Batch Name',
          courseId: testCourse.id,
          curriculumIds: ['curriculum-1'],
          startDate: '2024-03-01',
          endDate: '2024-05-31'
        }

        // Create first batch
        await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(201)

        // Try to create second batch with same name and course
        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(409)

        expect(response.body.message).toContain('already exists')
      })
    })

    describe('GET /batches - List Batches', () => {
      let testBatch1: Batch
      let testBatch2: Batch
      let testCourse2: Course

      beforeEach(async () => {
        testCourse2 = await createTestCourse()
        testBatch1 = await createTestBatch(testCourse.id, {
          name: 'Active Batch',
          startDate: new Date('2024-01-01'),
          endDate: new Date('2024-12-31')
        })
        testBatch2 = await createTestBatch(testCourse2.id, {
          name: 'Upcoming Batch'
        })
      })

      it('should return paginated list of batches', async () => {
        const response = await adminAuth.request
          .get('/batches')
          .expect(200)

        expectValidPaginatedResponse(response.body)
        expect(response.body.data).toHaveLength(2)
        
        response.body.data.forEach((batch: any) => {
          expectValidBatchResponse(batch)
        })
      })

      it('should support filtering by course ID', async () => {
        const response = await adminAuth.request
          .get(`/batches?courseId=${testCourse.id}`)
          .expect(200)

        expect(response.body.data).toHaveLength(1)
        expect(response.body.data[0].courseId).toBe(testCourse.id)
      })

      it('should support filtering by status', async () => {
        const response = await adminAuth.request
          .get(`/batches?status=${BatchStatus.ACTIVE}`)
          .expect(200)

        expect(response.body.data).toHaveLength(1)
        expect(response.body.data[0].status).toBe(BatchStatus.ACTIVE)
      })

      it('should support search by name', async () => {
        const response = await adminAuth.request
          .get('/batches?search=Active')
          .expect(200)

        expect(response.body.data).toHaveLength(1)
        expect(response.body.data[0].name).toContain('Active')
      })

      it('should support pagination', async () => {
        const response = await adminAuth.request
          .get('/batches?page=1&limit=1')
          .expect(200)

        expect(response.body.data).toHaveLength(1)
        expect(response.body.total).toBe(2)
        expect(response.body.totalPages).toBe(2)
        expect(response.body.page).toBe(1)
        expect(response.body.limit).toBe(1)
      })
    })

    describe('GET /batches/stats - Batch Statistics', () => {
      beforeEach(async () => {
        // Create batches with different statuses
        await createTestBatch(testCourse.id, {
          name: 'Active Batch',
          startDate: new Date('2024-01-01'),
          endDate: new Date('2024-12-31')
        })
        
        await createTestBatch(testCourse.id, {
          name: 'Upcoming Batch',
          startDate: new Date('2025-01-01'),
          endDate: new Date('2025-12-31')
        })
        
        await createTestBatch(testCourse.id, {
          name: 'Completed Batch',
          startDate: new Date('2023-01-01'),
          endDate: new Date('2023-12-31')
        })
      })

      it('should return batch statistics', async () => {
        const response = await adminAuth.request
          .get('/batches/stats')
          .expect(200)

        expect(response.body).toHaveProperty('totalBatches')
        expect(response.body).toHaveProperty('activeBatches')
        expect(response.body).toHaveProperty('upcomingBatches')
        expect(response.body).toHaveProperty('completedBatches')
        expect(response.body).toHaveProperty('totalStudents')
        
        expect(response.body.totalBatches).toBe(3)
        expect(response.body.activeBatches).toBe(1)
        expect(response.body.upcomingBatches).toBe(1)
        expect(response.body.completedBatches).toBe(1)
      })
    })

    describe('GET /batches/:id - Get Batch by ID', () => {
      let testBatch: Batch

      beforeEach(async () => {
        testBatch = await createTestBatch(testCourse.id)
      })

      it('should return batch details', async () => {
        const response = await adminAuth.request
          .get(`/batches/${testBatch.id}`)
          .expect(200)

        expectValidBatchResponse(response.body)
        expect(response.body.id).toBe(testBatch.id)
        expect(response.body.name).toBe(testBatch.name)
      })

      it('should return 404 for non-existent batch', async () => {
        const response = await adminAuth.request
          .get('/batches/non-existent-id')
          .expect(404)

        expect(response.body.message).toContain('not found')
      })

      it('should include enrollments when requested', async () => {
        const learner = await createTestUser()
        await createTestEnrollment(learner.id, testCourse.id, testBatch.id)

        const response = await adminAuth.request
          .get(`/batches/${testBatch.id}?includeEnrollments=true`)
          .expect(200)

        expect(response.body).toHaveProperty('enrollments')
        expect(Array.isArray(response.body.enrollments)).toBe(true)
        expect(response.body.enrollments).toHaveLength(1)
        
        const enrollment = response.body.enrollments[0]
        expect(enrollment).toHaveProperty('id')
        expect(enrollment).toHaveProperty('userId')
        expect(enrollment).toHaveProperty('user')
        expect(enrollment).toHaveProperty('status')
        expect(enrollment).toHaveProperty('progressPct')
        expect(enrollment.user).toHaveProperty('name')
        expect(enrollment.user).toHaveProperty('email')
      })
    })

    describe('PATCH /batches/:id - Update Batch', () => {
      let testBatch: Batch

      beforeEach(async () => {
        testBatch = await createTestBatch(testCourse.id)
      })

      it('should update batch successfully', async () => {
        const updateData = {
          name: 'Updated Batch Name',
          description: 'Updated description',
          maxEnrollments: 40
        }

        const response = await adminAuth.request
          .patch(`/batches/${testBatch.id}`)
          .send(updateData)
          .expect(200)

        expectValidBatchResponse(response.body)
        expect(response.body.name).toBe(updateData.name)
        expect(response.body.description).toBe(updateData.description)
      })

      it('should validate date range when updating dates', async () => {
        const invalidUpdateData = {
          startDate: '2024-05-31',
          endDate: '2024-03-01'
        }

        const response = await adminAuth.request
          .patch(`/batches/${testBatch.id}`)
          .send(invalidUpdateData)
          .expect(400)

        expect(response.body.message).toContain('after')
      })

      it('should return 404 for non-existent batch', async () => {
        const response = await adminAuth.request
          .patch('/batches/non-existent-id')
          .send({ name: 'New Name' })
          .expect(404)

        expect(response.body.message).toContain('not found')
      })

      it('should prevent duplicate names within same course', async () => {
        const anotherBatch = await createTestBatch(testCourse.id, {
          name: 'Another Batch'
        })

        const response = await adminAuth.request
          .patch(`/batches/${testBatch.id}`)
          .send({ name: 'Another Batch' })
          .expect(409)

        expect(response.body.message).toContain('already exists')
      })
    })

    describe('DELETE /batches/:id - Delete Batch', () => {
      let testBatch: Batch

      beforeEach(async () => {
        testBatch = await createTestBatch(testCourse.id)
      })

      it('should delete batch successfully when no active enrollments', async () => {
        const response = await adminAuth.request
          .delete(`/batches/${testBatch.id}`)
          .expect(200)

        expect(response.body.message).toContain('deleted successfully')

        // Verify batch is deleted
        await adminAuth.request
          .get(`/batches/${testBatch.id}`)
          .expect(404)
      })

      it('should prevent deletion when active enrollments exist', async () => {
        const learner = await createTestUser()
        await createTestEnrollment(learner.id, testCourse.id, testBatch.id)

        const response = await adminAuth.request
          .delete(`/batches/${testBatch.id}`)
          .expect(409)

        expect(response.body.message).toContain('active enrollments')
      })

      it('should return 404 for non-existent batch', async () => {
        const response = await adminAuth.request
          .delete('/batches/non-existent-id')
          .expect(404)

        expect(response.body.message).toContain('not found')
      })
    })
  })
})