import { useState, useEffect, useCallback } from 'react'
import { apiClient } from '@/lib/api-client'
import { toast } from 'sonner'

export interface MaterialCompletionStatus {
  id: string
  title: string
  completionPercent: number
  isComplete: boolean
  isReadyForCompletion: boolean
  completedAt?: Date
  validationErrors: string[]
  canBeCompleted: boolean
}

export interface LessonCompletionStatus {
  id: string
  title: string
  completionPercent: number
  isCompletable: boolean
  isComplete: boolean
  completedAt?: Date
  materials: MaterialCompletionStatus[]
  totalMaterials: number
  completedMaterials: number
  validationIssues: string[]
  canBeCompleted: boolean
  nextRequiredActions: string[]
}

export interface LessonProgressBreakdown {
  id: string
  title: string
  overallProgress: number
  materialProgress: Array<{
    id: string
    title: string
    completionPercent: number
    isComplete: boolean
    progressContribution: number
  }>
  completionRequirements: {
    allMaterialsReady: boolean
    completionPercentageValid: boolean
    noValidationErrors: boolean
  }
  estimatedTimeToComplete?: number
}

export function useLessonCompletionStatus(lessonId: string | null) {
  const [status, setStatus] = useState<LessonCompletionStatus | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchStatus = useCallback(async () => {
    if (!lessonId) return

    setIsLoading(true)
    setError(null)
    
    try {
      const response = await fetch(`/api/completion/lessons/${lessonId}/status`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })
      
      if (!response.ok) {
        throw new Error(`Failed to fetch completion status: ${response.statusText}`)
      }
      
      const data = await response.json()
      setStatus(data)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch completion status'
      setError(errorMessage)
      console.error('Error fetching lesson completion status:', err)
    } finally {
      setIsLoading(false)
    }
  }, [lessonId])

  useEffect(() => {
    fetchStatus()
  }, [fetchStatus])

  const markLessonComplete = useCallback(async () => {
    if (!lessonId) return false

    try {
      const response = await fetch(`/api/completion/lessons/${lessonId}/complete`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json'
        }
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || `Failed to complete lesson: ${response.statusText}`)
      }
      
      const updatedStatus = await response.json()
      setStatus(updatedStatus)
      toast.success('Lesson marked as complete!')
      return true
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to complete lesson'
      toast.error(`Cannot complete lesson: ${errorMessage}`)
      return false
    }
  }, [lessonId])

  const markMaterialComplete = useCallback(async (materialId: string) => {
    try {
      const response = await fetch(`/api/completion/materials/${materialId}/complete`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json'
        }
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || `Failed to complete material: ${response.statusText}`)
      }
      
      toast.success('Lesson item marked as complete!')
      
      // Refresh lesson status after material completion
      await fetchStatus()
      return true
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to complete material'
      toast.error(`Cannot complete lesson item: ${errorMessage}`)
      return false
    }
  }, [fetchStatus])

  const validateLessonCompletion = useCallback(async () => {
    if (!lessonId) return null

    try {
      const response = await fetch(`/api/completion/lessons/${lessonId}/validate`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })
      
      if (!response.ok) {
        throw new Error(`Failed to validate lesson: ${response.statusText}`)
      }
      
      return await response.json()
    } catch (err) {
      console.error('Error validating lesson completion:', err)
      return null
    }
  }, [lessonId])

  return {
    status,
    isLoading,
    error,
    refetch: fetchStatus,
    markLessonComplete,
    markMaterialComplete,
    validateLessonCompletion
  }
}

export function useLessonProgressBreakdown(lessonId: string | null) {
  const [progress, setProgress] = useState<LessonProgressBreakdown | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchProgress = useCallback(async () => {
    if (!lessonId) return

    setIsLoading(true)
    setError(null)
    
    try {
      const response = await fetch(`/api/completion/lessons/${lessonId}/progress`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })
      
      if (!response.ok) {
        throw new Error(`Failed to fetch progress: ${response.statusText}`)
      }
      
      const data = await response.json()
      setProgress(data)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch progress'
      setError(errorMessage)
      console.error('Error fetching lesson progress:', err)
    } finally {
      setIsLoading(false)
    }
  }, [lessonId])

  useEffect(() => {
    fetchProgress()
  }, [fetchProgress])

  return {
    progress,
    isLoading,
    error,
    refetch: fetchProgress
  }
}