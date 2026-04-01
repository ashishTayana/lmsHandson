'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { BookOpen, Play, ArrowRight } from 'lucide-react'
import { CourseStrip } from '@/types/learner'
import { apiClient } from '@/lib/api-client'
import { findFirstIncompleteMaterial } from '@/lib/learning-progress'
import { useLearnerAuth } from '@/contexts/learner-auth-provider'

interface CourseCardProps extends CourseStrip {
  progressPct?: number // Optional since backend doesn't provide it yet
}

// Generate deterministic gradient colors based on course ID
function getCourseGradient(courseId: string): string {
  const hash = courseId.split('').reduce((a, b) => {
    a = ((a << 5) - a) + b.charCodeAt(0)
    return a & a
  }, 0)
  
  const hue1 = Math.abs(hash) % 360
  const hue2 = (hue1 + 60) % 360
  
  return `linear-gradient(135deg, hsl(${hue1}, 70%, 85%) 0%, hsl(${hue2}, 70%, 90%) 100%)`
}

// Extract initials from course title
function getCourseInitials(title: string): string {
  return title
    .split(' ')
    .filter(word => word.length > 0)
    .slice(0, 2)
    .map(word => word.charAt(0).toUpperCase())
    .join('')
}

// Map status to badge styling
function getStatusBadge(status: CourseCardProps['status']) {
  switch (status) {
    case 'ASSIGNED_NOTSTARTED':
      return {
        label: 'Assigned',
        className: 'bg-muted text-muted-foreground border-muted'
      }
    case 'IN_PROGRESS':
      return {
        label: 'In Progress',
        className: 'bg-primary/10 text-primary border-primary/20'
      }
    case 'COMPLETED':
      return {
        label: 'Completed',
        className: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
      }
    default:
      return {
        label: 'Unknown',
        className: 'bg-muted text-muted-foreground border-muted'
      }
  }
}

export function CourseCard({ 
  id, 
  title, 
  description, 
  thumbnailUrl, 
  status, 
  progressPct 
}: CourseCardProps) {
  const router = useRouter()
  const { user } = useLearnerAuth()
  const [isLoading, setIsLoading] = useState(false)
  const statusBadge = getStatusBadge(status)
  
  const handleClick = () => {
    router.push(`/app/courses/${id}`)
  }

  const handleContinueLearning = async (e: React.MouseEvent) => {
    e.stopPropagation() // Prevent card click
    setIsLoading(true)
    
    try {
      // First, try to get curricula to find incomplete material
      try {
        const curricula = await apiClient.getLearnerCurricula(id);
        const firstIncompleteMaterial = findFirstIncompleteMaterial(user?.id || '', id, curricula);
        
        if (firstIncompleteMaterial) {
          // Navigate directly to course page with the first incomplete material
          router.push(`/app/courses/${id}?material=${firstIncompleteMaterial.id}`);
          
          console.info('Analytics: continue_learning_clicked', {
            courseId: id,
            courseTitle: title,
            materialId: firstIncompleteMaterial.id,
            materialTitle: firstIncompleteMaterial.title,
            strategy: 'first_incomplete_material',
            source: 'dashboard_course_card'
          });
          return;
        }
      } catch (curriculaError) {
        console.warn('Failed to fetch curricula for continue learning, falling back to last opened:', curriculaError);
      }
      
      // Fallback: try last opened material
      const lastMaterialId = localStorage.getItem(`last_opened_material_${user?.id}_${id}`)
      
      if (lastMaterialId) {
        router.push(`/app/courses/${id}?material=${lastMaterialId}`)
        console.info('Analytics: continue_learning_clicked', {
          courseId: id,
          courseTitle: title,
          materialId: lastMaterialId,
          strategy: 'last_opened_material',
          source: 'dashboard_course_card'
        });
      } else {
        // Final fallback: just go to course page
        router.push(`/app/courses/${id}`)
        console.info('Analytics: continue_learning_clicked', {
          courseId: id,
          courseTitle: title,
          strategy: 'course_page_fallback',
          source: 'dashboard_course_card'
        });
      }
    } catch (error) {
      console.error('Failed to continue learning:', error)
      // Final fallback to regular course page
      router.push(`/app/courses/${id}`)
    } finally {
      setIsLoading(false)
    }
  }
  
  return (
    <Card 
      className="glass-card glass-hover cursor-pointer transition-all duration-200 hover:shadow-lg border-border/20"
      onClick={handleClick}
    >
      {/* Course Cover */}
      <div className="aspect-video relative overflow-hidden rounded-t-xl">
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt={title}
            className="w-full h-full object-cover"
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center relative"
            style={{ background: getCourseGradient(id) }}
          >
            {/* Course initials */}
            <div className="text-3xl font-bold text-white/90 z-10">
              {getCourseInitials(title)}
            </div>
            {/* BookOpen watermark */}
            <BookOpen className="absolute inset-0 w-24 h-24 m-auto text-white/20" />
          </div>
        )}
        
        {/* Status badge overlay */}
        <div className="absolute top-3 right-3">
          <Badge variant="secondary" className={`text-xs ${statusBadge.className} backdrop-blur-md`}>
            {statusBadge.label}
          </Badge>
        </div>
      </div>
      
      {/* Course Content */}
      <CardContent className="p-4 space-y-3">
        {/* Title */}
        <h3 className="font-semibold text-foreground line-clamp-2 leading-tight">
          {title}
        </h3>
        
        {/* Description */}
        {description && (
          <p className="text-sm text-muted-foreground line-clamp-1">
            {description}
          </p>
        )}
        
        {/* Progress Bar (hidden for now since backend doesn't provide progressPct yet) */}
        {/* Will be enabled once API provides progress data */}
        
        {/* Action Buttons */}
        <div className="flex items-center gap-2 pt-2">
          <Button
            onClick={handleContinueLearning}
            disabled={isLoading}
            className="flex-1 glass-primary"
            size="sm"
          >
            {isLoading ? (
              <span className="flex items-center">
                <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin mr-2" />
                Loading...
              </span>
            ) : status === 'COMPLETED' ? (
              <>
                <ArrowRight className="h-4 w-4 mr-2" />
                Review
              </>
            ) : (
              <>
                <Play className="h-4 w-4 mr-2" />
                Continue
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

// Loading skeleton component
export function CourseCardSkeleton() {
  return (
    <Card className="glass-card">
      <div className="aspect-video bg-muted/20 rounded-t-xl animate-pulse" />
      <CardContent className="p-4 space-y-3">
        <div className="h-5 bg-muted/20 rounded animate-pulse" />
        <div className="h-4 bg-muted/20 rounded w-3/4 animate-pulse" />
        <div className="space-y-2">
          <div className="h-3 bg-muted/20 rounded w-1/2 animate-pulse" />
          <div className="h-2 bg-muted/20 rounded animate-pulse" />
        </div>
      </CardContent>
    </Card>
  )
}