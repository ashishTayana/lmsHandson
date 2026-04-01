'use client'

import { useState, useEffect, useRef } from 'react'
import { apiClient } from '@/lib/api-client'
import { useLearnerAuth } from '@/contexts/learner-auth-provider'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/error'
import { getFirstName, createSummaryCardsData } from '@/lib/dashboard-utils'
import { SummaryCards } from '@/components/learner/dashboard/SummaryCards'
import { ContinueLearning } from '@/components/learner/dashboard/ContinueLearning'
import { InsightsCard } from '@/components/learner/dashboard/InsightsCard'
import { QuickActions } from '@/components/learner/dashboard/QuickActions'
import type { LearnerDashboard } from '@/types/learner'

// Initial empty dashboard data - will be populated from API
const initialDashboardData: LearnerDashboard = {
  profile: {
    name: '',
    email: '',
    avatarUrl: null,
  },
  progress: {
    totalCourses: 0,
    completedLessons: 0,
    passedQuizzes: 0,
    certificates: 0,
  },
  coursesStrip: [],
}

export default function LearnerDashboard() {
  const [dashboardData, setDashboardData] = useState<LearnerDashboard>(initialDashboardData)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { user } = useLearnerAuth()
  const abortControllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    loadDashboardData()
    
    return () => {
      // Cleanup: abort any ongoing requests
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
    }
  }, [])

  const loadDashboardData = async () => {
    try {
      // Abort any previous request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
      
      // Create new abort controller for this request
      abortControllerRef.current = new AbortController()
      
      setIsLoading(true)
      setError(null)
      const data = await apiClient.getLearnerDashboard()
      
      // Only update state if request wasn't aborted
      if (!abortControllerRef.current.signal.aborted) {
        setDashboardData(data)
      }
    } catch (error) {
      // Don't show error if request was aborted (component unmounted)
      if (error instanceof Error && error.name === 'AbortError') {
        return
      }
      
      console.error('Failed to load dashboard data:', error)
      const errorMessage = getApiErrorMessage(error)
      
      // Only update state if request wasn't aborted
      if (!abortControllerRef.current?.signal.aborted) {
        setError(errorMessage)
        toast.error('Failed to load dashboard data. Please try again.')
      }
    } finally {
      // Only update loading state if request wasn't aborted
      if (!abortControllerRef.current?.signal.aborted) {
        setIsLoading(false)
      }
    }
  }

  const handleRetry = () => {
    loadDashboardData()
  }

  // Use coursesStrip from API response (already formatted correctly)
  const coursesForCards = dashboardData.coursesStrip || []
  
  // Create summary cards data
  const summaryCardsData = createSummaryCardsData(dashboardData.progress)

  // Loading state
  if (isLoading) {
    return (
      <div className="space-y-8">
        <div className="space-y-2">
          <div className="h-8 bg-muted/20 rounded-lg w-96 animate-pulse"></div>
          <div className="h-5 bg-muted/20 rounded-lg w-80 animate-pulse"></div>
        </div>
        
        <SummaryCards loading={true} />
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <ContinueLearning loading={true} />
          </div>
          <div className="space-y-6">
            <InsightsCard title="Recent Activity" ctaText="View Progress" href="/app/progress" />
            <InsightsCard title="Achievements" ctaText="View Certificates" href="/app/certificates" />
          </div>
        </div>
        
        <QuickActions />
      </div>
    )
  }

  // Error state  
  if (error) {
    return (
      <div className="space-y-8">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-foreground">
            Welcome back, {getFirstName(user?.name)}! 👋
          </h1>
          <p className="text-lg text-destructive">
            {error}
          </p>
        </div>
        
        <SummaryCards data={summaryCardsData} />
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <ContinueLearning courses={[]} />
          </div>
          <div className="space-y-6">
            <InsightsCard title="Recent Activity" ctaText="View Progress" href="/app/progress" />
            <InsightsCard title="Achievements" ctaText="View Certificates" href="/app/certificates" />
          </div>
        </div>
        
        <QuickActions />
      </div>
    )
  }

  // Empty state
  if (dashboardData.coursesStrip?.length === 0 && !isLoading) {
    return (
      <div className="space-y-8">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-foreground">
            Welcome to Orion LMS, {getFirstName(user?.name)}! 🎓
          </h1>
          <p className="text-lg text-muted-foreground">
            Start your learning journey today
          </p>
        </div>
        
        <SummaryCards data={summaryCardsData} />
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <ContinueLearning courses={[]} />
          </div>
          <div className="space-y-6">
            <InsightsCard title="Recent Activity" ctaText="View Progress" href="/app/progress" />
            <InsightsCard title="Achievements" ctaText="View Certificates" href="/app/certificates" />
          </div>
        </div>
        
        <QuickActions />
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-foreground">
          Welcome back, {getFirstName(user?.name)}! 👋
        </h1>
        <p className="text-lg text-muted-foreground">
          Continue your learning journey and track your progress
        </p>
      </div>

      {/* Progress Overview */}
      <SummaryCards data={summaryCardsData} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Continue Learning */}
        <div className="lg:col-span-2">
          <ContinueLearning courses={coursesForCards} />
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <InsightsCard title="Recent Activity" ctaText="View Progress" href="/app/progress" />
          <InsightsCard title="Achievements" ctaText="View Certificates" href="/app/certificates" />
        </div>
      </div>

      {/* Quick Actions */}
      <QuickActions />
    </div>
  )
}