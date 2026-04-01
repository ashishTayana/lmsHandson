'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2, UserPlus, AlertTriangle, ArrowRight, AlertCircle } from 'lucide-react'
import { apiClient, InvitationValidationResponse } from '@/lib/api-client'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'

const MIN_PASSWORD_LENGTH = 8

type InvitationState = 'loading' | 'ready' | 'expired' | 'error'

export default function InvitationPage() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [state, setState] = useState<InvitationState>('loading')
  const [details, setDetails] = useState<InvitationValidationResponse | null>(null)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitInFlight, setSubmitInFlight] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const token = useMemo(() => searchParams.get('token') || '', [searchParams])
  const learnerId = useMemo(() => searchParams.get('learnerId') || undefined, [searchParams])

  const redirectToLogin = useCallback((message: string) => {
    toast.info(message)
    router.replace('/login')
  }, [router])

  const loadInvitation = useCallback(async () => {
    if (!token) {
      setErrorMessage('Invitation link is missing the security token.')
      setState('error')
      return
    }

    setState('loading')
    setErrorMessage(null)

    try {
      const invitation = await apiClient.validateInvitation(token, learnerId)
      setDetails(invitation)
      setState('ready')
    } catch (error: any) {
      const status = error?.status as number | undefined

      if (status === 409) {
        redirectToLogin('Your invitation is already activated. Please log in to continue.')
        return
      }

      if (status === 404) {
        redirectToLogin('Invitation not found or already used. Please log in with your credentials.')
        return
      }

      if (status === 410) {
        setState('expired')
        return
      }

      setErrorMessage(error?.message || 'Something went wrong while validating your invitation.')
      setState('error')
    }
  }, [token, learnerId, redirectToLogin])

  useEffect(() => {
    void loadInvitation()
  }, [loadInvitation])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!token) {
      toast.error('Missing invitation token.')
      return
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      toast.error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`)
      return
    }

    if (password !== confirmPassword) {
      toast.error('Passwords do not match.')
      return
    }

    setSubmitInFlight(true)
    try {
      const user = await apiClient.acceptInvitation(token, password)
      toast.success(`Welcome aboard, ${user.name}!`)
      router.push('/app/dashboard')
    } catch (error: any) {
      const status = error?.status as number | undefined

      if (status === 409) {
        redirectToLogin('This invitation has already been used. Please log in with your credentials.')
        return
      }

      if (status === 404) {
        redirectToLogin('Invitation not found or already used. Please log in with your credentials.')
        return
      }

      if (status === 410) {
        setState('expired')
      }

      toast.error(error?.message || 'Unable to complete your invitation. Please try again.')
    } finally {
      setSubmitInFlight(false)
    }
  }

  const renderCardBody = () => {
    if (state === 'loading') {
      return (
        <div className="flex flex-col items-center gap-4 py-10">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 border border-primary/20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
          <p className="text-sm text-muted-foreground">Validating your invitation…</p>
        </div>
      )
    }

    if (state === 'ready' && details) {
      return (
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground">Full Name</Label>
              <Input
                value={details.name ?? ''}
                readOnly
                aria-readonly="true"
                className="glass h-12 bg-surface-100/60 border-border/40 text-foreground cursor-default"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground">Email Address</Label>
              <Input
                value={details.email ?? ''}
                readOnly
                aria-readonly="true"
                className="glass h-12 bg-surface-100/60 border-border/40 text-foreground cursor-default"
              />
            </div>
          </div>

          {details.expiresAt && (
            <p className="text-xs text-muted-foreground text-center">
              Invitation link expires on{' '}
              <span className="font-medium text-foreground">
                {new Date(details.expiresAt).toLocaleString()}
              </span>
            </p>
          )}

          <div className="grid gap-4">
            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-medium text-foreground">Create Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                value={password}
                minLength={MIN_PASSWORD_LENGTH}
                onChange={(event) => setPassword(event.target.value)}
                required
                className="glass h-12 bg-surface-100/50 border-border/50 focus:border-primary/50 focus:glass-hover"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="text-sm font-medium text-foreground">Confirm Password</Label>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                minLength={MIN_PASSWORD_LENGTH}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
                className="glass h-12 bg-surface-100/50 border-border/50 focus:border-primary/50 focus:glass-hover"
              />
            </div>
          </div>

          <Button type="submit" disabled={submitInFlight} className="h-12 w-full gap-2 text-base">
            {submitInFlight ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Securing your account…
              </>
            ) : (
              <>
                Start Learning
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </form>
      )
    }

    if (state === 'expired') {
      return (
        <div className="space-y-4 text-center py-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30">
            <AlertTriangle className="h-8 w-8 text-amber-500" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-foreground">Invitation expired</h2>
            <p className="text-sm text-muted-foreground">
              This invitation link has expired. Please contact your counsellor to request a new invitation.
            </p>
          </div>
          <Button variant="outline" onClick={() => router.push('/login')} className="h-11">
            Go to Login
          </Button>
        </div>
      )
    }

    return (
      <div className="space-y-4 text-center py-8">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-destructive/10 border border-destructive/30">
          <AlertCircle className="h-8 w-8 text-destructive" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-foreground">Unable to process invitation</h2>
          <p className="text-sm text-muted-foreground">
            {errorMessage || 'An unexpected error occurred while verifying your invitation. Please try again.'}
          </p>
        </div>
        <Button variant="outline" onClick={loadInvitation} className="h-11">
          Try Again
        </Button>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-surface-100 to-surface-200 py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center space-y-4">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 animate-clean-pulse">
            <UserPlus className="w-8 h-8 text-primary" />
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-bold text-foreground">Complete Your Account</h1>
            <p className="text-muted-foreground">
              Finish setting up your learner profile to start exploring courses
            </p>
          </div>
        </div>

        <Card className="glass-panel border-primary/20 shadow-2xl">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-semibold">Verify Details & Set Password</CardTitle>
            <CardDescription>
              Your counsellor has already shared these details with us
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {renderCardBody()}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
