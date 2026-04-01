'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { apiClient } from '@/lib/api-client'
import { toast } from 'sonner'
import { BookOpen, Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react'

export default function RegisterPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: ''
  })
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  const validatePhone = (phone: string) => {
    const phoneRegex = /^[\+\d]{8,15}$/
    return phoneRegex.test(phone)
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')

    // Basic client-side validation
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.')
      setIsLoading(false)
      return
    }

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters long.')
      setIsLoading(false)
      return
    }

    if (!formData.phone.trim()) {
      setError('Phone number is required.')
      setIsLoading(false)
      return
    }

    if (!validatePhone(formData.phone)) {
      setError('Phone number must contain only digits and + sign, between 8-15 characters.')
      setIsLoading(false)
      return
    }

    try {
      const normalizedEmail = formData.email.toLowerCase().trim()
      const registrationData = {
        ...formData,
        email: normalizedEmail
      }
      
      await apiClient.registerLearner(registrationData)
      
      // Registration successful, automatically send OTP
      try {
        await apiClient.resendOTP(normalizedEmail)
        localStorage.setItem('pending-email', normalizedEmail)
        toast.success("We've emailed a 6-digit code. It expires in 5 minutes.")
        router.push('/otp')
      } catch (otpError) {
        console.error('OTP sending error:', otpError)
        // Still redirect to OTP page but show error
        localStorage.setItem('pending-email', normalizedEmail)
        toast.error('Registration successful but failed to send verification code. Please try resending.')
        router.push('/otp')
      }
    } catch (error) {
      console.error('Registration error:', error)
      const errorMessage = error instanceof Error ? error.message : 'Registration failed. Please try again.'
      setError(errorMessage)
      toast.error(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }

  const handleInputChange = (field: keyof typeof formData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    setError('') // Clear errors when user types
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
            <h1 className="text-3xl font-bold text-foreground">Create Your Account</h1>
            <p className="text-muted-foreground">
              Join thousands of learners and start your journey
            </p>
          </div>
        </div>

        {/* Registration Card */}
        <Card className="glass-panel border-primary/20 shadow-2xl">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-semibold">Learner Registration</CardTitle>
            <CardDescription>
              Fill in your details to get started with learning
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <form onSubmit={handleRegister} className="space-y-4">
              {error && (
                <div className="glass-subtle border-destructive/20 text-destructive rounded-lg p-4 flex items-start space-x-3">
                  <AlertCircle className="h-5 w-5 mt-0.5 flex-shrink-0" />
                  <p className="text-sm">{error}</p>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="name" className="text-foreground font-medium">Full Name</Label>
                <Input
                  id="name"
                  type="text"
                  value={formData.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  required
                  placeholder="Enter your full name"
                  className="glass h-12 bg-surface-100/50 border-border/50 focus:border-primary/50 focus:glass-hover"
                  disabled={isLoading}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email" className="text-foreground font-medium">Email address</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  required
                  placeholder="Enter your email address"
                  className="glass h-12 bg-surface-100/50 border-border/50 focus:border-primary/50 focus:glass-hover"
                  disabled={isLoading}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone" className="text-foreground font-medium">Phone Number</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => {
                    // Filter input to only allow digits and + sign
                    const filteredValue = e.target.value.replace(/[^0-9+]/g, '');
                    handleInputChange('phone', filteredValue);
                  }}
                  onKeyDown={(e) => {
                    // Prevent non-numeric keys except backspace, delete, tab, escape, enter, and +
                    if (!/[0-9+]/.test(e.key) && 
                        !['Backspace', 'Delete', 'Tab', 'Escape', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
                      e.preventDefault();
                    }
                  }}
                  required
                  placeholder="Enter your phone number"
                  className="glass h-12 bg-surface-100/50 border-border/50 focus:border-primary/50 focus:glass-hover"
                  disabled={isLoading}
                />
                <p className="text-xs text-muted-foreground">
                  Only digits and + sign allowed (8-15 characters)
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-foreground font-medium">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    required
                    placeholder="Create a strong password"
                    className="glass h-12 bg-surface-100/50 border-border/50 focus:border-primary/50 focus:glass-hover pr-12"
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    disabled={isLoading}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Must be at least 8 characters long
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-foreground font-medium">Confirm Password</Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={formData.confirmPassword}
                    onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
                    required
                    placeholder="Confirm your password"
                    className="glass h-12 bg-surface-100/50 border-border/50 focus:border-primary/50 focus:glass-hover pr-12"
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    disabled={isLoading}
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button 
                type="submit" 
                className="w-full h-12 glass-primary font-medium" 
                disabled={isLoading}
                aria-busy={isLoading}
              >
                {isLoading ? (
                  <div className="flex items-center space-x-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Creating account...</span>
                  </div>
                ) : (
                  'Create Account'
                )}
              </Button>
            </form>

            {/* Footer Links */}
            <div className="pt-6 border-t border-border/20">
              <div className="text-center space-y-4">
                <p className="text-sm text-muted-foreground">
                  Already have an account?{' '}
                  <Link href="/login" className="font-medium text-primary hover:text-primary/80 transition-colors">
                    Sign in here
                  </Link>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Footer */}
        <div className="text-center">
          <p className="text-sm text-muted-foreground">
            <Link href="/" className="hover:text-foreground transition-colors">
              ← Back to Homepage
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}