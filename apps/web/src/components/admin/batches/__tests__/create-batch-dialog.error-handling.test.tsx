import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CreateBatchDialog } from '../create-batch-dialog'
import { createApiMockScenarios } from '../../../__tests__/utils/mock-api'
import { setupUser, mockToast, getValidBatchData } from '../../../__tests__/utils/test-utils'

// Mock sonner toast
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    warning: jest.fn(),
  },
}))

describe('CreateBatchDialog - Error Handling', () => {
  const defaultProps = {
    open: true,
    onClose: jest.fn(),
    onSuccess: jest.fn(),
  }

  const mockApiScenarios = createApiMockScenarios()

  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('API Error Scenarios', () => {
    it('should handle course loading errors gracefully', async () => {
      // Mock API to return error for courses
      jest.doMock('@/lib/api-client', () => ({
        ...jest.requireActual('@/lib/api-client'),
        apiClient: mockApiScenarios.error,
      }))

      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Should show toast error for failed course loading
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Failed to load courses')
      })

      // Course dropdown should show no courses available
      const courseSelect = screen.getByRole('combobox', { name: /course/i })
      await userEvent.click(courseSelect)

      await waitFor(() => {
        expect(screen.getByText('No courses available')).toBeInTheDocument()
      })
    })

    it('should handle curricula loading errors gracefully', async () => {
      // Mock API to succeed for courses but fail for curricula
      const mixedApiMock = {
        ...mockApiScenarios.success,
        getCurriculaByCourse: mockApiScenarios.error.getCurriculaByCourse,
      }

      jest.doMock('@/lib/api-client', () => ({
        ...jest.requireActual('@/lib/api-client'),
        apiClient: mixedApiMock,
      }))

      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Select a course to trigger curricula loading
      const courseSelect = screen.getByRole('combobox', { name: /course/i })
      await user.click(courseSelect)
      await user.click(screen.getByText('React Fundamentals'))

      // Should show error toast for failed curricula loading
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Failed to load curricula')
      })

      // Should show no curricula available message
      await waitFor(() => {
        expect(screen.getByText('No curricula available for this course')).toBeInTheDocument()
      })
    })

    it('should handle instructor loading errors gracefully', async () => {
      // Mock API to fail for instructors
      const mixedApiMock = {
        ...mockApiScenarios.success,
        getInstructors: mockApiScenarios.error.getInstructors,
      }

      jest.doMock('@/lib/api-client', () => ({
        ...jest.requireActual('@/lib/api-client'),
        apiClient: mixedApiMock,
      }))

      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Should show error toast for failed instructor loading
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Failed to load instructors')
      })

      // Instructor dropdown should show no instructors available
      const instructorSelect = screen.getByRole('combobox', { name: /instructor/i })
      await userEvent.click(instructorSelect)

      await waitFor(() => {
        expect(screen.getByText('No instructors available')).toBeInTheDocument()
      })
    })

    it('should handle batch creation errors with proper error messages', async () => {
      // Mock API to fail batch creation
      jest.doMock('@/lib/api-client', () => ({
        ...jest.requireActual('@/lib/api-client'),
        apiClient: {
          ...mockApiScenarios.success,
          createBatch: mockApiScenarios.validationError.createBatch,
        },
      }))

      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Fill out valid form
      await user.type(screen.getByLabelText(/batch name/i), 'Test Batch')
      
      const courseSelect = screen.getByRole('combobox', { name: /course/i })
      await user.click(courseSelect)
      await user.click(screen.getByText('React Fundamentals'))

      await waitFor(() => {
        expect(screen.getByText('Introduction to React')).toBeInTheDocument()
      })
      await user.click(screen.getByText('Introduction to React'))

      await user.type(screen.getByLabelText(/start date/i), '2024-06-01')
      await user.type(screen.getByLabelText(/end date/i), '2024-08-01')

      // Submit form
      const submitButton = screen.getByRole('button', { name: /create batch/i })
      await user.click(submitButton)

      // Should show specific error message
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Validation failed: Name is required')
      })

      // Form should remain open and available for correction
      expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      expect(submitButton).not.toBeDisabled()
    })

    it('should handle network errors appropriately', async () => {
      // Mock API to return network errors
      jest.doMock('@/lib/api-client', () => ({
        ...jest.requireActual('@/lib/api-client'),
        apiClient: mockApiScenarios.networkError,
      }))

      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Should show network error messages for all failed requests
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Network error')
      }, { timeout: 3000 })
    })

    it('should handle server errors (500) gracefully', async () => {
      // Mock API to return server errors
      jest.doMock('@/lib/api-client', () => ({
        ...jest.requireActual('@/lib/api-client'),
        apiClient: mockApiScenarios.serverError,
      }))

      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Try to submit a form to trigger server error
      const submitButton = screen.getByRole('button', { name: /create batch/i })
      await user.click(submitButton)

      // Should eventually show server error (after validation errors)
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('HTTP 500: Internal Server Error')
      }, { timeout: 5000 })
    })
  })

  describe('Empty Data Scenarios', () => {
    it('should handle empty course list gracefully', async () => {
      // Mock API to return empty courses
      jest.doMock('@/lib/api-client', () => ({
        ...jest.requireActual('@/lib/api-client'),
        apiClient: mockApiScenarios.empty,
      }))

      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const courseSelect = screen.getByRole('combobox', { name: /course/i })
      await userEvent.click(courseSelect)

      // Should show appropriate message for empty state
      await waitFor(() => {
        expect(screen.getByText('No courses available')).toBeInTheDocument()
      })
    })

    it('should handle empty curricula list for selected course', async () => {
      // Mock API to return courses but empty curricula
      const mixedApiMock = {
        ...mockApiScenarios.success,
        getCurriculaByCourse: mockApiScenarios.empty.getCurriculaByCourse,
      }

      jest.doMock('@/lib/api-client', () => ({
        ...jest.requireActual('@/lib/api-client'),
        apiClient: mixedApiMock,
      }))

      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Select a course
      const courseSelect = screen.getByRole('combobox', { name: /course/i })
      await user.click(courseSelect)
      await user.click(screen.getByText('React Fundamentals'))

      // Should show empty curricula message
      await waitFor(() => {
        expect(screen.getByText('No curricula available for this course')).toBeInTheDocument()
      })
    })

    it('should handle empty instructor list gracefully', async () => {
      // Mock API to return empty instructors
      const mixedApiMock = {
        ...mockApiScenarios.success,
        getInstructors: mockApiScenarios.empty.getInstructors,
      }

      jest.doMock('@/lib/api-client', () => ({
        ...jest.requireActual('@/lib/api-client'),
        apiClient: mixedApiMock,
      }))

      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const instructorSelect = screen.getByRole('combobox', { name: /instructor/i })
      await userEvent.click(instructorSelect)

      // Should show appropriate message and still allow "No Instructor" option
      await waitFor(() => {
        expect(screen.getByText('No instructors available')).toBeInTheDocument()
        expect(screen.getByText('No Instructor')).toBeInTheDocument()
      })
    })
  })

  describe('Error Recovery', () => {
    it('should allow retry after API errors', async () => {
      // Start with error scenario
      const errorApiMock = mockApiScenarios.error
      jest.doMock('@/lib/api-client', () => ({
        ...jest.requireActual('@/lib/api-client'),
        apiClient: errorApiMock,
      }))

      const { rerender } = render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalled()
      })

      // Clear mocks and switch to success scenario
      jest.clearAllMocks()
      const successApiMock = mockApiScenarios.success
      jest.doMock('@/lib/api-client', () => ({
        ...jest.requireActual('@/lib/api-client'),
        apiClient: successApiMock,
      }))

      // Rerender component (simulating retry)
      rerender(<CreateBatchDialog {...defaultProps} />)

      // Should now load successfully
      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const courseSelect = screen.getByRole('combobox', { name: /course/i })
      await userEvent.click(courseSelect)

      await waitFor(() => {
        expect(screen.getByText('React Fundamentals')).toBeInTheDocument()
      })
    })

    it('should clear error states when dialog is closed and reopened', async () => {
      // Mock error scenario
      jest.doMock('@/lib/api-client', () => ({
        ...jest.requireActual('@/lib/api-client'),
        apiClient: mockApiScenarios.error,
      }))

      const { rerender } = render(<CreateBatchDialog open={true} onClose={jest.fn()} onSuccess={jest.fn()} />)

      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalled()
      })

      // Close dialog
      rerender(<CreateBatchDialog open={false} onClose={jest.fn()} onSuccess={jest.fn()} />)

      // Clear mocks and switch to success
      jest.clearAllMocks()
      jest.doMock('@/lib/api-client', () => ({
        ...jest.requireActual('@/lib/api-client'),
        apiClient: mockApiScenarios.success,
      }))

      // Reopen dialog
      rerender(<CreateBatchDialog open={true} onClose={jest.fn()} onSuccess={jest.fn()} />)

      // Should start fresh without previous error states
      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })
    })
  })

  describe('Error Message Display', () => {
    it('should display appropriate loading states during API calls', async () => {
      // Mock loading scenario
      jest.doMock('@/lib/api-client', () => ({
        ...jest.requireActual('@/lib/api-client'),
        apiClient: mockApiScenarios.loading,
      }))

      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Should show loading indicators
      expect(screen.getByText('Loading courses...')).toBeInTheDocument()
      expect(screen.getByText('Loading instructors...')).toBeInTheDocument()
    })

    it('should maintain form data when submission fails', async () => {
      // Mock submission failure
      jest.doMock('@/lib/api-client', () => ({
        ...jest.requireActual('@/lib/api-client'),
        apiClient: {
          ...mockApiScenarios.success,
          createBatch: mockApiScenarios.error.createBatch,
        },
      }))

      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Fill form
      const nameInput = screen.getByLabelText(/batch name/i)
      const descriptionInput = screen.getByLabelText(/description/i)
      
      await user.type(nameInput, 'Test Batch')
      await user.type(descriptionInput, 'Test Description')

      // Submit and fail
      const submitButton = screen.getByRole('button', { name: /create batch/i })
      await user.click(submitButton)

      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalled()
      })

      // Form data should be preserved
      expect(nameInput).toHaveValue('Test Batch')
      expect(descriptionInput).toHaveValue('Test Description')
    })
  })
})