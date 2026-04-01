'use client'

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { apiClient } from '@/lib/api-client'
import { toast } from 'sonner'

interface LearnerUser {
  id: string
  email: string
  name: string
  role: string
  isActive?: boolean
}

interface LearnerAuthContextType {
  user: LearnerUser | null
  isLoading: boolean
  isAuthenticated: boolean
  logout: () => Promise<void>
  checkAuth: () => Promise<void>
}

const LearnerAuthContext = createContext<LearnerAuthContextType | undefined>(undefined)

interface LearnerAuthProviderProps {
  children: ReactNode
}

export function LearnerAuthProvider({ children }: LearnerAuthProviderProps) {
  const [user, setUser] = useState<LearnerUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()
  const pathname = usePathname()

  const checkAuth = async () => {
    try {
      // Try to get current user - HttpOnly cookies are sent automatically with requests
      const currentUser = await apiClient.getCurrentUser()
      
      // Only allow learners (role !== 'admin' or 'instructor')
      if (currentUser.role === 'admin' || currentUser.role === 'instructor') {
        setUser(null)
        if (pathname.startsWith('/app/')) {
          router.replace('/login')
        }
        return
      }
      
      setUser(currentUser)
    } catch (error) {
      console.error('Auth check failed:', error)
      setUser(null)
      
      // Clear any pending email from localStorage
      localStorage.removeItem('pending-email')
      
      // Redirect to login if trying to access protected routes
      if (pathname.startsWith('/app/')) {
        router.replace('/login')
      }
    } finally {
      setIsLoading(false)
    }
  }

  const logout = async () => {
    try {
      await apiClient.logout()
    } catch (error) {
      console.error('Logout error:', error)
    } finally {
      setUser(null)
      localStorage.removeItem('pending-email')
      toast.success('Logged out successfully')
      router.push('/login')
    }
  }

  useEffect(() => {
    checkAuth()
    
    // Listen for storage events to sync auth state across tabs
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'auth-change') {
        checkAuth()
      }
    }
    
    window.addEventListener('storage', handleStorageChange)
    
    return () => {
      window.removeEventListener('storage', handleStorageChange)
    }
  }, [])

  // Handle route protection
  useEffect(() => {
    if (isLoading) return

    const isProtectedRoute = pathname.startsWith('/app/')
    const isAuthRoute = pathname === '/login' || pathname === '/register' || pathname === '/otp'

    if (isProtectedRoute && !user) {
      // Redirect unauthenticated users to login
      router.replace('/login')
    } else if (isAuthRoute && user) {
      // Redirect authenticated users away from auth pages
      router.replace('/app/dashboard')
    }
  }, [user, isLoading, pathname, router])

  // Smart 401 interceptor - distinguishes between auth failures and RBAC denials
  useEffect(() => {
    const originalFetch = window.fetch
    
    window.fetch = async (...args) => {
      const response = await originalFetch(...args)
      
      if (response.status === 401 && user) {
        // Clone the response to read it without consuming the original
        const clonedResponse = response.clone()
        
        try {
          const errorData = await clonedResponse.text()
          let shouldLogout = true
          
          // Check if this is an RBAC denial (not an auth failure)
          if (errorData) {
            try {
              const parsed = JSON.parse(errorData)
              const message = parsed.message || parsed.error || ''
              
              // Don't logout for RBAC denials
              if (message.includes('Access denied') || 
                  message.includes('required roles') ||
                  message.includes('Forbidden') ||
                  parsed.statusCode === 403) {
                shouldLogout = false
                console.warn('RBAC access denied (not logging out):', message)
                // Show friendly toast once for RBAC denial
                toast.info('You don\'t have access to this content', { id: 'rbac-denial' })
              }
            } catch (e) {
              // If we can't parse, check raw message
              if (errorData.includes('Access denied') || 
                  errorData.includes('RolesGuard') ||
                  errorData.includes('Forbidden')) {
                shouldLogout = false
                console.warn('RBAC access denied (not logging out):', errorData)
                toast.info('You don\'t have access to this content', { id: 'rbac-denial' })
              }
            }
          }
          
          if (shouldLogout) {
            console.log('Session expired or invalid token, logging out...')
            setUser(null)
            localStorage.removeItem('pending-email')
            toast.error('Session expired. Please log in again.')
            router.push('/login')
          }
        } catch (e) {
          // If we can't read the response, assume it's a real auth failure
          console.log('Auth error (could not parse response), logging out...')
          setUser(null)
          localStorage.removeItem('pending-email')
          toast.error('Session expired. Please log in again.')
          router.push('/login')
        }
      }
      
      return response
    }

    return () => {
      window.fetch = originalFetch
    }
  }, [user, router])

  const value: LearnerAuthContextType = {
    user,
    isLoading,
    isAuthenticated: !!user,
    logout,
    checkAuth
  }

  return (
    <LearnerAuthContext.Provider value={value}>
      {children}
    </LearnerAuthContext.Provider>
  )
}

export function useLearnerAuth() {
  const context = useContext(LearnerAuthContext)
  if (context === undefined) {
    throw new Error('useLearnerAuth must be used within a LearnerAuthProvider')
  }
  return context
}