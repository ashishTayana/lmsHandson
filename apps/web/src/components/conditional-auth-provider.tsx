'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { AuthProvider } from '@/contexts/msal-auth-provider';

export interface ConditionalAuthProviderProps {
  children: React.ReactNode;
}

export function ConditionalAuthProvider({ children }: ConditionalAuthProviderProps) {
  const pathname = usePathname();
  
  // Apply MSAL AuthProvider to admin, teaching, and trainer routes
  // Learner routes (/app/*) should use their own authentication
  const isAdminRoute = pathname?.startsWith('/admin');
  const isTeachingRoute = pathname?.startsWith('/teaching');
  const isTrainerRoute = pathname?.startsWith('/trainer');
  
  if (isAdminRoute || isTeachingRoute || isTrainerRoute) {
    // For admin, teaching, and trainer routes, wrap with MSAL AuthProvider
    return <AuthProvider>{children}</AuthProvider>;
  }
  
  // For all other routes (including learner routes), don't apply MSAL
  return <>{children}</>;
}