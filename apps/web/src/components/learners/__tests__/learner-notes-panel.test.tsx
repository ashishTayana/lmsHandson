import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LearnerNotesPanel } from '../learner-notes-panel'
import { apiClient } from '@/lib/api-client'

jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}))

jest.mock('@/lib/api-client', () => {
  const actual = jest.requireActual('@/lib/api-client')
  return {
    ...actual,
    apiClient: {
      ...actual.apiClient,
      getLearnerNotes: jest.fn(),
      deleteLearnerNote: jest.fn(),
      createLearnerNote: jest.fn(),
      updateLearnerNote: jest.fn(),
      getGenericUploadUrl: jest.fn(),
    },
  }
})

describe('LearnerNotesPanel', () => {
  const learnerId = 'learner-123'
  const mockedApi = apiClient as jest.Mocked<typeof apiClient>

  beforeEach(() => {
    jest.clearAllMocks()
    mockedApi.getLearnerNotes.mockResolvedValue({
      data: [
        {
          id: 'note-1',
          learnerId,
          createdById: 'admin-1',
          createdByName: 'Alex Admin',
          noteDescription: 'Kick-off coaching session completed successfully.',
          attachments: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    })
  })

  it('renders fetched notes', async () => {
    render(<LearnerNotesPanel learnerId={learnerId} />)

    expect(screen.getByText(/loading notes/i)).toBeInTheDocument()

    await waitFor(() => {
      expect(mockedApi.getLearnerNotes).toHaveBeenCalledWith(learnerId, { page: 1, limit: 10 })
    })

    expect(screen.getByText(/Kick-off coaching session/i)).toBeInTheDocument()
    expect(screen.getByText(/Alex Admin/i)).toBeInTheDocument()
  })

  it('opens the add note dialog when clicking add note', async () => {
    render(<LearnerNotesPanel learnerId={learnerId} />)

    await waitFor(() => {
      expect(mockedApi.getLearnerNotes).toHaveBeenCalled()
    })

    await userEvent.click(screen.getByRole('button', { name: /add note/i }))

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText(/keep track of coaching conversations/i)).toBeInTheDocument()
  })
})
