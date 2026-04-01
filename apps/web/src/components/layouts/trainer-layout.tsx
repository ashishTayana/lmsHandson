'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { TrainerSidebar } from '@/components/trainer/trainer-sidebar';
import { TrainerHeader } from '@/components/trainer/trainer-header';
import { useAuth, useRequireRole } from '@/contexts/msal-auth-provider';
import { UserRole } from '@/lib/api-client';
import { Loader2, Shield } from 'lucide-react';

interface TrainerLayoutProps {
  children: React.ReactNode;
}

export function TrainerLayout({ children }: TrainerLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();
  const { isLoading } = useAuth();
  const { hasRole, isAuthenticated } = useRequireRole([UserRole.INSTRUCTOR, UserRole.ASSESSOR]);

  // Show loading while checking authentication
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-surface-100 to-surface-200">
        <div className="bg-stone-50 border border-gray-200 p-8 text-center space-y-4 mx-4 rounded-2xl">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20">
            <Loader2 className="h-8 w-8 text-primary animate-spin" />
          </div>
          <h2 className="text-xl font-semibold text-foreground">Loading Trainer Portal...</h2>
          <p className="text-muted-foreground">Verifying instructor permissions</p>
        </div>
      </div>
    );
  }

  // Show access denied for users without proper role
  if (!isAuthenticated || !hasRole) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-surface-100 to-surface-200">
        <div className="bg-stone-50 border border-gray-200 p-8 text-center space-y-6 max-w-md mx-4 rounded-2xl">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-destructive/10 border border-destructive/20">
            <Shield className="h-8 w-8 text-destructive" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-foreground">Access Denied</h2>
            <p className="text-muted-foreground">
              You need instructor or assessor permissions to access the trainer portal.
            </p>
          </div>
          <div className="glass-subtle p-4 rounded-lg text-sm text-muted-foreground">
            If you believe this is an error, please contact your administrator.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-surface-100 to-surface-200">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-md lg:hidden glass-transition"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <TrainerSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        pathname={pathname}
      />

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Header */}
        <TrainerHeader onMenuClick={() => setSidebarOpen(true)} />
        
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