import Link from 'next/link'
import { ArrowLeft, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function QuizzesPage() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center space-y-6 max-w-md">
        <div className="w-16 h-16 mx-auto glass-panel rounded-2xl flex items-center justify-center">
          <FileText className="h-8 w-8 text-primary" />
        </div>
        
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-foreground">Quizzes & Assessments</h1>
          <p className="text-muted-foreground">
            Your quiz library and assessment results will be available here soon.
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