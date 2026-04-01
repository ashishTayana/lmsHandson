'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { apiClient } from '@/lib/api-client'
import { toast } from 'sonner'
import { BookOpen, Loader2, AlertCircle, CheckCircle2, Mail, ArrowLeft } from 'lucide-react'

export default function OTPPage() {
  const [otp, setOtp] = useState('')
  const [email, setEmail] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [error, setError] = useState('')
  const [resendCooldown, setResendCooldown] = useState(0)
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    // Get email from localStorage (set by login or register)
    const pendingEmail = localStorage.getItem('pending-email')
    if (!pendingEmail) {
      // No pending email, redirect to login
      router.replace('/login')
      return
    }
    setEmail(pendingEmail)

    // Auto-focus on OTP input
    if (inputRef.current) {
      inputRef.current.focus()
    }
  }, [router])

  useEffect(() => {
    // Cooldown timer for resend button
    if (resendCooldown > 0) {
      const timer = setTimeout(() => {
        setResendCooldown(resendCooldown - 1)
      }, 1000)
      return () => clearTimeout(timer)
    }
    return undefined
  }, [resendCooldown])

  const handleOTPSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    
    if (otp.length !== 6) {
      setError('Please enter the complete 6-digit verification code.')
      return
    }

    setIsLoading(true)
    setError('')

    try {
      await apiClient.verifyOTP(email, otp)
      
      // Clear the pending email
      localStorage.removeItem('pending-email')
      
      // Success toast
      toast.success('Email verified successfully!')
      
      // Trigger auth state refresh across tabs by setting localStorage event
      localStorage.setItem('auth-change', Date.now().toString())
      localStorage.removeItem('auth-change')
      
      // Small delay to ensure cookie is set before redirect
      await new Promise(resolve => setTimeout(resolve, 100))
      
      // Redirect to dashboard
      router.replace('/app/dashboard')
    } catch (error) {
      console.error('OTP verification error:', error)
      const errorMessage = error instanceof Error ? error.message : 'Invalid verification code. Please try again.'
      setError(errorMessage)
      toast.error(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }

  const handleResendOTP = async () => {
    if (resendCooldown > 0) return

    setIsResending(true)
    setError('')
    
    try {
      await apiClient.resendOTP(email)
      toast.success('New verification code sent to your email!')
      setResendCooldown(60) // 60 second cooldown
    } catch (error) {
      console.error('Resend OTP error:', error)
      const errorMessage = error instanceof Error ? error.message : 'Failed to resend verification code.'
      setError(errorMessage)
      toast.error(errorMessage)
    } finally {
      setIsResending(false)
    }
  }

  const handleOTPChange = (value: string) => {
    // Only allow digits, max 6 characters
    const numericValue = value.replace(/\D/g, '').slice(0, 6)
    setOtp(numericValue)
    setError('')
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault()
    const pastedData = e.clipboardData.getData('text')
    const numericValue = pastedData.replace(/\D/g, '').slice(0, 6)
    setOtp(numericValue)
    setError('')
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Submit on Enter if OTP is complete
    if (e.key === 'Enter' && otp.length === 6) {
      handleOTPSubmit(e as any)
    }
  }

  const handleBackToLogin = () => {
    localStorage.removeItem('pending-email')
    router.push('/login')
  }

  if (!email) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex items-center space-x-2 text-primary">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span>Loading...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-surface-100 to-surface-200 py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 animate-clean-pulse">
            <BookOpen className="w-8 h-8 text-primary" />
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-bold text-foreground">Verify Your Email</h1>
            <p className="text-muted-foreground">
              Enter the 6-digit code sent to your email
            </p>
          </div>
        </div>

        {/* OTP Card */}
        <Card className="glass-panel border-primary/20 shadow-2xl">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-semibold">Email Verification</CardTitle>
            <CardDescription>
              Please check your email and enter the verification code
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Email Display */}
            <div className="text-center glass-subtle rounded-lg p-4">
              <Mail className="h-8 w-8 text-primary mx-auto mb-2" />
              <p className="text-sm text-muted-foreground mb-1">
                Verification code sent to:
              </p>
              <p className="text-sm font-medium text-foreground">{email}</p>
            </div>

            <form onSubmit={handleOTPSubmit} className="space-y-4">
              {error && (
                <div className="glass-subtle border-destructive/20 text-destructive rounded-lg p-4 flex items-start space-x-3">
                  <AlertCircle className="h-5 w-5 mt-0.5 flex-shrink-0" />
                  <p className="text-sm">{error}</p>
                </div>
              )}
              
              <div className="space-y-2">
                <Label htmlFor="otp" className="text-foreground font-medium">Verification Code</Label>
                <Input
                  ref={inputRef}
                  id="otp"
                  type="text"
                  value={otp}
                  onChange={(e) => handleOTPChange(e.target.value)}
                  onPaste={handlePaste}
                  onKeyDown={handleKeyDown}
                  required
                  placeholder="000000"
                  className="glass h-16 bg-surface-100/50 border-border/50 focus:border-primary/50 focus:glass-hover text-center text-2xl tracking-[0.5em] font-mono"
                  disabled={isLoading}
                  maxLength={6}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  aria-busy={isLoading}
                />
                <p className="text-xs text-muted-foreground text-center">
                  Enter the 6-digit code from your email
                </p>
              </div>

              <Button 
                type="submit" 
                className="w-full h-12 glass-primary font-medium" 
                disabled={isLoading || otp.length !== 6}
                aria-busy={isLoading}
              >
                {isLoading ? (
                  <div className="flex items-center space-x-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Verifying...</span>
                  </div>
                ) : (
                  'Verify Email'
                )}
              </Button>
            </form>

            {/* Resend Section */}
            <div className="text-center space-y-3 pt-4 border-t border-border/20">
              <p className="text-sm text-muted-foreground">
                Didn't receive the code?
              </p>
              <Button 
                variant="ghost"
                size="sm"
                onClick={handleResendOTP}
                disabled={isResending || resendCooldown > 0}
                className="glass-card"
                aria-busy={isResending}
              >
                {isResending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Sending...
                  </>
                ) : resendCooldown > 0 ? (
                  `Resend in ${resendCooldown}s`
                ) : (
                  'Resend Code'
                )}
              </Button>
            </div>

            {/* Back to Login */}
            <div className="text-center pt-2">
              <Button 
                variant="ghost" 
                size="sm"
                onClick={handleBackToLogin}
                className="text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Login
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Footer */}
        <div className="text-center">
          <p className="text-sm text-muted-foreground">
            Having trouble? Contact support for assistance
          </p>
        </div>
      </div>
    </div>
  )
}