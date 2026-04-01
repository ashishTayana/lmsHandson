import Link from 'next/link'
import { ArrowLeft, Trophy } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function CertificatesPage() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center space-y-6 max-w-md">
        <div className="w-16 h-16 mx-auto glass-panel rounded-2xl flex items-center justify-center">
          <Trophy className="h-8 w-8 text-primary" />
        </div>
        
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-foreground">Certificates & Achievements</h1>
          <p className="text-muted-foreground">
            Your earned certificates and achievements will be displayed here soon.
          </p>
        </div>

        <Button asChild className="glass-card">
          <Link href="/app/dashboard">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Link>
        </Button>
      </div>
    </div>
  )
}