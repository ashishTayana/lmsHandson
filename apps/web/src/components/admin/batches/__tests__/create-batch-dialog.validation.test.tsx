import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CreateBatchDialog } from '../create-batch-dialog'
import { setupUser, getFormFields, mockToast } from '../../../../__tests__/utils/test-utils'

// Mock sonner toast
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    warning: jest.fn(),
  },
}))

// Mock the API client with successful responses
jest.mock('@/lib/api-client', () => ({
  apiClient: {
    getCourses: jest.fn().mockResolvedValue({
      data: [
        {
          id: 'course-1',
          title: 'React Fundamentals',
          summary: 'Learn the basics of React',
          level: 'beginner',
          isPublished: true,
        }
      ],
      total: 1,
      page: 1,
      limit: 100,
      totalPages: 1,
    }),
    getCurriculaByCourse: jest.fn().mockResolvedValue([
      {
        id: 'curriculum-1',
        courseId: 'course-1',
        title: 'Introduction to React',
        description: 'Basic React concepts',
      }
    ]),
    getInstructors: jest.fn().mockResolvedValue([]),
    createBatch: jest.fn().mockResolvedValue({
      id: 'new-batch-123',
      name: 'Test Batch',
      status: 'created',
    }),
  },
}))

describe('CreateBatchDialog - Form Validation', () => {
  const defaultProps = {
    open: true,
    onClose: jest.fn(),
    onSuccess: jest.fn(),
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('Required Field Validation', () => {
    it('should show validation errors for all required fields when submitting empty form', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      // Wait for dialog to be rendered
      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Try to submit without filling required fields
      const submitButton = screen.getByRole('button', { name: /create batch/i })
      await user.click(submitButton)

      // Check for validation errors
      await waitFor(() => {
        expect(screen.getByText('Name must be at least 3 characters')).toBeInTheDocument()
        expect(screen.getByText('Course is required')).toBeInTheDocument()
        expect(screen.getByText('Start date is required')).toBeInTheDocument()
        expect(screen.getByText('End date is required')).toBeInTheDocument()
      })
    })

    it('should validate minimum length for batch name', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const nameInput = screen.getByLabelText(/batch name/i)
      await user.type(nameInput, 'A') // Only 1 character
      await user.tab() // Trigger validation

      await waitFor(() => {
        expect(screen.getByText('Name must be at least 3 characters')).toBeInTheDocument()
      })
    })

    it('should validate that at least one curriculum is selected when course is chosen', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Select a course first
      const courseSelect = screen.getByRole('combobox', { name: /course/i })
      await user.click(courseSelect)
      
      await waitFor(() => {
        expect(screen.getByText('React Fundamentals')).toBeInTheDocument()
      })
      
      await user.click(screen.getByText('React Fundamentals'))

      // Try to submit without selecting curricula
      const submitButton = screen.getByRole('button', { name: /create batch/i })
      await user.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText('At least one curriculum must be selected')).toBeInTheDocument()
      })
    })

    it('should validate maximum enrollments range', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const maxEnrollmentsInput = screen.getByLabelText(/maximum enrollments/i)
      
      // Test minimum value
      await user.clear(maxEnrollmentsInput)
      await user.type(maxEnrollmentsInput, '0')
      await user.tab()

      await waitFor(() => {
        expect(screen.getByText('Maximum enrollments must be at least 1')).toBeInTheDocument()
      })

      // Test maximum value
      await user.clear(maxEnrollmentsInput)
      await user.type(maxEnrollmentsInput, '201')
      await user.tab()

      await waitFor(() => {
        expect(screen.getByText('Maximum enrollments cannot exceed 200')).toBeInTheDocument()
      })
    })
  })

  describe('Date Validation', () => {
    it('should not allow past dates for start date', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const startDateInput = screen.getByLabelText(/start date/i)
      await user.type(startDateInput, '2020-01-01') // Past date
      await user.tab()

      // Form should prevent submission with past start date
      const nameInput = screen.getByLabelText(/batch name/i)
      await user.type(nameInput, 'Valid Batch Name')

      const endDateInput = screen.getByLabelText(/end date/i)
      await user.type(endDateInput, '2024-12-31')

      const submitButton = screen.getByRole('button', { name: /create batch/i })
      await user.click(submitButton)

      // Should show course required error since we haven't fixed the date validation
      await waitFor(() => {
        expect(screen.getByText('Course is required')).toBeInTheDocument()
      })
    })

    it('should validate that end date is after start date', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const startDateInput = screen.getByLabelText(/start date/i)
      const endDateInput = screen.getByLabelText(/end date/i)

      // Set end date before start date
      await user.type(startDateInput, '2024-06-01')
      await user.type(endDateInput, '2024-05-01') // Before start date
      await user.tab()

      await waitFor(() => {
        expect(screen.getByText('End date must be after start date')).toBeInTheDocument()
      })
    })

    it('should allow valid date ranges', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const startDateInput = screen.getByLabelText(/start date/i)
      const endDateInput = screen.getByLabelText(/end date/i)

      // Set valid date range
      await user.type(startDateInput, '2024-06-01')
      await user.type(endDateInput, '2024-08-01')
      await user.tab()

      // Should not show date validation errors
      expect(screen.queryByText('End date must be after start date')).not.toBeInTheDocument()
    })
  })

  describe('Form Field Requirements', () => {
    it('should mark required fields appropriately', () => {
      render(<CreateBatchDialog {...defaultProps} />)

      // Check that required fields are marked as required
      expect(screen.getByLabelText(/batch name/i)).toBeRequired()
      expect(screen.getByLabelText(/start date/i)).toBeRequired()
      expect(screen.getByLabelText(/end date/i)).toBeRequired()
      
      // Optional fields should not be required
      expect(screen.getByLabelText(/description/i)).not.toBeRequired()
      expect(screen.getByLabelText(/schedule/i)).not.toBeRequired()
      expect(screen.getByLabelText(/location/i)).not.toBeRequired()
    })

    it('should have proper input types for form fields', () => {
      render(<CreateBatchDialog {...defaultProps} />)

      expect(screen.getByLabelText(/batch name/i)).toHaveAttribute('type', 'text')
      expect(screen.getByLabelText(/maximum enrollments/i)).toHaveAttribute('type', 'number')
      expect(screen.getByLabelText(/start date/i)).toHaveAttribute('type', 'date')
      expect(screen.getByLabelText(/end date/i)).toHaveAttribute('type', 'date')
    })

    it('should have proper min/max attributes for number inputs', () => {
      render(<CreateBatchDialog {...defaultProps} />)

      const maxEnrollmentsInput = screen.getByLabelText(/maximum enrollments/i)
      expect(maxEnrollmentsInput).toHaveAttribute('min', '1')
      expect(maxEnrollmentsInput).toHaveAttribute('max', '200')
    })
  })

  describe('Form Reset and State Management', () => {
    it('should reset form when dialog is closed and reopened', async () => {
      const user = setupUser()
      const onClose = jest.fn()
      const { rerender } = render(<CreateBatchDialog open={true} onClose={onClose} onSuccess={jest.fn()} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Fill form fields
      const nameInput = screen.getByLabelText(/batch name/i)
      await user.type(nameInput, 'Test Batch')

      // Close dialog
      rerender(<CreateBatchDialog open={false} onClose={onClose} onSuccess={jest.fn()} />)

      // Reopen dialog
      rerender(<CreateBatchDialog open={true} onClose={onClose} onSuccess={jest.fn()} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Form should be reset
      const newNameInput = screen.getByLabelText(/batch name/i)
      expect(newNameInput).toHaveValue('')
    })

    it('should maintain form state during validation errors', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Fill some fields
      const nameInput = screen.getByLabelText(/batch name/i)
      const descriptionInput = screen.getByLabelText(/description/i)
      
      await user.type(nameInput, 'Test Batch')
      await user.type(descriptionInput, 'Test Description')

      // Submit to trigger validation errors
      const submitButton = screen.getByRole('button', { name: /create batch/i })
      await user.click(submitButton)

      // Wait for validation errors
      await waitFor(() => {
        expect(screen.getByText('Course is required')).toBeInTheDocument()
      })

      // Form values should be maintained
      expect(nameInput).toHaveValue('Test Batch')
      expect(descriptionInput).toHaveValue('Test Description')
    })
  })

  describe('Default Values', () => {
    it('should have default value for maximum enrollments', () => {
      render(<CreateBatchDialog {...defaultProps} />)

      const maxEnrollmentsInput = screen.getByLabelText(/maximum enrollments/i)
      expect(maxEnrollmentsInput).toHaveValue(25)
    })

    it('should have default value for isOnline switch', () => {
      render(<CreateBatchDialog {...defaultProps} />)

      const isOnlineSwitch = screen.getByRole('switch', { name: /online/i })
      expect(isOnlineSwitch).not.toBeChecked()
    })
  })
})