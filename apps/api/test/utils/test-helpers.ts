import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { getRepositoryToken } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import * as request from 'supertest'
import { AppModule } from '../../src/app.module'
import { User, Course, Batch, Enrollment, Note } from '@orion/db'
import { UserRole, EnrollmentStatus } from '@orion/types'

// Test application instance
let app: INestApplication
let moduleFixture: TestingModule

// Test data repositories
let userRepository: Repository<User>
let courseRepository: Repository<Course>
let batchRepository: Repository<Batch>
let enrollmentRepository: Repository<Enrollment>
let noteRepository: Repository<Note>

export const setupTestApp = async (): Promise<INestApplication> => {
  if (app) return app

  moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  }).compile()

  app = moduleFixture.createNestApplication()
  
  // Get repository instances
  userRepository = moduleFixture.get<Repository<User>>(getRepositoryToken(User))
  courseRepository = moduleFixture.get<Repository<Course>>(getRepositoryToken(Course))
  batchRepository = moduleFixture.get<Repository<Batch>>(getRepositoryToken(Batch))
  enrollmentRepository = moduleFixture.get<Repository<Enrollment>>(getRepositoryToken(Enrollment))
  noteRepository = moduleFixture.get<Repository<Note>>(getRepositoryToken(Note))

  await app.init()
  return app
}

export const teardownTestApp = async (): Promise<void> => {
  if (app) {
    await app.close()
  }
  if (moduleFixture) {
    await moduleFixture.close()
  }
}

// Test data factory functions
export const createTestUser = async (overrides: Partial<User> = {}): Promise<User> => {
  const userData = {
    id: 'test-user-' + Math.random().toString(36).substr(2, 9),
    name: 'Test User',
    email: `test-${Math.random().toString(36).substr(2, 5)}@example.com`,
    password: 'hashedpassword123',
    role: UserRole.LEARNER,
    isActive: true,
    isVerified: true,
    ...overrides
  }
  
  return await userRepository.save(userData)
}

export const createTestAdmin = async (overrides: Partial<User> = {}): Promise<User> => {
  return await createTestUser({
    role: UserRole.ADMIN,
    name: 'Test Admin',
    email: `admin-${Math.random().toString(36).substr(2, 5)}@example.com`,
    ...overrides
  })
}

export const createTestCourse = async (overrides: Partial<Course> = {}): Promise<Course> => {
  const courseData = {
    id: 'test-course-' + Math.random().toString(36).substr(2, 9),
    title: 'Test Course',
    description: 'A test course for testing purposes',
    code: 'TEST-' + Math.random().toString(36).substr(2, 4).toUpperCase(),
    level: 'beginner',
    isPublished: true,
    duration: 40,
    ...overrides
  }
  
  return await courseRepository.save(courseData)
}

export const createTestBatch = async (courseId?: string, overrides: Partial<Batch> = {}): Promise<Batch> => {
  let course = null
  if (courseId) {
    course = await courseRepository.findOne({ where: { id: courseId } })
  }
  if (!course) {
    course = await createTestCourse()
  }
  
  const now = new Date()
  const startDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) // 7 days from now
  const endDate = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000) // 60 days from now
  
  const batchData = {
    id: 'test-batch-' + Math.random().toString(36).substr(2, 9),
    name: 'Test Batch ' + Math.random().toString(36).substr(2, 4),
    description: 'Test batch for testing purposes',
    startDate,
    endDate,
    courseId: course.id,
    maxEnrollments: 25,
    isOnline: false,
    curriculumIds: [],
    ...overrides
  }
  
  return await batchRepository.save(batchData)
}

export const createTestEnrollment = async (
  userId?: string, 
  courseId?: string, 
  batchId?: string,
  overrides: Partial<Enrollment> = {}
): Promise<Enrollment> => {
  let user = null
  let course = null
  let batch = null
  
  if (userId) {
    user = await userRepository.findOne({ where: { id: userId } })
  }
  if (!user) {
    user = await createTestUser()
  }
  
  if (courseId) {
    course = await courseRepository.findOne({ where: { id: courseId } })
  }
  if (!course) {
    course = await createTestCourse()
  }
  
  if (batchId) {
    batch = await batchRepository.findOne({ where: { id: batchId } })
  }
  
  const enrollmentData = {
    id: 'test-enrollment-' + Math.random().toString(36).substr(2, 9),
    userId: user.id,
    courseId: course.id,
    batchId: batch?.id || null,
    status: EnrollmentStatus.ACTIVE,
    progressPct: 0,
    ...overrides
  }
  
  return await enrollmentRepository.save(enrollmentData)
}

// JWT Token Generation for Testing
export const generateTestJWT = (user: User): string => {
  // Simple JWT mock for testing - in real implementation this would use proper JWT signing
  const payload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    name: user.name
  }
  
  // For testing, we'll use a simple base64 encoded payload
  // In real implementation, this should be properly signed JWT
  return 'Bearer ' + Buffer.from(JSON.stringify(payload)).toString('base64')
}

// Authentication helpers
export const authenticatedRequest = (token: string) => {
  return request(app.getHttpServer()).set('Authorization', token)
}

export const createAuthenticatedAdmin = async () => {
  const admin = await createTestAdmin()
  const token = generateTestJWT(admin)
  return { admin, token, request: authenticatedRequest(token) }
}

export const createAuthenticatedLearner = async () => {
  const learner = await createTestUser()
  const token = generateTestJWT(learner)
  return { learner, token, request: authenticatedRequest(token) }
}

// Database cleanup helpers
export const cleanupDatabase = async (): Promise<void> => {
  if (enrollmentRepository) {
    await enrollmentRepository.clear()
  }
  if (noteRepository) {
    await noteRepository.clear()
  }
  if (batchRepository) {
    await batchRepository.clear()
  }
  if (courseRepository) {
    await courseRepository.clear()
  }
  if (userRepository) {
    await userRepository.clear()
  }
}

// Response assertion helpers
export const expectValidBatchResponse = (batch: any) => {
  expect(batch).toHaveProperty('id')
  expect(batch).toHaveProperty('name')
  expect(batch).toHaveProperty('startDate')
  expect(batch).toHaveProperty('endDate')
  expect(batch).toHaveProperty('courseId')
  expect(batch).toHaveProperty('enrollmentCount')
  expect(batch).toHaveProperty('status')
  expect(batch).toHaveProperty('createdAt')
  expect(batch).toHaveProperty('updatedAt')
  
  if (batch.course) {
    expect(batch.course).toHaveProperty('id')
    expect(batch.course).toHaveProperty('title')
    expect(batch.course).toHaveProperty('slug')
    expect(batch.course).toHaveProperty('isPublished')
  }
}

export const expectValidPaginatedResponse = (response: any) => {
  expect(response).toHaveProperty('data')
  expect(response).toHaveProperty('total')
  expect(response).toHaveProperty('page')
  expect(response).toHaveProperty('limit')
  expect(response).toHaveProperty('totalPages')
  expect(Array.isArray(response.data)).toBe(true)
}
