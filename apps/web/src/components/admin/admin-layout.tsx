'use client';

import { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AdminSidebar } from './admin-sidebar';
import { AdminHeader } from './admin-header';
import { useAuth, useRequireRole } from '@/contexts/msal-auth-provider';
import { UserRole, apiClient } from '@/lib/api-client';
import { Loader2, Shield } from 'lucide-react';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [hasValidBackendSession, setHasValidBackendSession] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { isLoading, user } = useAuth();
  const { hasRole, isAuthenticated } = useRequireRole([UserRole.ADMIN, UserRole.INSTRUCTOR]);

  // Check backend session first (before showing Access Denied)
  useEffect(() => {
    const publicAdminPages = ['/admin/login', '/admin/auth/callback'];
    const isPublicAdminPage = publicAdminPages.some(page => pathname === page);
    
    // Skip session check for public pages
    if (isPublicAdminPage) {
      setIsCheckingSession(false);
      setHasValidBackendSession(false);
      return;
    }

    // Check backend session via /auth/me with retry
    const checkBackendSession = async (retryCount = 0) => {
      console.log('[AdminLayout] Starting backend session check...', { retryCount, pathname });
      try {
        const currentUser = await apiClient.getCurrentUser();
        console.log('[AdminLayout] Backend session check result:', currentUser);
        
        // If we got a user, session is valid
        if (currentUser && (currentUser.role === 'admin' || currentUser.role === 'instructor')) {
          console.log('[AdminLayout] ✅ Valid backend session found, allowing access');
          setHasValidBackendSession(true);
          setIsCheckingSession(false);
          return;
        }
        
        // No valid session, redirect to login
        console.log('[AdminLayout] ❌ No valid backend session (invalid role), redirecting to login');
        setHasValidBackendSession(false);
        if (!pathname.startsWith('/admin/login')) {
          router.replace('/admin/login');
        }
      } catch (error: any) {
        // Session check failed - retry once if first attempt (might be timing issue after login)
        if (retryCount === 0 && error?.status !== 401 && error?.status !== 403) {
          console.log('[AdminLayout] ⚠️ Backend session check failed, retrying once...', error?.message || error);
          // Wait 500ms and retry once
          setTimeout(() => {
            checkBackendSession(1);
          }, 500);
          return;
        }
        
        // Session check failed - no valid session, redirect to login
        console.log('[AdminLayout] ❌ Backend session check failed after retry, redirecting to login:', error?.message || error);
        setHasValidBackendSession(false);
        
        // Only redirect if we're not already on login page
        if (!pathname.startsWith('/admin/login')) {
          router.replace('/admin/login');
        }
      } finally {
        if (retryCount > 0) {
          setIsCheckingSession(false);
        }
      }
    };

    // Small delay to ensure cookies are set after login redirect
    const timeoutId = setTimeout(() => {
      checkBackendSession();
    }, 100);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [pathname, router]);

  // Redirect instructors and assessors to teaching workspace
  useEffect(() => {
    if (!isLoading && !isCheckingSession && isAuthenticated && user && 
        (user.role === UserRole.INSTRUCTOR || user.role === UserRole.ASSESSOR)) {
      // Don't redirect public admin pages (login/callback)
      const publicAdminPages = ['/admin/login', '/admin/auth/callback'];
      const isPublicAdminPage = publicAdminPages.some(page => pathname === page);
      
      if (!isPublicAdminPage) {
        console.log('[AdminLayout] Redirecting instructor/assessor to teaching workspace');
        router.push('/teaching');
        return;
      }
    }
  }, [isLoading, isCheckingSession, isAuthenticated, user, pathname, router]);

  // Public admin pages that don't require authentication
  const publicAdminPages = ['/admin/login', '/admin/auth/callback'];
  const isPublicAdminPage = publicAdminPages.some(page => pathname === page);

  // If this is a public admin page (login/callback), render without authentication check
  if (isPublicAdminPage) {
    return <>{children}</>;
  }

  // Show loading while checking session or authentication
  if (isCheckingSession || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-surface-100 to-surface-200">
        <div className="glass-card border border-border/30 p-8 text-center space-y-4 mx-4 rounded-2xl">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20">
            <Loader2 className="h-8 w-8 text-primary animate-spin" />
          </div>
          <h2 className="text-xl font-semibold text-foreground">Loading Admin Portal...</h2>
          <p className="text-muted-foreground">
            {isCheckingSession ? 'Checking session...' : 'Verifying permissions'}
          </p>
        </div>
      </div>
    );
  }

  // If we have a valid backend session, allow access (even if MSAL says not authenticated)
  // This handles the case where user closes browser but backend session is still valid
  if (hasValidBackendSession) {
    console.log('[AdminLayout] Rendering with valid backend session');
    // Backend session is valid, allow access regardless of MSAL state
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-surface-100 to-surface-200">
        {/* Mobile backdrop */}
        {sidebarOpen && (
          <div 
            className="fixed inset-0 z-40 bg-black/30 backdrop-blur-md lg:hidden glass-transition"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <AdminSidebar 
          open={sidebarOpen} 
          onClose={() => setSidebarOpen(false)} 
          pathname={pathname}
        />

        {/* Main content */}
        <div className="lg:pl-64">
          {/* Header */}
          <AdminHeader onMenuClick={() => setSidebarOpen(true)} />
          
          {/* Page content */}
          <main className="px-4 sm:px-6 lg:px-8 py-8">
            <div className="animate-fade-in">
              {children}
            </div>
          </main>
        </div>
      </div>
    );
  }

  // If session check is done and no valid backend session, check MSAL as fallback
  // But if MSAL also fails, redirect to login instead of showing Access Denied
  if (!isCheckingSession && (!isAuthenticated || !hasRole)) {
    console.log('[AdminLayout] No valid session (backend or MSAL), redirecting to login');
    // Redirect to login instead of showing Access Denied
    if (!pathname.startsWith('/admin/login')) {
      router.replace('/admin/login');
      // Show loading while redirecting
      return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-surface-100 to-surface-200">
          <div className="glass-card border border-border/30 p-8 text-center space-y-4 mx-4 rounded-2xl">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20">
              <Loader2 className="h-8 w-8 text-primary animate-spin" />
            </div>
            <h2 className="text-xl font-semibold text-foreground">Redirecting to Login...</h2>
            <p className="text-muted-foreground">Please wait</p>
          </div>
        </div>
      );
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-surface-100 to-surface-200">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-md lg:hidden glass-transition"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <AdminSidebar 
        open={sidebarOpen} 
        onClose={() => setSidebarOpen(false)} 
        pathname={pathname}
      />

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Header */}
        <AdminHeader onMenuClick={() => setSidebarOpen(true)} />
        
        {/* Page content */}
        <main className="px-4 sm:px-6 lg:px-8 py-8">
          <div className="animate-fade-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}