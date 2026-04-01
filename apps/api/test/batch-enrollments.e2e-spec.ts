import { INestApplication } from '@nestjs/common'
import * as request from 'supertest'
import { Repository } from 'typeorm'
import { Batch, Course, User, Enrollment } from '@orion/db'
import { UserRole, EnrollmentStatus } from '@orion/types'
import {
  setupTestApp,
  teardownTestApp,
  createTestUser,
  createTestAdmin,
  createTestCourse,
  createTestBatch,
  createTestEnrollment,
  createAuthenticatedAdmin,
  generateTestJWT,
  cleanupDatabase
} from './utils/test-helpers'

describe('Batch Enrollments E2E Tests', () => {
  let app: INestApplication
  let adminAuth: any
  let testCourse: Course
  let testBatch: Batch

  beforeAll(async () => {
    app = await setupTestApp()
  })

  afterAll(async () => {
    await teardownTestApp()
  })

  beforeEach(async () => {
    await cleanupDatabase()
    adminAuth = await createAuthenticatedAdmin()
    testCourse = await createTestCourse()
    testBatch = await createTestBatch(testCourse.id, {
      maxEnrollments: 5 // Small capacity for testing
    })
  })

  describe('GET /batches/:id/enrollments - Get Batch Enrollments', () => {
    it('should return empty array when no enrollments exist', async () => {
      const response = await adminAuth.request
        .get(`/batches/${testBatch.id}/enrollments`)
        .expect(200)

      expect(Array.isArray(response.body)).toBe(true)
      expect(response.body).toHaveLength(0)
    })

    it('should return list of enrolled learners', async () => {
      const learner1 = await createTestUser({ name: 'John Doe', email: 'john@example.com' })
      const learner2 = await createTestUser({ name: 'Jane Smith', email: 'jane@example.com' })
      
      await createTestEnrollment(learner1.id, testCourse.id, testBatch.id)
      await createTestEnrollment(learner2.id, testCourse.id, testBatch.id)

      const response = await adminAuth.request
        .get(`/batches/${testBatch.id}/enrollments`)
        .expect(200)

      expect(response.body).toHaveLength(2)
      
      response.body.forEach((enrollment: any) => {
        expect(enrollment).toHaveProperty('id')
        expect(enrollment).toHaveProperty('userId')
        expect(enrollment).toHaveProperty('user')
        expect(enrollment).toHaveProperty('status')
        expect(enrollment).toHaveProperty('progressPct')
        expect(enrollment).toHaveProperty('createdAt')
        
        expect(enrollment.user).toHaveProperty('id')
        expect(enrollment.user).toHaveProperty('name')
        expect(enrollment.user).toHaveProperty('email')
        expect(enrollment.user).toHaveProperty('role')
      })

      const enrolledUsers = response.body.map((e: any) => e.user.email)
      expect(enrolledUsers).toContain('john@example.com')
      expect(enrolledUsers).toContain('jane@example.com')
    })

    it('should return 404 for non-existent batch', async () => {
      const response = await adminAuth.request
        .get('/batches/non-existent-id/enrollments')
        .expect(404)

      expect(response.body.message).toContain('not found')
    })
  })

  describe('POST /batches/:id/enrollments - Add Learners to Batch', () => {
    let learner1: User
    let learner2: User
    let learner3: User

    beforeEach(async () => {
      learner1 = await createTestUser({ name: 'Learner 1', email: 'learner1@example.com' })
      learner2 = await createTestUser({ name: 'Learner 2', email: 'learner2@example.com' })
      learner3 = await createTestUser({ name: 'Learner 3', email: 'learner3@example.com' })
    })

    it('should add learners to batch successfully', async () => {
      const enrollmentData = {
        userIds: [learner1.id, learner2.id]
      }

      const response = await adminAuth.request
        .post(`/batches/${testBatch.id}/enrollments`)
        .send(enrollmentData)
        .expect(201)

      expect(Array.isArray(response.body)).toBe(true)
      expect(response.body).toHaveLength(2)

      response.body.forEach((enrollment: any) => {
        expect(enrollment).toHaveProperty('id')
        expect(enrollment).toHaveProperty('userId')
        expect(enrollment).toHaveProperty('user')
        expect(enrollment).toHaveProperty('status')
        expect(enrollment.status).toBe(EnrollmentStatus.ACTIVE)
        expect(enrollment).toHaveProperty('progressPct')
        expect(enrollment.progressPct).toBe(0)
      })

      // Verify enrollments were created
      const batchEnrollments = await adminAuth.request
        .get(`/batches/${testBatch.id}/enrollments`)
        .expect(200)

      expect(batchEnrollments.body).toHaveLength(2)
    })

    it('should create new enrollment when user not enrolled in course', async () => {
      const enrollmentData = {
        userIds: [learner1.id]
      }

      const response = await adminAuth.request
        .post(`/batches/${testBatch.id}/enrollments`)
        .send(enrollmentData)
        .expect(201)

      expect(response.body).toHaveLength(1)
      expect(response.body[0].userId).toBe(learner1.id)
      expect(response.body[0].status).toBe(EnrollmentStatus.ACTIVE)
    })

    it('should update existing enrollment when user already enrolled in course', async () => {
      // Create existing enrollment without batch assignment
      await createTestEnrollment(learner1.id, testCourse.id, null, {
        status: EnrollmentStatus.INACTIVE
      })

      const enrollmentData = {
        userIds: [learner1.id]
      }

      const response = await adminAuth.request
        .post(`/batches/${testBatch.id}/enrollments`)
        .send(enrollmentData)
        .expect(201)

      expect(response.body).toHaveLength(1)
      expect(response.body[0].userId).toBe(learner1.id)
      expect(response.body[0].status).toBe(EnrollmentStatus.ACTIVE)
    })

    it('should respect batch capacity limits', async () => {
      // Fill up the batch to capacity (maxEnrollments = 5)
      const learners = []
      for (let i = 0; i < 5; i++) {
        const learner = await createTestUser({ 
          name: `Learner ${i}`, 
          email: `learner${i}@example.com` 
        })
        learners.push(learner)
      }

      // Add learners to fill capacity
      await adminAuth.request
        .post(`/batches/${testBatch.id}/enrollments`)
        .send({ userIds: learners.map(l => l.id) })
        .expect(201)

      // Try to add one more learner (should exceed capacity)
      const extraLearner = await createTestUser({ 
        name: 'Extra Learner', 
        email: 'extra@example.com' 
      })

      const response = await adminAuth.request
        .post(`/batches/${testBatch.id}/enrollments`)
        .send({ userIds: [extraLearner.id] })
        .expect(400)

      expect(response.body.message).toContain('exceed batch capacity')
    })

    it('should prevent enrolling user already assigned to another batch', async () => {
      const anotherBatch = await createTestBatch(testCourse.id)
      
      // Enroll learner in another batch
      await createTestEnrollment(learner1.id, testCourse.id, anotherBatch.id)

      const enrollmentData = {
        userIds: [learner1.id]
      }

      const response = await adminAuth.request
        .post(`/batches/${testBatch.id}/enrollments`)
        .send(enrollmentData)
        .expect(201)

      // Should still succeed but with error message in response
      expect(response.body).toHaveLength(0) // No successful enrollments
    })

    it('should validate user existence', async () => {
      const enrollmentData = {
        userIds: ['non-existent-user-id', learner1.id]
      }

      const response = await adminAuth.request
        .post(`/batches/${testBatch.id}/enrollments`)
        .send(enrollmentData)
        .expect(404)

      expect(response.body.message).toContain('not found')
    })

    it('should validate batch existence', async () => {
      const enrollmentData = {
        userIds: [learner1.id]
      }

      const response = await adminAuth.request
        .post('/batches/non-existent-id/enrollments')
        .send(enrollmentData)
        .expect(404)

      expect(response.body.message).toContain('Batch')
      expect(response.body.message).toContain('not found')
    })

    it('should validate request data format', async () => {
      const invalidData = {
        userIds: 'not-an-array'
      }

      const response = await adminAuth.request
        .post(`/batches/${testBatch.id}/enrollments`)
        .send(invalidData)
        .expect(400)

      expect(response.body.message).toBeDefined()
    })

    it('should validate UUID format for user IDs', async () => {
      const invalidData = {
        userIds: ['invalid-uuid-format']
      }

      const response = await adminAuth.request
        .post(`/batches/${testBatch.id}/enrollments`)
        .send(invalidData)
        .expect(400)

      expect(response.body.message).toBeDefined()
    })
  })

  describe('DELETE /batches/:id/enrollments/:enrollmentId - Remove Learner from Batch', () => {
    let learner: User
    let enrollment: Enrollment

    beforeEach(async () => {
      learner = await createTestUser()
      enrollment = await createTestEnrollment(learner.id, testCourse.id, testBatch.id)
    })

    it('should remove learner from batch successfully', async () => {
      const response = await adminAuth.request
        .delete(`/batches/${testBatch.id}/enrollments/${enrollment.id}`)
        .expect(200)

      expect(response.body.message).toContain('removed')

      // Verify learner is no longer in batch
      const batchEnrollments = await adminAuth.request
        .get(`/batches/${testBatch.id}/enrollments`)
        .expect(200)

      expect(batchEnrollments.body).toHaveLength(0)
    })

    it('should return 404 for non-existent batch', async () => {
      const response = await adminAuth.request
        .delete(`/batches/non-existent-id/enrollments/${enrollment.id}`)
        .expect(404)

      expect(response.body.message).toContain('Batch')
      expect(response.body.message).toContain('not found')
    })

    it('should return 404 for non-existent enrollment', async () => {
      const response = await adminAuth.request
        .delete(`/batches/${testBatch.id}/enrollments/non-existent-enrollment-id`)
        .expect(404)

      expect(response.body.message).toContain('Enrollment')
      expect(response.body.message).toContain('not found')
    })

    it('should return 404 for enrollment not in specified batch', async () => {
      const anotherBatch = await createTestBatch(testCourse.id)
      const anotherEnrollment = await createTestEnrollment(learner.id, testCourse.id, anotherBatch.id)

      const response = await adminAuth.request
        .delete(`/batches/${testBatch.id}/enrollments/${anotherEnrollment.id}`)
        .expect(404)

      expect(response.body.message).toContain('not found in this batch')
    })
  })

  describe('Edge Cases and Boundary Conditions', () => {
    it('should handle concurrent enrollment requests gracefully', async () => {
      const learners = []
      for (let i = 0; i < 3; i++) {
        learners.push(await createTestUser({ 
          name: `Concurrent Learner ${i}`, 
          email: `concurrent${i}@example.com` 
        }))
      }

      // Make concurrent requests
      const promises = learners.map(learner =>
        adminAuth.request
          .post(`/batches/${testBatch.id}/enrollments`)
          .send({ userIds: [learner.id] })
      )

      const responses = await Promise.all(promises)
      
      // All should succeed since we have capacity
      responses.forEach(response => {
        expect([200, 201]).toContain(response.status)
      })
    })

    it('should handle batch with no maximum enrollment limit', async () => {
      const unlimitedBatch = await createTestBatch(testCourse.id, {
        maxEnrollments: null // No limit
      })

      const learners = []
      for (let i = 0; i < 10; i++) {
        learners.push(await createTestUser({ 
          name: `Unlimited Learner ${i}`, 
          email: `unlimited${i}@example.com` 
        }))
      }

      const response = await adminAuth.request
        .post(`/batches/${unlimitedBatch.id}/enrollments`)
        .send({ userIds: learners.map(l => l.id) })
        .expect(201)

      expect(response.body).toHaveLength(10)
    })

    it('should maintain enrollment count consistency', async () => {
      const learners = []
      for (let i = 0; i < 3; i++) {
        learners.push(await createTestUser({ 
          name: `Count Learner ${i}`, 
          email: `count${i}@example.com` 
        }))
      }

      // Add learners
      await adminAuth.request
        .post(`/batches/${testBatch.id}/enrollments`)
        .send({ userIds: learners.map(l => l.id) })
        .expect(201)

      // Check batch details shows correct count
      const batchResponse = await adminAuth.request
        .get(`/batches/${testBatch.id}`)
        .expect(200)

      expect(batchResponse.body.enrollmentCount).toBe(3)

      // Remove one learner
      const enrollments = await adminAuth.request
        .get(`/batches/${testBatch.id}/enrollments`)
        .expect(200)

      await adminAuth.request
        .delete(`/batches/${testBatch.id}/enrollments/${enrollments.body[0].id}`)
        .expect(200)

      // Check count is updated
      const updatedBatchResponse = await adminAuth.request
        .get(`/batches/${testBatch.id}`)
        .expect(200)

      expect(updatedBatchResponse.body.enrollmentCount).toBe(2)
    })
  })
})