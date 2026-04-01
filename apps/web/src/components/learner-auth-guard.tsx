'use client'

import { ReactNode } from 'react'
import { useLearnerAuth } from '@/contexts/learner-auth-provider'
import { Loader2 } from 'lucide-react'

interface LearnerAuthGuardProps {
  children: ReactNode
}

export function LearnerAuthGuard({ children }: LearnerAuthGuardProps) {
  const { isLoading, isAuthenticated } = useLearnerAuth()

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-surface-100">
        <div className="flex flex-col items-center space-y-4">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20">
            <Loader2 className="h-8 w-8 text-primary animate-spin" />
          </div>
          <div className="text-center space-y-2">
            <h2 className="text-xl font-semibold text-foreground">Loading...</h2>
            <p className="text-sm text-muted-foreground">
              Verifying your session
            </p>
          </div>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-surface-100">
        <div className="flex flex-col items-center space-y-4">
          <div className="text-center space-y-2">
            <h2 className="text-xl font-semibold text-foreground">Access Denied</h2>
            <p className="text-sm text-muted-foreground">
              Redirecting to login...
            </p>
          </div>
        </div>
      </div>
    )
  }

  return <>{children}</>
}