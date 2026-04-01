import { LearnerAuthProvider } from '@/contexts/learner-auth-provider'
import { LearnerAuthGuard } from '@/components/learner-auth-guard'
import { LearnerLayout } from '@/components/layouts/learner-layout'

export default function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <LearnerAuthProvider>
      <LearnerAuthGuard>
        <LearnerLayout>{children}</LearnerLayout>
      </LearnerAuthGuard>
    </LearnerAuthProvider>
  )
}