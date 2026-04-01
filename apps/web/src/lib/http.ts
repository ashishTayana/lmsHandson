/**
 * HTTP utilities for error handling and API response normalization
 */

/**
 * Extracts a user-friendly error message from an API error response
 * Handles nested message structures from the backend
 */
export function getApiErrorMessage(error: unknown): string {
  // Handle fetch/Response errors
  if (error && typeof error === 'object' && 'response' in error) {
    const responseError = error as any;
    
    // Priority order for error messages:
    // 1. response.data.message.message (nested backend structure)
    // 2. response.data.message (simple message)
    // 3. response.data.error
    // 4. response.statusText
    // 5. Generic error message
    
    if (responseError.response?.data) {
      const data = responseError.response.data;
      
      // Handle nested message structure: response.data.message.message
      if (data.message && typeof data.message === 'object' && data.message.message) {
        return data.message.message;
      }
      
      // Handle simple message structure: response.data.message
      if (data.message && typeof data.message === 'string') {
        return data.message;
      }
      
      // Handle error field: response.data.error
      if (data.error && typeof data.error === 'string') {
        return data.error;
      }
    }
    
    // Fallback to HTTP status text
    if (responseError.response?.statusText) {
      return responseError.response.statusText;
    }
  }
  
  // Handle generic Error objects
  if (error instanceof Error) {
    return error.message;
  }
  
  // Handle string errors
  if (typeof error === 'string') {
    return error;
  }
  
  // Final fallback
  return 'Something went wrong. Please try again.';
}

/**
 * Creates a retry function for API calls
 */
export function createRetryFunction(originalFn: () => Promise<any>) {
  return async () => {
    try {
      return await originalFn();
    } catch (error) {
      throw error; // Re-throw to let components handle it
    }
  };
}

/**
 * HTTP status code utilities
 */
export const HttpStatus = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INTERNAL_SERVER_ERROR: 500,
} as const;

/**
 * Check if an error is a network error
 */
export function isNetworkError(error: unknown): boolean {
  if (error instanceof TypeError) {
    // TypeError is thrown by fetch for network errors
    return error.message.includes('fetch');
  }
  return false;
}

/**
 * Check if an error is a timeout error
 */
export function isTimeoutError(error: unknown): boolean {
  if (error instanceof Error) {
    return error.name === 'AbortError' || error.message.includes('timeout');
  }
  return false;
}