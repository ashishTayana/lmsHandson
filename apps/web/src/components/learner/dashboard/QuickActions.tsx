'use client'

import { Card, CardContent } from '@/components/ui/card'
import { BookOpen, FileText, Trophy, User } from 'lucide-react'
import Link from 'next/link'

const quickActions = [
  {
    title: 'Browse Courses',
    href: '/app/courses',
    icon: BookOpen,
    description: 'Explore available courses'
  },
  {
    title: 'Take Quiz',
    href: '/app/quizzes',
    icon: FileText,
    description: 'Test your knowledge'
  },
  {
    title: 'My Certificates',
    href: '/app/certificates',
    icon: Trophy,
    description: 'View achievements'
  },
  {
    title: 'Update Profile',
    href: '/app/profile',
    icon: User,
    description: 'Manage account settings'
  }
]

export function QuickActions() {
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-foreground">Quick Actions</h3>
      <p className="text-sm text-muted-foreground">Frequently used features</p>
      
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {quickActions.map((action) => (
          <Link key={action.title} href={action.href}>
            <Card className="glass-card hover:glass-hover transition-all cursor-pointer">
              <CardContent className="p-6 text-center">
                <action.icon className="h-8 w-8 text-primary mx-auto mb-3" />
                <h4 className="font-medium text-foreground mb-1">{action.title}</h4>
                <p className="text-xs text-muted-foreground">{action.description}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}