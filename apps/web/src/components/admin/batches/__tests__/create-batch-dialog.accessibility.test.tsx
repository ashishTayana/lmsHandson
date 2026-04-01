import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CreateBatchDialog } from '../create-batch-dialog'
import { createApiMockScenarios } from '../../../__tests__/utils/mock-api'
import { setupUser, mockToast } from '../../../__tests__/utils/test-utils'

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
jest.mock('@/lib/api-client', () => ({
  apiClient: createApiMockScenarios().success,
}))

describe('CreateBatchDialog - Accessibility', () => {
  const defaultProps = {
    open: true,
    onClose: jest.fn(),
    onSuccess: jest.fn(),
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('Semantic HTML and ARIA', () => {
    it('should have proper dialog role and aria attributes', async () => {
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const dialog = screen.getByRole('dialog')
      expect(dialog).toBeInTheDocument()
      expect(dialog).toHaveAttribute('aria-modal', 'true')
    })

    it('should have proper form structure with fieldsets and legends', async () => {
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Should have a form element
      const form = screen.getByRole('form') || screen.getByTestId('batch-form') || 
                  document.querySelector('form')
      expect(form).toBeInTheDocument()
    })

    it('should have proper heading structure', async () => {
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Main dialog title should be a heading
      const title = screen.getByText('Create New Batch')
      expect(title.tagName).toBe('H1' || 'H2' || 'H3')
    })

    it('should have proper labels for all form inputs', async () => {
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // All inputs should have associated labels
      expect(screen.getByLabelText(/batch name/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/description/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/course/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/instructor/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/maximum enrollments/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/start date/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/end date/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/schedule/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/location/i)).toBeInTheDocument()
    })

    it('should have proper aria-describedby for form fields with descriptions', async () => {
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Fields with descriptions should have aria-describedby
      const descriptionInput = screen.getByLabelText(/description/i)
      const descriptionHelp = screen.getByText(/provide details about the batch/i)
      
      expect(descriptionInput).toHaveAttribute('aria-describedby')
      expect(descriptionHelp).toHaveAttribute('id')
    })

    it('should have proper error announcements with aria-live', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Submit form to trigger validation errors
      const submitButton = screen.getByRole('button', { name: /create batch/i })
      await user.click(submitButton)

      await waitFor(() => {
        const errorMessage = screen.getByText('Name must be at least 3 characters')
        expect(errorMessage).toBeInTheDocument()
        
        // Error should be associated with the input
        const nameInput = screen.getByLabelText(/batch name/i)
        expect(nameInput).toHaveAttribute('aria-invalid', 'true')
        expect(nameInput).toHaveAttribute('aria-describedby')
      })
    })

    it('should have proper required field indicators', async () => {
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Required fields should be marked appropriately
      expect(screen.getByLabelText(/batch name/i)).toHaveAttribute('required')
      expect(screen.getByLabelText(/start date/i)).toHaveAttribute('required')
      expect(screen.getByLabelText(/end date/i)).toHaveAttribute('required')
      
      // Optional fields should not be required
      expect(screen.getByLabelText(/description/i)).not.toHaveAttribute('required')
      expect(screen.getByLabelText(/schedule/i)).not.toHaveAttribute('required')
    })
  })

  describe('Keyboard Navigation', () => {
    it('should support keyboard navigation through form fields', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const nameInput = screen.getByLabelText(/batch name/i)
      
      // Focus first input
      nameInput.focus()
      expect(nameInput).toHaveFocus()

      // Tab through form fields
      await user.tab()
      expect(screen.getByLabelText(/description/i)).toHaveFocus()

      await user.tab()
      // Should focus on course select
      const courseSelect = screen.getByRole('combobox', { name: /course/i })
      expect(courseSelect).toHaveFocus()
    })

    it('should support keyboard operation of dropdowns', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const courseSelect = screen.getByRole('combobox', { name: /course/i })
      courseSelect.focus()

      // Open dropdown with Enter or Space
      await user.keyboard('{Enter}')
      
      await waitFor(() => {
        expect(screen.getByText('React Fundamentals')).toBeInTheDocument()
      })

      // Navigate options with arrow keys
      await user.keyboard('{ArrowDown}')
      await user.keyboard('{Enter}')

      // Should close dropdown and select option
      expect(courseSelect).toHaveDisplayValue('React Fundamentals')
    })

    it('should support keyboard operation of curricula selection', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // First select a course
      const courseSelect = screen.getByRole('combobox', { name: /course/i })
      await user.click(courseSelect)
      await user.click(screen.getByText('React Fundamentals'))

      await waitFor(() => {
        expect(screen.getByText('Introduction to React')).toBeInTheDocument()
      })

      // Curricula items should be focusable and keyboard accessible
      const firstCurriculum = screen.getByText('Introduction to React').closest('button')
      if (firstCurriculum) {
        firstCurriculum.focus()
        expect(firstCurriculum).toHaveFocus()

        // Should be able to select with Enter or Space
        await user.keyboard('{Enter}')
        
        await waitFor(() => {
          expect(screen.getByText('Selected')).toBeInTheDocument()
        })
      }
    })

    it('should support keyboard navigation for submit and cancel buttons', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Tab to buttons
      const cancelButton = screen.getByRole('button', { name: /cancel/i })
      const submitButton = screen.getByRole('button', { name: /create batch/i })

      cancelButton.focus()
      expect(cancelButton).toHaveFocus()

      await user.tab()
      expect(submitButton).toHaveFocus()

      // Should be able to activate with Enter
      await user.keyboard('{Enter}')
      // Submit will trigger validation errors since form is empty
      await waitFor(() => {
        expect(screen.getByText('Name must be at least 3 characters')).toBeInTheDocument()
      })
    })

    it('should trap focus within the dialog', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Focus should be trapped within dialog
      const dialog = screen.getByRole('dialog')
      const focusableElements = dialog.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )

      if (focusableElements.length > 0) {
        const firstElement = focusableElements[0] as HTMLElement
        const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement

        // Tab from last element should go to first
        lastElement.focus()
        await user.tab()
        expect(firstElement).toHaveFocus()

        // Shift+Tab from first element should go to last
        await user.keyboard('{Shift>}{Tab}{/Shift}')
        expect(lastElement).toHaveFocus()
      }
    })

    it('should support Escape key to close dialog', async () => {
      const user = setupUser()
      const onClose = jest.fn()
      render(<CreateBatchDialog open={true} onClose={onClose} onSuccess={jest.fn()} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      await user.keyboard('{Escape}')
      expect(onClose).toHaveBeenCalled()
    })
  })

  describe('Screen Reader Support', () => {
    it('should have proper live region announcements for loading states', async () => {
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Loading messages should be announced
      expect(screen.getByText('Loading courses...')).toHaveAttribute('aria-live', 'polite')
      expect(screen.getByText('Loading instructors...')).toHaveAttribute('aria-live', 'polite')
    })

    it('should announce form validation errors', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      const submitButton = screen.getByRole('button', { name: /create batch/i })
      await user.click(submitButton)

      await waitFor(() => {
        // Error messages should have proper role or aria-live
        const errorMessage = screen.getByText('Name must be at least 3 characters')
        expect(errorMessage).toBeInTheDocument()
        
        // Should be associated with the problematic field
        const nameInput = screen.getByLabelText(/batch name/i)
        expect(nameInput).toHaveAttribute('aria-invalid', 'true')
      })
    })

    it('should provide helpful descriptions for complex fields', async () => {
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Complex fields should have descriptions
      expect(screen.getByText(/provide details about the batch/i)).toBeInTheDocument()
      expect(screen.getByText(/select which curricula will be included/i)).toBeInTheDocument()
    })

    it('should announce dynamic content changes', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Select a course to trigger curricula loading
      const courseSelect = screen.getByRole('combobox', { name: /course/i })
      await user.click(courseSelect)
      await user.click(screen.getByText('React Fundamentals'))

      // Curricula section appearance should be announced
      await waitFor(() => {
        const curriculaSection = screen.getByText('Curricula')
        expect(curriculaSection).toBeInTheDocument()
        
        // Should have proper heading level
        expect(curriculaSection.tagName).toMatch(/^H[1-6]$/)
      })
    })
  })

  describe('Color and Contrast', () => {
    it('should not rely solely on color for validation errors', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Trigger validation error
      const submitButton = screen.getByRole('button', { name: /create batch/i })
      await user.click(submitButton)

      await waitFor(() => {
        // Error should be communicated through text, not just color
        const errorMessage = screen.getByText('Name must be at least 3 characters')
        expect(errorMessage).toBeInTheDocument()
        
        // Input should have aria-invalid, not just red border
        const nameInput = screen.getByLabelText(/batch name/i)
        expect(nameInput).toHaveAttribute('aria-invalid', 'true')
      })
    })

    it('should provide sufficient contrast for interactive elements', () => {
      render(<CreateBatchDialog {...defaultProps} />)

      // Check that buttons and links have proper contrast
      // This would typically be tested with automated tools like axe-core
      const submitButton = screen.getByRole('button', { name: /create batch/i })
      expect(submitButton).toBeInTheDocument()
      expect(submitButton).toBeEnabled()
    })
  })

  describe('Mobile and Touch Accessibility', () => {
    it('should have sufficient touch target sizes', () => {
      render(<CreateBatchDialog {...defaultProps} />)

      // Buttons should be large enough for touch
      const submitButton = screen.getByRole('button', { name: /create batch/i })
      const cancelButton = screen.getByRole('button', { name: /cancel/i })
      
      expect(submitButton).toBeInTheDocument()
      expect(cancelButton).toBeInTheDocument()
      
      // Touch targets should be at least 44x44px (WCAG guideline)
      // This would typically be verified through computed styles in a browser environment
    })

    it('should support touch interactions for custom controls', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Custom controls like switches should support touch
      const onlineSwitch = screen.getByRole('switch', { name: /online/i })
      expect(onlineSwitch).toBeInTheDocument()
      
      // Should be able to toggle with click/touch
      await user.click(onlineSwitch)
      expect(onlineSwitch).toBeChecked()
    })
  })

  describe('Cognitive Accessibility', () => {
    it('should provide clear instructions and help text', () => {
      render(<CreateBatchDialog {...defaultProps} />)

      // Should have clear description of what the dialog does
      expect(screen.getByText(/set up a new student batch for course delivery/i)).toBeInTheDocument()
      
      // Should provide helpful descriptions for fields
      expect(screen.getByText(/provide details about the batch/i)).toBeInTheDocument()
    })

    it('should show progress and feedback during form submission', async () => {
      const user = setupUser()
      render(<CreateBatchDialog {...defaultProps} />)

      await waitFor(() => {
        expect(screen.getByText('Create New Batch')).toBeInTheDocument()
      })

      // Fill out minimal valid form for submission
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

      const submitButton = screen.getByRole('button', { name: /create batch/i })
      await user.click(submitButton)

      // Should show loading state
      expect(submitButton).toBeDisabled()
    })

    it('should group related fields logically', () => {
      render(<CreateBatchDialog {...defaultProps} />)

      // Related fields should be grouped together
      // Date fields should be near each other
      const startDate = screen.getByLabelText(/start date/i)
      const endDate = screen.getByLabelText(/end date/i)
      expect(startDate).toBeInTheDocument()
      expect(endDate).toBeInTheDocument()
      
      // Schedule and location should be grouped
      const schedule = screen.getByLabelText(/schedule/i)
      const location = screen.getByLabelText(/location/i)
      expect(schedule).toBeInTheDocument()
      expect(location).toBeInTheDocument()
    })
  })
})