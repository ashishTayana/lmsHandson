'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { CourseCard, CourseCardSkeleton } from '@/components/learner/CourseCard'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'

import { CourseStrip } from '@/types/learner'

interface ContinueLearningProps {
  courses?: CourseStrip[]
  loading?: boolean
}

export function ContinueLearning({ courses, loading }: ContinueLearningProps) {
  // Loading state with skeletons
  if (loading) {
    return (
      <Card className="glass-card">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg font-semibold">Continue Learning</CardTitle>
              <p className="text-sm text-muted-foreground">Pick up where you left off</p>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <CourseCardSkeleton key={i} />
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  // Empty state
  if (!courses || courses.length === 0) {
    return (
      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Continue Learning</CardTitle>
          <p className="text-sm text-muted-foreground">Pick up where you left off</p>
        </CardHeader>
        <CardContent className="text-center py-12">
          <p className="text-muted-foreground mb-4">No courses enrolled yet</p>
          <Button asChild>
            <Link 
              href="/app/courses"
              onClick={() => {
                try {
                  console.info('Analytics: browse_courses_clicked', { source: 'dashboard_empty_state' });
                } catch (e) {
                  // Silent fail for analytics
                }
              }}
            >
              Browse Courses
            </Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  // Course cards grid
  return (
    <Card className="glass-card">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg font-semibold">Continue Learning</CardTitle>
            <p className="text-sm text-muted-foreground">Pick up where you left off</p>
          </div>
          <Button variant="outline" size="sm" className="glass" asChild>
            <Link href="/app/courses" target="_self">
              View All <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-6">
          {courses.map((course) => (
            <CourseCard
              key={course.id}
              {...course}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  )
}