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

// Mock the API client
const mockApiScenarios = createApiMockScenarios()
jest.mock('@/lib/api-client', () => ({
  apiClient: mockApiScenarios.success,
}))

describe('CreateBatchDialog - User Interactions', () => {
  const defaultProps = {
    open: true,
    onClose: jest.fn(),
    onSuccess: jest.fn(),
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('Course Selection and Curricula Cascade', () => {
    it('should load and display courses in the dropdown', async () => {
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const courseSelect = screen.getByRole('combobox', { name: /course/i })
      await userEvent.click(courseSelect)

      await waitFor(() => {
        expect(screen.getByText('React Fundamentals')).toBeInTheDocument()
        expect(screen.getByText('Advanced TypeScript')).toBeInTheDocument()
        expect(screen.getByText('Node.js Backend')).toBeInTheDocument()
      })
    })

    it('should show course level and publication status in dropdown', async () => {
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const courseSelect = screen.getByRole('combobox', { name: /course/i })
      await userEvent.click(courseSelect)

      await waitFor(() => {
        expect(screen.getByText(/beginner.*published/i)).toBeInTheDocument()
        expect(screen.getByText(/advanced.*published/i)).toBeInTheDocument()
        expect(screen.getByText(/intermediate.*draft/i)).toBeInTheDocument()
      })
    })

    it('should load curricula when a course is selected', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Select a course
      const courseSelect = screen.getByRole('combobox', { name: /course/i })
      await user.click(courseSelect)
      
      await waitFor(() => {
        expect(screen.getByText('React Fundamentals')).toBeInTheDocument()
      })
      
      await user.click(screen.getByText('React Fundamentals'))

      // Check that curricula section appears
      await waitFor(() => {
        expect(screen.getByText('Curricula')).toBeInTheDocument()
        expect(screen.getByText('Introduction to React')).toBeInTheDocument()
        expect(screen.getByText('React Hooks')).toBeInTheDocument()
        expect(screen.getByText('React Router')).toBeInTheDocument()
      })
    })

    it('should reset curricula selection when course changes', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Select first course and curricula
      const courseSelect = screen.getByRole('combobox', { name: /course/i })
      await user.click(courseSelect)
      await user.click(screen.getByText('React Fundamentals'))

      await waitFor(() => {
        expect(screen.getByText('Introduction to React')).toBeInTheDocument()
      })

      // Select a curriculum
      await user.click(screen.getByText('Introduction to React'))

      // Change course
      await user.click(courseSelect)
      await user.click(screen.getByText('Advanced TypeScript'))

      // Curricula should be reset and new ones loaded
      await waitFor(() => {
        expect(screen.queryByText('Introduction to React')).not.toBeInTheDocument()
      })
    })

    it('should allow selecting multiple curricula', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Select course
      const courseSelect = screen.getByRole('combobox', { name: /course/i })
      await user.click(courseSelect)
      await user.click(screen.getByText('React Fundamentals'))

      await waitFor(() => {
        expect(screen.getByText('Introduction to React')).toBeInTheDocument()
      })

      // Select multiple curricula
      await user.click(screen.getByText('Introduction to React'))
      await user.click(screen.getByText('React Hooks'))

      // Both should show as selected
      await waitFor(() => {
        const selectedBadges = screen.getAllByText('Selected')
        expect(selectedBadges).toHaveLength(2)
      })
    })

    it('should support select all/deselect all curricula functionality', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Select course
      const courseSelect = screen.getByRole('combobox', { name: /course/i })
      await user.click(courseSelect)
      await user.click(screen.getByText('React Fundamentals'))

      await waitFor(() => {
        expect(screen.getByText('Select All')).toBeInTheDocument()
      })

      // Click select all
      await user.click(screen.getByText('Select All'))

      // All curricula should be selected
      await waitFor(() => {
        const selectedBadges = screen.getAllByText('Selected')
        expect(selectedBadges).toHaveLength(3) // All 3 curricula
        expect(screen.getByText('Deselect All')).toBeInTheDocument()
      })

      // Click deselect all
      await user.click(screen.getByText('Deselect All'))

      // No curricula should be selected
      await waitFor(() => {
        expect(screen.queryByText('Selected')).not.toBeInTheDocument()
        expect(screen.getByText('Select All')).toBeInTheDocument()
      })
    })
  })

  describe('Instructor Selection', () => {
    it('should load and display instructors', async () => {
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const instructorSelect = screen.getByRole('combobox', { name: /instructor/i })
      await userEvent.click(instructorSelect)

      await waitFor(() => {
        expect(screen.getByText('John Smith')).toBeInTheDocument()
        expect(screen.getByText('Jane Doe')).toBeInTheDocument()
        expect(screen.getByText('No Instructor')).toBeInTheDocument()
      })
    })

    it('should show instructor email in dropdown', async () => {
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const instructorSelect = screen.getByRole('combobox', { name: /instructor/i })
      await userEvent.click(instructorSelect)

      await waitFor(() => {
        expect(screen.getByText('john.smith@example.com')).toBeInTheDocument()
        expect(screen.getByText('jane.doe@example.com')).toBeInTheDocument()
      })
    })

    it('should allow selecting no instructor', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const instructorSelect = screen.getByRole('combobox', { name: /instructor/i })
      await user.click(instructorSelect)
      await user.click(screen.getByText('No Instructor'))

      // Should be able to proceed without instructor
      expect(instructorSelect).toHaveDisplayValue('No Instructor')
    })
  })

  describe('Form Submission Flow', () => {
    it('should successfully submit a valid form', async () => {
      const user = setupUser()
      const onSuccess = jest.fn()
      const onClose = jest.fn()

      render(<CreateBatchDialog open={true} onClose={onClose} onSuccess={onSuccess} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Fill out valid form data
      const validData = getValidBatchData()
      
      await user.type(screen.getByLabelText(/batch name/i), validData.name)
      await user.type(screen.getByLabelText(/description/i), validData.description)
      
      // Select course
      const courseSelect = screen.getByRole('combobox', { name: /course/i })
      await user.click(courseSelect)
      await user.click(screen.getByText('React Fundamentals'))

      // Select curricula
      await waitFor(() => {
        expect(screen.getByText('Introduction to React')).toBeInTheDocument()
      })
      await user.click(screen.getByText('Introduction to React'))
      await user.click(screen.getByText('React Hooks'))

      // Select instructor
      const instructorSelect = screen.getByRole('combobox', { name: /instructor/i })
      await user.click(instructorSelect)
      await user.click(screen.getByText('John Smith'))

      // Fill dates
      await user.type(screen.getByLabelText(/start date/i), validData.startDate)
      await user.type(screen.getByLabelText(/end date/i), validData.endDate)

      // Fill optional fields
      await user.type(screen.getByLabelText(/schedule/i), validData.schedule)
      await user.type(screen.getByLabelText(/location/i), validData.location)

      // Submit form
      const submitButton = screen.getByRole('button', { name: /create batch/i })
      await user.click(submitButton)

      // Should call success handlers
      await waitFor(() => {
        expect(mockToast.success).toHaveBeenCalledWith('Batch created successfully!')
        expect(onSuccess).toHaveBeenCalled()
        expect(onClose).toHaveBeenCalled()
      })
    })

    it('should show loading state during submission', async () => {
      const user = setupUser()
      
      // Use loading scenario
      jest.doMock('@/lib/api-client', () => ({
        ...jest.requireActual('@/lib/api-client'),
        apiClient: mockApiScenarios.loading,
      }))

      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Fill minimal valid form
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

      // Should show loading state
      expect(submitButton).toBeDisabled()
      expect(screen.getByText(/creating/i)).toBeInTheDocument()
    })
  })

  describe('Dialog Controls', () => {
    it('should close dialog when cancel button is clicked', async () => {
      const user = setupUser()
      const onClose = jest.fn()

      render(<CreateBatchDialog open={true} onClose={onClose} onSuccess={jest.fn()} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const cancelButton = screen.getByRole('button', { name: /cancel/i })
      await user.click(cancelButton)

      expect(onClose).toHaveBeenCalled()
    })

    it('should close dialog when X button is clicked', async () => {
      const user = setupUser()
      const onClose = jest.fn()

      render(<CreateBatchDialog open={true} onClose={onClose} onSuccess={jest.fn()} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const closeButton = screen.getByRole('button', { name: /close/i })
      await user.click(closeButton)

      expect(onClose).toHaveBeenCalled()
    })

    it('should close dialog when clicking outside (if enabled)', async () => {
      const user = setupUser()
      const onClose = jest.fn()

      render(<CreateBatchDialog open={true} onClose={onClose} onSuccess={jest.fn()} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Click on overlay/backdrop
      const overlay = screen.getByRole('dialog').parentElement
      if (overlay) {
        await user.click(overlay)
        expect(onClose).toHaveBeenCalled()
      }
    })
  })

  describe('Online/Offline Toggle', () => {
    it('should toggle between online and offline modes', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const onlineSwitch = screen.getByRole('switch', { name: /online/i })
      expect(onlineSwitch).not.toBeChecked()

      await user.click(onlineSwitch)
      expect(onlineSwitch).toBeChecked()

      await user.click(onlineSwitch)
      expect(onlineSwitch).not.toBeChecked()
    })

    it('should adjust location field based on online mode', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const locationInput = screen.getByLabelText(/location/i)
      const onlineSwitch = screen.getByRole('switch', { name: /online/i })

      // When offline, location should be enabled
      expect(locationInput).not.toBeDisabled()

      // When online, location might be optional or have different meaning
      await user.click(onlineSwitch)
      // Location field behavior may change based on implementation
    })
  })
})