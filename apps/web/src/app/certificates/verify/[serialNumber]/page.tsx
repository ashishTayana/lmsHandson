'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { PublicApiClient } from '@/lib/api-client'
import {
  BookOpen,
  Search,
  CheckCircle2,
  XCircle,
  Calendar,
  User,
  GraduationCap,
  Building2,
  ArrowLeft,
  Copy,
  Share2,
  Download,
  Loader2,
  AlertCircle
} from 'lucide-react'

interface CertificateVerificationResult {
  isValid: boolean
  certificate?: {
    serialNo: string
    recipientName: string
    courseTitle: string
    issuedAt: Date
    organizationName: string
  }
  error?: string
}

export default function CertificateVerificationPage() {
  const params = useParams()
  const serialNumber = params.serialNumber as string
  const [verificationResult, setVerificationResult] = useState<CertificateVerificationResult | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [customSerialNumber, setCustomSerialNumber] = useState('')
  const publicApiClient = new PublicApiClient()

  const verifyCertificate = async (serialNo: string) => {
    if (!serialNo || serialNo.trim() === '') {
      setError('Please enter a certificate serial number')
      return
    }

    try {
      setIsLoading(true)
      setError(null)
      const result = await publicApiClient.verifyCertificate(serialNo.trim())
      setVerificationResult(result)
    } catch (error) {
      console.error('Certificate verification failed:', error)
      const errorMessage = error instanceof Error ? error.message : 'Failed to verify certificate'
      setError(errorMessage)
      
      // Set a failed verification result
      setVerificationResult({
        isValid: false,
        error: errorMessage
      })
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (serialNumber && serialNumber !== 'verify') {
      // URL-decode the serial number in case it contains special characters
      const decodedSerialNumber = decodeURIComponent(serialNumber)
      setCustomSerialNumber(decodedSerialNumber)
      verifyCertificate(decodedSerialNumber)
    } else {
      setIsLoading(false)
    }
  }, [serialNumber])

  const handleVerify = () => {
    if (customSerialNumber.trim()) {
      // Update URL without causing a page reload
      const newUrl = `/certificates/verify/${encodeURIComponent(customSerialNumber.trim())}`
      window.history.replaceState(null, '', newUrl)
      verifyCertificate(customSerialNumber.trim())
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleVerify()
    }
  }

  const copySerialNumber = () => {
    if (verificationResult?.certificate?.serialNo) {
      navigator.clipboard.writeText(verificationResult.certificate.serialNo)
    }
  }

  const shareVerification = () => {
    if (verificationResult?.certificate?.serialNo) {
      const shareUrl = window.location.href
      navigator.clipboard.writeText(shareUrl)
    }
  }

  const formatDate = (date: Date | string) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-surface-100 to-surface-200">
      {/* Navigation Header */}
      <header className="sticky top-0 z-50 glass-card border-b border-border/20">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                <BookOpen className="h-6 w-6 text-primary" />
              </div>
              <div>
                <Link href="/" className="text-xl font-bold text-foreground hover:text-primary">
                  Tayana Academy
                </Link>
                <p className="text-xs text-muted-foreground">Certificate Verification</p>
              </div>
            </div>
            <nav className="hidden md:flex items-center space-x-6">
              <Link href="/" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                Home
              </Link>
              <Link href="/courses" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                Courses
              </Link>
              <div className="flex items-center space-x-2">
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/login">Sign In</Link>
                </Button>
                <Button size="sm" asChild className="glass-primary">
                  <Link href="/register">Get Started</Link>
                </Button>
              </div>
            </nav>
            <Button variant="ghost" size="sm" asChild className="md:hidden">
              <Link href="/">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Back Button */}
        <div className="mb-8">
          <Button variant="ghost" asChild className="glass">
            <Link href="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Home
            </Link>
          </Button>
        </div>

        {/* Header */}
        <div className="text-center mb-12">
          <div className="w-20 h-20 rounded-3xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto mb-6">
            <GraduationCap className="h-10 w-10 text-primary" />
          </div>
          <h1 className="text-4xl lg:text-5xl font-bold text-foreground mb-4">
            Certificate <span className="text-primary">Verification</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Verify the authenticity of certificates issued by Tayana Academy.
          </p>
        </div>

        {/* Verification Input */}
        <Card className="glass-card mb-8">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Search className="h-5 w-5 text-primary" />
              <span>Enter Certificate Serial Number</span>
            </CardTitle>
            <CardDescription>
              Enter the serial number from your certificate to verify its authenticity.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4">
              <div className="flex-1">
                <Input
                  placeholder="e.g., TA-2024-WD-001234"
                  value={customSerialNumber}
                  onChange={(e) => setCustomSerialNumber(e.target.value)}
                  onKeyPress={handleKeyPress}
                  className="glass bg-surface-100/50"
                  disabled={isLoading}
                />
              </div>
              <Button 
                onClick={handleVerify} 
                disabled={isLoading || !customSerialNumber.trim()}
                className="glass-primary"
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <Search className="mr-2 h-4 w-4" />
                    Verify
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Loading State */}
        {isLoading && serialNumber && serialNumber !== 'verify' && (
          <Card className="glass-card">
            <CardContent className="p-12 text-center space-y-4">
              <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
              <div className="space-y-2">
                <h3 className="text-xl font-semibold text-foreground">Verifying Certificate</h3>
                <p className="text-muted-foreground">
                  Please wait while we verify certificate #{serialNumber}...
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Error State */}
        {error && !isLoading && (
          <Card className="glass-card border-destructive/20">
            <CardContent className="p-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center justify-center mx-auto">
                <AlertCircle className="h-8 w-8 text-destructive" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-semibold text-foreground">Verification Error</h3>
                <p className="text-muted-foreground">{error}</p>
              </div>
              <Button onClick={() => handleVerify()} className="glass-primary">
                Try Again
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Verification Results */}
        {verificationResult && !isLoading && (
          <Card className={`glass-card ${verificationResult.isValid ? 'border-success/20' : 'border-destructive/20'}`}>
            <CardContent className="p-8">
              <div className="text-center mb-8">
                <div className={`w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-4 ${
                  verificationResult.isValid 
                    ? 'bg-success/10 border border-success/20' 
                    : 'bg-destructive/10 border border-destructive/20'
                }`}>
                  {verificationResult.isValid ? (
                    <CheckCircle2 className="h-10 w-10 text-success" />
                  ) : (
                    <XCircle className="h-10 w-10 text-destructive" />
                  )}
                </div>
                
                <h2 className={`text-2xl font-bold mb-2 ${
                  verificationResult.isValid ? 'text-success' : 'text-destructive'
                }`}>
                  {verificationResult.isValid ? 'Certificate Valid ✓' : 'Certificate Invalid ✗'}
                </h2>
                
                <p className="text-muted-foreground">
                  {verificationResult.isValid 
                    ? 'This certificate is authentic and was issued by Tayana Academy.'
                    : verificationResult.error || 'This certificate could not be verified.'
                  }
                </p>
              </div>

              {verificationResult.isValid && verificationResult.certificate && (
                <div className="space-y-6">
                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div>
                        <h3 className="text-sm font-medium text-muted-foreground mb-2">Certificate Holder</h3>
                        <div className="flex items-center space-x-2">
                          <User className="h-4 w-4 text-primary" />
                          <span className="text-lg font-semibold text-foreground">
                            {verificationResult.certificate.recipientName}
                          </span>
                        </div>
                      </div>

                      <div>
                        <h3 className="text-sm font-medium text-muted-foreground mb-2">Course Title</h3>
                        <div className="flex items-center space-x-2">
                          <BookOpen className="h-4 w-4 text-primary" />
                          <span className="text-lg font-semibold text-foreground">
                            {verificationResult.certificate.courseTitle}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <h3 className="text-sm font-medium text-muted-foreground mb-2">Issue Date</h3>
                        <div className="flex items-center space-x-2">
                          <Calendar className="h-4 w-4 text-primary" />
                          <span className="text-lg font-semibold text-foreground">
                            {formatDate(verificationResult.certificate.issuedAt)}
                          </span>
                        </div>
                      </div>

                      <div>
                        <h3 className="text-sm font-medium text-muted-foreground mb-2">Issuing Organization</h3>
                        <div className="flex items-center space-x-2">
                          <Building2 className="h-4 w-4 text-primary" />
                          <span className="text-lg font-semibold text-foreground">
                            {verificationResult.certificate.organizationName || 'Tayana Academy'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-6 border-t border-border/20">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-sm font-medium text-muted-foreground">Certificate Serial Number</h3>
                        <code className="text-sm font-mono bg-surface-100 px-2 py-1 rounded border">
                          {verificationResult.certificate.serialNo}
                        </code>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={copySerialNumber}
                          className="glass"
                        >
                          <Copy className="h-4 w-4 mr-2" />
                          Copy
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={shareVerification}
                          className="glass"
                        >
                          <Share2 className="h-4 w-4 mr-2" />
                          Share
                        </Button>
                      </div>
                    </div>

                    <Badge className="text-xs glass border-success/30 bg-success/10 text-success">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Verified Authentic
                    </Badge>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* How it Works */}
        <Card className="glass-card mt-12">
          <CardHeader>
            <CardTitle>How Certificate Verification Works</CardTitle>
            <CardDescription>
              Our verification system ensures the authenticity of certificates issued by Tayana Academy.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-3 gap-6">
              <div className="text-center space-y-3">
                <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto">
                  <Search className="h-6 w-6 text-primary" />
                </div>
                <h3 className="font-semibold text-foreground">Enter Serial Number</h3>
                <p className="text-sm text-muted-foreground">
                  Enter the unique serial number found on your certificate.
                </p>
              </div>
              
              <div className="text-center space-y-3">
                <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="h-6 w-6 text-primary" />
                </div>
                <h3 className="font-semibold text-foreground">Instant Verification</h3>
                <p className="text-sm text-muted-foreground">
                  Our system instantly checks the certificate against our secure database.
                </p>
              </div>

              <div className="text-center space-y-3">
                <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto">
                  <GraduationCap className="h-6 w-6 text-primary" />
                </div>
                <h3 className="font-semibold text-foreground">View Details</h3>
                <p className="text-sm text-muted-foreground">
                  Get complete certificate details including holder name and course information.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>

      {/* Footer */}
      <footer className="py-8 bg-gradient-to-r from-surface-200 to-surface-300 border-t border-border/20 mt-20">
        <div className="container mx-auto px-4 text-center">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
              <BookOpen className="h-5 w-5 text-primary" />
            </div>
            <span className="font-bold text-foreground">Tayana Academy</span>
          </div>
          <p className="text-sm text-muted-foreground">
            Secure certificate verification powered by blockchain technology.
          </p>
        </div>
      </footer>
    </div>
  )
}