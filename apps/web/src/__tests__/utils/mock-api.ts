// Mock implementation for API client
import { mockCourses, mockCurricula, mockInstructors } from './test-utils'

// Create API mock with different response scenarios
export const createApiMockScenarios = () => {
  const scenarios = {
    // Successful scenarios
    success: {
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
        id: 'new-batch-123',
        name: 'Test Batch',
        status: 'created',
      }),
    },

    // Loading scenarios  
    loading: {
      getCourses: jest.fn().mockImplementation(() => new Promise(() => {})), // Never resolves
      getCurriculaByCourse: jest.fn().mockImplementation(() => new Promise(() => {})),
      getInstructors: jest.fn().mockImplementation(() => new Promise(() => {})),
      createBatch: jest.fn().mockImplementation(() => new Promise(() => {})),
    },

    // Empty data scenarios
    empty: {
      getCourses: jest.fn().mockResolvedValue({
        data: [],
        total: 0,
        page: 1,
        limit: 100,
        totalPages: 0,
      }),
      getCurriculaByCourse: jest.fn().mockResolvedValue([]),
      getInstructors: jest.fn().mockResolvedValue([]),
      createBatch: jest.fn().mockResolvedValue({
        id: 'new-batch-123',
        name: 'Test Batch',
        status: 'created',
      }),
    },

    // Error scenarios
    error: {
      getCourses: jest.fn().mockRejectedValue(new Error('Failed to load courses')),
      getCurriculaByCourse: jest.fn().mockRejectedValue(new Error('Failed to load curricula')),
      getInstructors: jest.fn().mockRejectedValue(new Error('Failed to load instructors')),
      createBatch: jest.fn().mockRejectedValue(new Error('Failed to create batch')),
    },

    // Network error scenarios
    networkError: {
      getCourses: jest.fn().mockRejectedValue(new Error('Network error')),
      getCurriculaByCourse: jest.fn().mockRejectedValue(new Error('Network error')),
      getInstructors: jest.fn().mockRejectedValue(new Error('Network error')),
      createBatch: jest.fn().mockRejectedValue(new Error('Network error')),
    },

    // Validation error scenarios
    validationError: {
      getCourses: jest.fn().mockResolvedValue({
        data: mockCourses,
        total: mockCourses.length,
        page: 1,
        limit: 100,
        totalPages: 1,
      }),
      getCurriculaByCourse: jest.fn().mockResolvedValue(mockCurricula),
      getInstructors: jest.fn().mockResolvedValue(mockInstructors),
      createBatch: jest.fn().mockRejectedValue(new Error('Validation failed: Name is required')),
    },

    // Server error scenarios
    serverError: {
      getCourses: jest.fn().mockRejectedValue(new Error('HTTP 500: Internal Server Error')),
      getCurriculaByCourse: jest.fn().mockRejectedValue(new Error('HTTP 500: Internal Server Error')),
      getInstructors: jest.fn().mockRejectedValue(new Error('HTTP 500: Internal Server Error')),
      createBatch: jest.fn().mockRejectedValue(new Error('HTTP 500: Internal Server Error')),
    },
  }

  return scenarios
}

// Mock fetch for low-level API testing
export const mockFetch = (responses: Array<{ status: number; data?: any; error?: boolean }>) => {
  let callCount = 0
  
  global.fetch = jest.fn().mockImplementation(() => {
    const response = responses[callCount] || responses[responses.length - 1]
    callCount++
    
    if (response.error) {
      return Promise.reject(new Error('Network error'))
    }
    
    return Promise.resolve({
      ok: response.status >= 200 && response.status < 300,
      status: response.status,
      statusText: response.status === 200 ? 'OK' : 'Error',
      json: () => Promise.resolve(response.data || {}),
      text: () => Promise.resolve(JSON.stringify(response.data || {})),
    })
  })
}

// Reset mocks helper
export const resetApiMocks = () => {
  jest.clearAllMocks()
  if (global.fetch && jest.isMockFunction(global.fetch)) {
    (global.fetch as jest.Mock).mockClear()
  }
}

// Add a simple test to prevent Jest "no tests" error for utility files
if (process.env.NODE_ENV === 'test') {
  describe('mock-api', () => {
    it('should export API mock functions', () => {
      expect(typeof createApiMockScenarios).toBe('function')
      expect(typeof resetApiMocks).toBe('function')
    })
  })
}