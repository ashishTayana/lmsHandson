import { INestApplication } from '@nestjs/common'
import * as request from 'supertest'
import {
  setupTestApp,
  teardownTestApp,
  cleanupDatabase,
  createAuthenticatedAdmin,
  createTestUser,
  generateTestJWT
} from './utils/test-helpers'
import { UserRole } from '@orion/types'

const buildAttachment = (suffix: string = '') => ({
  key: `notes/test-${suffix || 'file'}.png`,
  name: `file${suffix || ''}.png`,
  contentType: 'image/png',
  size: 1024,
  url: `https://example.com/file${suffix || ''}.png`
})

describe('Learner Notes API', () => {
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

  it('should allow admins to create and list learner notes', async () => {
    const { request: adminRequest, admin } = await createAuthenticatedAdmin()
    const learner = await createTestUser({ role: UserRole.LEARNER })

    const createPayload = {
      noteDescription: 'Initial learner assessment',
      attachments: [buildAttachment('one')]
    }

    const createResponse = await adminRequest
      .post(`/users/${learner.id}/notes`)
      .send(createPayload)
      .expect(201)

    expect(createResponse.body).toMatchObject({
      noteDescription: createPayload.noteDescription,
      learnerId: learner.id,
      createdById: admin.id,
    })
    expect(Array.isArray(createResponse.body.attachments)).toBe(true)
    expect(createResponse.body.attachments[0].key).toBe(createPayload.attachments[0].key)

    const listResponse = await adminRequest
      .get(`/users/${learner.id}/notes`)
      .expect(200)

    expect(listResponse.body.total).toBe(1)
    expect(listResponse.body.data[0].noteDescription).toBe(createPayload.noteDescription)
  })

  it('should support updating descriptions and attachments', async () => {
    const { request: adminRequest } = await createAuthenticatedAdmin()
    const learner = await createTestUser({ role: UserRole.LEARNER })

    const initialPayload = {
      noteDescription: 'Review learner onboarding',
      attachments: [buildAttachment('original')]
    }

    const created = await adminRequest
      .post(`/users/${learner.id}/notes`)
      .send(initialPayload)
      .expect(201)

    const noteId = created.body.id

    const updatePayload = {
      noteDescription: 'Updated notes after orientation',
      attachments: [buildAttachment('updated')]
    }

    const updateResponse = await adminRequest
      .patch(`/users/${learner.id}/notes/${noteId}`)
      .send(updatePayload)
      .expect(200)

    expect(updateResponse.body.noteDescription).toBe(updatePayload.noteDescription)
    expect(updateResponse.body.attachments).toHaveLength(1)
    expect(updateResponse.body.attachments[0].key).toBe(updatePayload.attachments[0].key)

    await adminRequest
      .delete(`/users/${learner.id}/notes/${noteId}`)
      .expect(200)

    const afterDelete = await adminRequest
      .get(`/users/${learner.id}/notes`)
      .expect(200)

    expect(afterDelete.body.total).toBe(0)
  })

  it('should reject non-admin users', async () => {
    const learnerAuthorSession = await createTestUser({ role: UserRole.LEARNER })
    const learnerTarget = await createTestUser({ role: UserRole.LEARNER })

    const token = generateTestJWT({
      ...learnerAuthorSession,
      role: UserRole.LEARNER,
    } as any)

    const response = await request(app.getHttpServer())
      .post(`/users/${learnerTarget.id}/notes`)
      .set('Authorization', token)
      .send({ noteDescription: 'Unauthorised note' })

    expect(response.status).toBe(403)
  })
})
