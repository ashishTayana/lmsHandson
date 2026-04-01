/**
 * Error handling utilities for consistent API error message extraction
 */

export function getApiErrorMessage(err: any): string {
  // Try nested message structure first (backend format)
  const data = err?.response?.data;
  
  // Handle status code specific errors for better user experience
  if (err?.response?.status === 401) {
    return 'Authentication required. Please sign in again.';
  }
  if (err?.response?.status === 403) {
    return 'Access denied. You do not have permission to view this content.';
  }
  if (err?.response?.status === 404) {
    return 'The requested content was not found.';
  }
  if (err?.response?.status >= 500) {
    // Special handling for progress endpoint 500 errors
    const requestUrl = err?.response?.config?.url || err?.config?.url || '';
    if (requestUrl.includes('/progress/course/')) {
      return 'We\'re preparing your progress data and it will be available soon.';
    }
    return 'Server error. Please try again later.';
  }
  
  // Handle enrollment-specific errors
  if (err?.message?.includes('not enrolled') || data?.message?.includes('enrollment')) {
    return 'You are not enrolled in this course. Please contact support if you think this is an error.';
  }
  
  return (
    data?.message?.message ||  // Nested message (fixes [object Object])
    data?.message ||           // Direct message
    err?.message ||            // Error object message
    'Something went wrong'     // Fallback
  );
}

/**
 * Check if error indicates network connectivity issues
 */
export function isNetworkError(err: any): boolean {
  return !err?.response && (
    err?.code === 'NETWORK_ERROR' ||
    err?.code === 'ECONNABORTED' ||
    err?.message?.includes('Network Error') ||
    err?.message?.includes('timeout')
  );
}