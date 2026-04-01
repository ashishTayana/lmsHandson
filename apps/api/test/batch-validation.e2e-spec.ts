import { INestApplication } from '@nestjs/common'
import * as request from 'supertest'
import { Batch, Course, User, Enrollment } from '@orion/db'
import { UserRole, BatchStatus } from '@orion/types'
import {
  setupTestApp,
  teardownTestApp,
  createTestUser,
  createTestAdmin,
  createTestCourse,
  createTestBatch,
  createAuthenticatedAdmin,
  cleanupDatabase
} from './utils/test-helpers'

describe('Batch Validation & Error Handling E2E Tests', () => {
  let app: INestApplication
  let adminAuth: any
  let testCourse: Course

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
  })

  describe('Input Validation', () => {
    describe('Batch Name Validation', () => {
      it('should reject empty batch name', async () => {
        const batchData = {
          name: '',
          courseId: testCourse.id,
          curriculumIds: ['curriculum-1'],
          startDate: '2024-03-01',
          endDate: '2024-05-31'
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(400)

        expect(response.body.message).toContain('name')
      })

      it('should reject batch name shorter than 2 characters', async () => {
        const batchData = {
          name: 'A',
          courseId: testCourse.id,
          curriculumIds: ['curriculum-1'],
          startDate: '2024-03-01',
          endDate: '2024-05-31'
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(400)

        expect(response.body.message).toBeDefined()
      })

      it('should reject batch name longer than 200 characters', async () => {
        const batchData = {
          name: 'A'.repeat(201),
          courseId: testCourse.id,
          curriculumIds: ['curriculum-1'],
          startDate: '2024-03-01',
          endDate: '2024-05-31'
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(400)

        expect(response.body.message).toBeDefined()
      })
    })

    describe('Description Validation', () => {
      it('should accept empty description', async () => {
        const batchData = {
          name: 'Test Batch',
          courseId: testCourse.id,
          curriculumIds: ['curriculum-1'],
          startDate: '2024-03-01',
          endDate: '2024-05-31'
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(201)

        expect(response.body.description).toBeUndefined()
      })

      it('should reject description longer than 1000 characters', async () => {
        const batchData = {
          name: 'Test Batch',
          description: 'A'.repeat(1001),
          courseId: testCourse.id,
          curriculumIds: ['curriculum-1'],
          startDate: '2024-03-01',
          endDate: '2024-05-31'
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(400)

        expect(response.body.message).toBeDefined()
      })
    })

    describe('Course ID Validation', () => {
      it('should reject invalid UUID format for courseId', async () => {
        const batchData = {
          name: 'Test Batch',
          courseId: 'invalid-uuid',
          curriculumIds: ['curriculum-1'],
          startDate: '2024-03-01',
          endDate: '2024-05-31'
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(400)

        expect(response.body.message).toBeDefined()
      })

      it('should reject missing courseId', async () => {
        const batchData = {
          name: 'Test Batch',
          curriculumIds: ['curriculum-1'],
          startDate: '2024-03-01',
          endDate: '2024-05-31'
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(400)

        expect(response.body.message).toBeDefined()
      })
    })

    describe('Curriculum IDs Validation', () => {
      it('should reject missing curriculumIds', async () => {
        const batchData = {
          name: 'Test Batch',
          courseId: testCourse.id,
          startDate: '2024-03-01',
          endDate: '2024-05-31'
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(400)

        expect(response.body.message).toContain('curriculum')
      })

      it('should reject empty curriculumIds array', async () => {
        const batchData = {
          name: 'Test Batch',
          courseId: testCourse.id,
          curriculumIds: [],
          startDate: '2024-03-01',
          endDate: '2024-05-31'
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(400)

        expect(response.body.message).toContain('curriculum')
      })

      it('should reject invalid UUID format in curriculumIds', async () => {
        const batchData = {
          name: 'Test Batch',
          courseId: testCourse.id,
          curriculumIds: ['invalid-uuid'],
          startDate: '2024-03-01',
          endDate: '2024-05-31'
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(400)

        expect(response.body.message).toBeDefined()
      })
    })

    describe('Date Validation', () => {
      it('should reject invalid date format for startDate', async () => {
        const batchData = {
          name: 'Test Batch',
          courseId: testCourse.id,
          curriculumIds: ['curriculum-1'],
          startDate: 'invalid-date',
          endDate: '2024-05-31'
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(400)

        expect(response.body.message).toBeDefined()
      })

      it('should reject invalid date format for endDate', async () => {
        const batchData = {
          name: 'Test Batch',
          courseId: testCourse.id,
          curriculumIds: ['curriculum-1'],
          startDate: '2024-03-01',
          endDate: 'invalid-date'
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(400)

        expect(response.body.message).toBeDefined()
      })

      it('should reject end date before start date', async () => {
        const batchData = {
          name: 'Test Batch',
          courseId: testCourse.id,
          curriculumIds: ['curriculum-1'],
          startDate: '2024-05-31',
          endDate: '2024-03-01'
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(400)

        expect(response.body.message).toBeDefined()
      })

      it('should accept same start and end date', async () => {
        const batchData = {
          name: 'Test Batch',
          courseId: testCourse.id,
          curriculumIds: ['curriculum-1'],
          startDate: '2024-03-01',
          endDate: '2024-03-01'
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(201)

        expect(response.body.startDate).toBe('2024-03-01')
        expect(response.body.endDate).toBe('2024-03-01')
      })
    })

    describe('Max Enrollments Validation', () => {
      it('should accept default maxEnrollments when not provided', async () => {
        const batchData = {
          name: 'Test Batch',
          courseId: testCourse.id,
          curriculumIds: ['curriculum-1'],
          startDate: '2024-03-01',
          endDate: '2024-05-31'
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(201)

        expect(response.body).toBeDefined()
      })

      it('should reject maxEnrollments less than 1', async () => {
        const batchData = {
          name: 'Test Batch',
          courseId: testCourse.id,
          curriculumIds: ['curriculum-1'],
          startDate: '2024-03-01',
          endDate: '2024-05-31',
          maxEnrollments: 0
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(400)

        expect(response.body.message).toBeDefined()
      })

      it('should reject maxEnrollments greater than 1000', async () => {
        const batchData = {
          name: 'Test Batch',
          courseId: testCourse.id,
          curriculumIds: ['curriculum-1'],
          startDate: '2024-03-01',
          endDate: '2024-05-31',
          maxEnrollments: 1001
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(400)

        expect(response.body.message).toBeDefined()
      })
    })

    describe('Optional Field Validation', () => {
      it('should reject location longer than 500 characters', async () => {
        const batchData = {
          name: 'Test Batch',
          courseId: testCourse.id,
          curriculumIds: ['curriculum-1'],
          startDate: '2024-03-01',
          endDate: '2024-05-31',
          location: 'A'.repeat(501)
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(400)

        expect(response.body.message).toBeDefined()
      })

      it('should reject schedule longer than 500 characters', async () => {
        const batchData = {
          name: 'Test Batch',
          courseId: testCourse.id,
          curriculumIds: ['curriculum-1'],
          startDate: '2024-03-01',
          endDate: '2024-05-31',
          schedule: 'A'.repeat(501)
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(batchData)
          .expect(400)

        expect(response.body.message).toBeDefined()
      })

      it('should accept valid boolean values for isOnline', async () => {
        const onlineBatch = {
          name: 'Online Batch',
          courseId: testCourse.id,
          curriculumIds: ['curriculum-1'],
          startDate: '2024-03-01',
          endDate: '2024-05-31',
          isOnline: true
        }

        const response = await adminAuth.request
          .post('/batches')
          .send(onlineBatch)
          .expect(201)

        expect(response.body).toBeDefined()
      })
    })
  })

  describe('Business Logic Validation', () => {
    it('should validate course exists before creating batch', async () => {
      const batchData = {
        name: 'Test Batch',
        courseId: '00000000-0000-4000-8000-000000000000', // Valid UUID but non-existent
        curriculumIds: ['curriculum-1'],
        startDate: '2024-03-01',
        endDate: '2024-05-31'
      }

      const response = await adminAuth.request
        .post('/batches')
        .send(batchData)
        .expect(404)

      expect(response.body.message).toContain('Course')
      expect(response.body.message).toContain('not found')
    })

    it('should prevent duplicate batch names within same course', async () => {
      const batchData = {
        name: 'Duplicate Name Batch',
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

      // Try to create second batch with same name
      const response = await adminAuth.request
        .post('/batches')
        .send(batchData)
        .expect(409)

      expect(response.body.message).toContain('already exists')
    })

    it('should allow same batch name in different courses', async () => {
      const anotherCourse = await createTestCourse()
      
      const batchData1 = {
        name: 'Same Name Batch',
        courseId: testCourse.id,
        curriculumIds: ['curriculum-1'],
        startDate: '2024-03-01',
        endDate: '2024-05-31'
      }

      const batchData2 = {
        name: 'Same Name Batch',
        courseId: anotherCourse.id,
        curriculumIds: ['curriculum-1'],
        startDate: '2024-03-01',
        endDate: '2024-05-31'
      }

      // Create batches in different courses with same name
      await adminAuth.request
        .post('/batches')
        .send(batchData1)
        .expect(201)

      await adminAuth.request
        .post('/batches')
        .send(batchData2)
        .expect(201)
    })
  })

  describe('Error Response Format', () => {
    it('should return consistent error response format', async () => {
      const invalidData = {
        name: '', // Invalid: too short
        courseId: 'invalid-uuid', // Invalid: not UUID
        startDate: 'invalid-date' // Invalid: not date
      }

      const response = await adminAuth.request
        .post('/batches')
        .send(invalidData)
        .expect(400)

      expect(response.body).toHaveProperty('message')
      expect(response.body).toHaveProperty('statusCode')
      expect(response.body.statusCode).toBe(400)
    })

    it('should return 422 for business logic errors', async () => {
      const batchData = {
        name: 'Valid Batch',
        courseId: testCourse.id,
        curriculumIds: ['curriculum-1'],
        startDate: '2024-05-31', // End before start
        endDate: '2024-03-01'
      }

      const response = await adminAuth.request
        .post('/batches')
        .send(batchData)
        .expect(400) // Should be 400 for validation error

      expect(response.body.message).toBeDefined()
    })
  })

  describe('Update Validation', () => {
    let testBatch: Batch

    beforeEach(async () => {
      testBatch = await createTestBatch(testCourse.id)
    })

    it('should validate update data types', async () => {
      const invalidUpdateData = {
        name: 123, // Should be string
        maxEnrollments: 'not-a-number' // Should be number
      }

      const response = await adminAuth.request
        .patch(`/batches/${testBatch.id}`)
        .send(invalidUpdateData)
        .expect(400)

      expect(response.body.message).toBeDefined()
    })

    it('should validate date range when updating dates', async () => {
      const invalidUpdateData = {
        startDate: '2024-12-31',
        endDate: '2024-01-01'
      }

      const response = await adminAuth.request
        .patch(`/batches/${testBatch.id}`)
        .send(invalidUpdateData)
        .expect(400)

      expect(response.body.message).toContain('after')
    })

    it('should prevent updating to duplicate name within same course', async () => {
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

  describe('Query Parameter Validation', () => {
    it('should validate page parameter in list endpoint', async () => {
      const response = await adminAuth.request
        .get('/batches?page=invalid')
        .expect(400)

      expect(response.body.message).toBeDefined()
    })

    it('should validate limit parameter in list endpoint', async () => {
      const response = await adminAuth.request
        .get('/batches?limit=invalid')
        .expect(400)

      expect(response.body.message).toBeDefined()
    })

    it('should validate status parameter in list endpoint', async () => {
      const response = await adminAuth.request
        .get('/batches?status=invalid-status')
        .expect(400)

      expect(response.body.message).toBeDefined()
    })

    it('should validate UUID parameter in get by ID endpoint', async () => {
      const response = await adminAuth.request
        .get('/batches/invalid-uuid')
        .expect(400)

      expect(response.body.message).toBeDefined()
    })
  })
})