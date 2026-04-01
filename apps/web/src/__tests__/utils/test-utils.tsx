import React, { ReactElement } from 'react'
import { render, RenderOptions } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

// Mock data providers
export const mockCourses = [
  {
    id: 'course-1',
    title: 'React Fundamentals',
    summary: 'Learn the basics of React',
    level: 'beginner' as const,
    isPublished: true,
    createdAt: new Date('2023-01-01'),
    updatedAt: new Date('2023-01-01'),
  },
  {
    id: 'course-2', 
    title: 'Advanced TypeScript',
    summary: 'Master TypeScript patterns',
    level: 'advanced' as const,
    isPublished: true,
    createdAt: new Date('2023-01-02'),
    updatedAt: new Date('2023-01-02'),
  },
  {
    id: 'course-3',
    title: 'Node.js Backend',
    summary: 'Build scalable backends',
    level: 'intermediate' as const,
    isPublished: false,
    createdAt: new Date('2023-01-03'),
    updatedAt: new Date('2023-01-03'),
  },
]

export const mockCurricula = [
  {
    id: 'curriculum-1',
    courseId: 'course-1',
    title: 'Introduction to React',
    description: 'Basic React concepts',
    orderIndex: 1,
    isPublished: true,
    createdAt: new Date('2023-01-01'),
    updatedAt: new Date('2023-01-01'),
  },
  {
    id: 'curriculum-2',
    courseId: 'course-1', 
    title: 'React Hooks',
    description: 'Learn useState, useEffect, and custom hooks',
    orderIndex: 2,
    isPublished: true,
    createdAt: new Date('2023-01-01'),
    updatedAt: new Date('2023-01-01'),
  },
  {
    id: 'curriculum-3',
    courseId: 'course-1',
    title: 'React Router',
    description: 'Client-side routing in React',
    orderIndex: 3,
    isPublished: true,
    createdAt: new Date('2023-01-01'),
    updatedAt: new Date('2023-01-01'),
  },
]

export const mockInstructors = [
  {
    id: 'instructor-1',
    name: 'John Smith',
    email: 'john.smith@example.com',
    role: 'instructor' as const,
    isActive: true,
    createdAt: '2023-01-01T00:00:00.000Z',
    updatedAt: '2023-01-01T00:00:00.000Z',
  },
  {
    id: 'instructor-2',
    name: 'Jane Doe',
    email: 'jane.doe@example.com', 
    role: 'instructor' as const,
    isActive: true,
    createdAt: '2023-01-02T00:00:00.000Z',
    updatedAt: '2023-01-02T00:00:00.000Z',
  },
]

// API Client Mock Factory
export const createMockApiClient = (overrides?: Partial<any>) => {
  const defaultMock = {
    getCourses: jest.fn().mockResolvedValue({
      data: mockCourses,
      total: mockCourses.length,
      page: 1,
      limit: 100,
      totalPages: 1,
    }),
    getCurriculaByCourse: jest.fn().mockResolvedValue(mockCurricula),
    getInstructors: jest.fn().mockResolvedValue(mockInstructors),
    createBatch: jest.fn().mockResolvedValue({
      id: 'new-batch-id',
      name: 'Test Batch',
      status: 'created',
    }),
  }

  return {
    ...defaultMock,
    ...overrides,
  }
}

// Toast mock
export const mockToast = {
  success: jest.fn(),
  error: jest.fn(),
  info: jest.fn(),
  warning: jest.fn(),
}

// Custom render function that includes providers
const AllTheProviders = ({ children }: { children: React.ReactNode }) => {
  return <>{children}</>
}

const customRender = (
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>
) => render(ui, { wrapper: AllTheProviders, ...options })

// User event setup helper
export const setupUser = () => userEvent.setup()

// Common test helpers
export const waitForLoadingToFinish = () => 
  new Promise(resolve => setTimeout(resolve, 0))

export const getFormFields = (container: HTMLElement) => ({
  nameInput: container.querySelector('input[name="name"]') as HTMLInputElement,
  descriptionTextarea: container.querySelector('textarea[name="description"]') as HTMLTextAreaElement,
  courseSelect: container.querySelector('[data-testid="course-select"]') as HTMLElement,
  maxEnrollmentsInput: container.querySelector('input[name="maxEnrollments"]') as HTMLInputElement,
  startDateInput: container.querySelector('input[name="startDate"]') as HTMLInputElement,
  endDateInput: container.querySelector('input[name="endDate"]') as HTMLInputElement,
  scheduleInput: container.querySelector('input[name="schedule"]') as HTMLInputElement,
  locationInput: container.querySelector('input[name="location"]') as HTMLInputElement,
  isOnlineSwitch: container.querySelector('[data-testid="is-online-switch"]') as HTMLElement,
  submitButton: container.querySelector('button[type="submit"]') as HTMLButtonElement,
  cancelButton: container.querySelector('[data-testid="cancel-button"]') as HTMLButtonElement,
})

export const fillBatchForm = async (user: any, fields: any, data: any) => {
  if (data.name && fields.nameInput) {
    await user.clear(fields.nameInput)
    await user.type(fields.nameInput, data.name)
  }
  
  if (data.description && fields.descriptionTextarea) {
    await user.clear(fields.descriptionTextarea)
    await user.type(fields.descriptionTextarea, data.description)
  }
  
  if (data.maxEnrollments && fields.maxEnrollmentsInput) {
    await user.clear(fields.maxEnrollmentsInput)
    await user.type(fields.maxEnrollmentsInput, data.maxEnrollments.toString())
  }
  
  if (data.startDate && fields.startDateInput) {
    await user.clear(fields.startDateInput)
    await user.type(fields.startDateInput, data.startDate)
  }
  
  if (data.endDate && fields.endDateInput) {
    await user.clear(fields.endDateInput)
    await user.type(fields.endDateInput, data.endDate)
  }
  
  if (data.schedule && fields.scheduleInput) {
    await user.clear(fields.scheduleInput)
    await user.type(fields.scheduleInput, data.schedule)
  }
  
  if (data.location && fields.locationInput) {
    await user.clear(fields.locationInput)
    await user.type(fields.locationInput, data.location)
  }
}

export const getValidBatchData = () => ({
  name: 'React Fundamentals - Morning Batch',
  description: 'A comprehensive React course for beginners',
  courseId: 'course-1',
  curriculumIds: ['curriculum-1', 'curriculum-2'],
  instructorId: 'instructor-1',
  maxEnrollments: 25,
  startDate: '2024-01-15',
  endDate: '2024-03-15',
  schedule: 'Mon-Wed-Fri 9:00-11:00',
  location: 'Room 101',
  isOnline: false,
})

export const getInvalidBatchData = () => ({
  name: 'A', // Too short
  description: '',
  courseId: '',
  curriculumIds: [],
  maxEnrollments: 0, // Invalid
  startDate: '2022-01-01', // Past date
  endDate: '2021-01-01', // Before start date
  schedule: '',
  location: '',
  isOnline: false,
})

// Add a simple test to prevent Jest "no tests" error for utility files
if (process.env.NODE_ENV === 'test') {
  describe('test-utils', () => {
    it('should export helper functions', () => {
      expect(typeof mockCourses).toBe('object')
      expect(typeof createMockApiClient).toBe('function')
    })
  })
}

// Re-export everything from React Testing Library
export * from '@testing-library/react'
export { customRender as render }