import { NextRequest, NextResponse } from 'next/server';

// Define protected paths
const protectedPaths = ['/admin', '/app'];
const publicPaths = ['/admin/login', '/admin/auth/callback', '/login', '/register', '/auth/callback'];

// Get API base URL for session validation
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

/**
 * Validate session and get user data by calling the backend /auth/me endpoint
 * Returns user data if valid, null if invalid
 */
async function validateSessionAndGetUser(request: NextRequest): Promise<{ email: string; role: string; name?: string } | null> {
  try {
    const authHeader = request.headers.get('authorization');
    const authCookie = request.cookies.get('orion-auth-token');
    
    // Only proceed if we have a proper authorization header or auth cookie
    if (!authHeader && !authCookie?.value) {
      return null;
    }
    
    // Prepare headers for backend request
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    
    // Use authorization header if available, otherwise use cookie
    if (authHeader) {
      headers['Authorization'] = authHeader;
    } else if (authCookie?.value) {
      // For cookie-based auth, we need to pass the cookie
      headers['Cookie'] = `orion-auth-token=${authCookie.value}`;
      // Also try to construct a Bearer token if the cookie contains a JWT
      if (authCookie.value.includes('.')) {
        headers['Authorization'] = `Bearer ${authCookie.value}`;
      }
    }
    
    // Call backend to validate session
    const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
      method: 'GET',
      headers,
      // Don't follow redirects, we want the raw response
      redirect: 'manual',
    });
    
    // Session is valid if backend returns 200
    if (response.ok) {
      const userData = await response.json();
      console.log('[Middleware] Session validated for user:', userData.email, 'Role:', userData.role);
      return userData;
    }
    
    // Log validation failure for debugging
    console.log('[Middleware] Session validation failed:', {
      status: response.status,
      statusText: response.statusText,
      hasAuthHeader: !!authHeader,
      hasAuthCookie: !!authCookie?.value,
    });
    
    return null;
  } catch (error) {
    // Network errors or other issues - treat as invalid session
    console.warn('[Middleware] Session validation error:', error instanceof Error ? error.message : String(error));
    return null;
  }
}

/**
 * Legacy wrapper for backwards compatibility
 */
async function validateSession(request: NextRequest): Promise<boolean> {
  const user = await validateSessionAndGetUser(request);
  return user !== null;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  
  // Check if the current path is protected
  const isAdminPath = pathname.startsWith('/admin');
  const isTrainerPath = pathname.startsWith('/trainer');
  const isAppPath = pathname.startsWith('/app');
  const isPublicPath = publicPaths.some(path => pathname.startsWith(path));
  
  // Allow public paths to pass through
  if (isPublicPath) {
    return NextResponse.next();
  }
  
  // For admin protected paths
  if (isAdminPath) {
    const user = await validateSessionAndGetUser(request);
    
    if (!user) {
      console.log('[Middleware] Invalid admin session, redirecting to admin login:', pathname);
      const loginUrl = new URL('/admin/login', request.url);
      loginUrl.searchParams.set('returnUrl', pathname);
      return NextResponse.redirect(loginUrl);
    }
    
    // Check if user has admin role - only admins can access /admin paths
    if (user.role !== 'admin') {
      console.log('[Middleware] Non-admin user trying to access admin path, redirecting:', user.email, user.role);
      
      // Redirect instructors/assessors to their appropriate workspace
      if (user.role === 'instructor' || user.role === 'assessor') {
        const trainerUrl = new URL('/trainer', request.url);
        return NextResponse.redirect(trainerUrl);
      }
      
      // Redirect learners to their app
      if (user.role === 'learner') {
        const learnerUrl = new URL('/app', request.url);
        return NextResponse.redirect(learnerUrl);
      }
      
      // Unknown role - redirect to login
      const loginUrl = new URL('/admin/login', request.url);
      return NextResponse.redirect(loginUrl);
    }
    
    // Add security headers for authenticated admin requests
    const response = NextResponse.next();
    response.headers.set('X-Frame-Options', 'DENY');
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    response.headers.set('X-XSS-Protection', '1; mode=block');
    response.headers.set('Cache-Control', 'no-cache, no-store, must-revalidate, private');
    response.headers.set('Pragma', 'no-cache');
    response.headers.set('Expires', '0');
    
    return response;
  }

  // For trainer protected paths (instructors/assessors only)
  if (isTrainerPath) {
    const user = await validateSessionAndGetUser(request);
    
    if (!user) {
      console.log('[Middleware] Invalid trainer session, redirecting to admin login:', pathname);
      const loginUrl = new URL('/admin/login', request.url);
      loginUrl.searchParams.set('returnUrl', pathname);
      return NextResponse.redirect(loginUrl);
    }
    
    // Check if user has instructor or assessor role - only these roles can access /trainer paths
    if (user.role !== 'instructor' && user.role !== 'assessor') {
      console.log('[Middleware] User without trainer privileges trying to access trainer path:', user.email, user.role);
      
      // Redirect admins to admin panel
      if (user.role === 'admin') {
        const adminUrl = new URL('/admin', request.url);
        return NextResponse.redirect(adminUrl);
      }
      
      // Redirect learners to their app
      if (user.role === 'learner') {
        const learnerUrl = new URL('/app', request.url);
        return NextResponse.redirect(learnerUrl);
      }
      
      // Unknown role - redirect to login
      const loginUrl = new URL('/admin/login', request.url);
      return NextResponse.redirect(loginUrl);
    }
    
    // Add security headers for authenticated trainer requests
    const response = NextResponse.next();
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.headers.set('Cache-Control', 'no-cache, no-store, must-revalidate, private');
    response.headers.set('Pragma', 'no-cache');
    response.headers.set('Expires', '0');
    
    return response;
  }
  
  // For learner protected paths (learners only)
  if (isAppPath) {
    const user = await validateSessionAndGetUser(request);
    
    if (!user) {
      console.log('[Middleware] Invalid learner session, redirecting to learner login:', pathname);
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('returnUrl', pathname);
      return NextResponse.redirect(loginUrl);
    }
    
    // Check if user has learner role - only learners can access /app paths
    if (user.role !== 'learner') {
      console.log('[Middleware] Non-learner user trying to access learner path, redirecting:', user.email, user.role);
      
      // Redirect admins to admin panel
      if (user.role === 'admin') {
        const adminUrl = new URL('/admin', request.url);
        return NextResponse.redirect(adminUrl);
      }
      
      // Redirect instructors/assessors to trainer workspace
      if (user.role === 'instructor' || user.role === 'assessor') {
        const trainerUrl = new URL('/trainer', request.url);
        return NextResponse.redirect(trainerUrl);
      }
      
      // Unknown role - redirect to login
      const loginUrl = new URL('/login', request.url);
      return NextResponse.redirect(loginUrl);
    }
    
    // Add security headers for authenticated learner requests
    const response = NextResponse.next();
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('Cache-Control', 'no-cache, no-store, must-revalidate, private');
    response.headers.set('Pragma', 'no-cache');
    response.headers.set('Expires', '0');
    
    return response;
  }
  
  return NextResponse.next();
}

// Configure which paths trigger the middleware
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
};