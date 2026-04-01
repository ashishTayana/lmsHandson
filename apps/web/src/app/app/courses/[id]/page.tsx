'use client'

import { useState, useEffect, useRef } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { apiClient, Course, Curriculum, Section, Material } from '@/lib/api-client'
import { findFirstIncompleteMaterial, deriveProgressFromCurricula } from '@/lib/learning-progress'
import { normalizeMaterialType } from '@/lib/material'
import { getApiErrorMessage } from '@/lib/error'
import { toast } from 'sonner'
import { useLearnerAuth } from '@/contexts/learner-auth-provider'
import { MaterialPlayer } from '@/components/learner'
import { TruncatedDescription } from '@/components/learner/TruncatedDescription'
import {
  BookOpen,
  PlayCircle,
  Clock,
  Users,
  Star,
  CheckCircle2,
  Circle,
  FileText,
  Download,
  MessageSquare,
  Share2,
  Bookmark,
  Award,
  ChevronRight,
  ChevronDown,
  Play,
  Lock,
  Video,
  BookMarked,
  PenTool,
  Target,
  Calendar,
  User,
  BarChart3,
  ArrowLeft,
  Link as LinkIcon,
  Volume2
} from 'lucide-react'

export default function CourseDetailsPage() {
  const params = useParams()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user } = useLearnerAuth()
  const [course, setCourse] = useState<Course | null>(null)
  const [curricula, setCurricula] = useState<Curriculum[]>([])
  const [learnerProgress, setLearnerProgress] = useState<any>(null)
  const [completionStatus, setCompletionStatus] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState('overview')
  const [expandedCurricula, setExpandedCurricula] = useState<Set<string>>(new Set())
  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null)
  const [materialPlayerOpen, setMaterialPlayerOpen] = useState(false)
  const abortControllerRef = useRef<AbortController | null>(null)

  const courseId = params.id as string
  const materialId = searchParams.get('material') // Get material ID from query params
  const [isSaved, setIsSaved] = useState(false)

  useEffect(() => {
    if (courseId) {
      loadCourseDetails(courseId)
    }
    
    return () => {
      // Cleanup: abort any ongoing requests
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
    }
  }, [courseId])

  // Refresh completion status when modal closes
  useEffect(() => {
    if (!materialPlayerOpen && curricula.length > 0) {
      // Refresh completion status after a short delay when modal closes
      const timeoutId = setTimeout(async () => {
        try {
          const completionData = await fetchMaterialCompletionData(curricula)
          
          // Update curricula with server-confirmed completion status
          setCurricula(prev => {
            const updatedCurricula = prev.map(curr => ({
              ...curr,
              sections: curr.sections?.map(sec => ({
                ...sec,
                materials: sec.materials?.map(mat => ({
                  ...mat,
                  isComplete: completionData[mat.id] || false,
                  completedAt: completionData[mat.id] ? (mat.completedAt || new Date()) : undefined
                }))
              }))
            }))
            
            // Recalculate course progress
            const newCourseProgress = calculateCourseProgress(updatedCurricula)
            setCompletionStatus((prev: any) => prev ? {
              ...prev,
              courseProgress: newCourseProgress
            } : {
              courseProgress: newCourseProgress,
              completedMaterials: updatedCurricula.reduce((total, curr) => 
                total + (curr.sections?.reduce((secTotal, sec) => 
                  secTotal + (sec.materials?.filter(mat => mat.isComplete).length || 0), 0) || 0), 0
              ),
              totalMaterials: updatedCurricula.reduce((total, curr) => 
                total + (curr.sections?.reduce((secTotal, sec) => 
                  secTotal + (sec.materials?.length || 0), 0) || 0), 0
              )
            })
            
            return updatedCurricula
          })
        } catch (error) {
          console.error('Failed to refresh completion status after modal close:', error)
        }
      }, 500)
      
      return () => clearTimeout(timeoutId)
    }
    
    // Explicitly return undefined when condition is not met
    return undefined
  }, [materialPlayerOpen, curricula.length])

  // Auto-open MaterialPlayer when material query parameter is present
  useEffect(() => {
    if (materialId && curricula.length > 0 && !materialPlayerOpen) {
      // Find the material across all curricula
      let foundMaterial: Material | null = null
      
      for (const curriculum of curricula) {
        if (curriculum.sections) {
          for (const section of curriculum.sections) {
            if (section.materials) {
              const material = section.materials.find(m => m.id === materialId)
              if (material) {
                foundMaterial = material
                break
              }
            }
          }
        }
        if (foundMaterial) break
      }
      
      if (foundMaterial) {
        setSelectedMaterial(foundMaterial)
        setMaterialPlayerOpen(true)
        
        // Switch to curriculum tab
        setActiveTab('curriculum')
        
        // Analytics
        console.info('Analytics: continue_learning_auto_opened', {
          materialId,
          materialTitle: foundMaterial.title,
          courseId,
          source: 'url_parameter'
        })
        
        // Clear the material parameter from URL to prevent re-opening
        const newUrl = new URL(window.location.href)
        newUrl.searchParams.delete('material')
        window.history.replaceState({}, '', newUrl.toString())
      }
    }
  }, [materialId, curricula, materialPlayerOpen, courseId])

  // Check if course is saved on load
  useEffect(() => {
    if (courseId && user?.id) {
      const savedCourses = JSON.parse(localStorage.getItem(`saved_courses_${user.id}`) || '[]')
      setIsSaved(savedCourses.includes(courseId))
    }
  }, [courseId, user?.id])

  const handleSaveCourse = () => {
    if (!user?.id || !courseId) return
    
    try {
      const savedCourses = JSON.parse(localStorage.getItem(`saved_courses_${user.id}`) || '[]')
      
      if (isSaved) {
        // Remove from saved
        const newSavedCourses = savedCourses.filter((id: string) => id !== courseId)
        localStorage.setItem(`saved_courses_${user.id}`, JSON.stringify(newSavedCourses))
        setIsSaved(false)
        toast.success('Course removed from saved courses')
      } else {
        // Add to saved
        const newSavedCourses = [...savedCourses, courseId]
        localStorage.setItem(`saved_courses_${user.id}`, JSON.stringify(newSavedCourses))
        setIsSaved(true)
        toast.success('Course saved successfully')
      }
      
      // Analytics
      console.info('Analytics: course_save_toggled', {
        courseId,
        courseTitle: course?.title,
        isSaved: !isSaved,
        source: 'course_page'
      })
    } catch (error) {
      console.error('Failed to save course:', error)
      toast.error('Failed to save course. Please try again.')
    }
  }

  const handleShareCourse = async () => {
    if (!course) return
    
    try {
      const shareUrl = window.location.href.split('?')[0] // Remove any query parameters
      const shareText = `Check out this course: ${course.title}`
      
      // Try Web Share API first (mobile/modern browsers)
      if (navigator.share) {
        await navigator.share({
          title: course.title,
          text: shareText,
          url: shareUrl
        })
        
        console.info('Analytics: course_shared', {
          courseId,
          courseTitle: course?.title,
          method: 'web_share_api',
          source: 'course_page'
        })
      } else {
        // Fallback to clipboard
        await navigator.clipboard.writeText(shareUrl || window.location.href)
        toast.success('Course link copied to clipboard!')
        
        console.info('Analytics: course_shared', {
          courseId,
          courseTitle: course?.title,
          method: 'clipboard',
          source: 'course_page'
        })
      }
    } catch (error) {
      console.error('Failed to share course:', error)
      
      // Final fallback - just copy the URL
      try {
        await navigator.clipboard.writeText(window.location.href.split('?')[0] || window.location.href)
        toast.success('Course link copied to clipboard!')
      } catch (clipboardError) {
        console.error('Clipboard fallback failed:', clipboardError)
        toast.error('Unable to share course. Please copy the URL manually.')
      }
    }
  }

  // Helper function to fetch completion status for all materials in curricula
  const fetchMaterialCompletionData = async (curricula: Curriculum[]): Promise<{[materialId: string]: boolean}> => {
    const completionData: {[materialId: string]: boolean} = {}
    
    // Collect all material IDs
    const materialIds: string[] = []
    curricula.forEach(curriculum => {
      curriculum.sections?.forEach(section => {
        section.materials?.forEach(material => {
          materialIds.push(material.id)
        })
      })
    })
    
    // Fetch completion status for all materials in parallel
    const completionPromises = materialIds.map(async (materialId) => {
      try {
        const status = await apiClient.getMaterialCompletionStatus(materialId)
        return { materialId, isComplete: status.isComplete }
      } catch (error) {
        console.warn(`Failed to fetch completion for material ${materialId}:`, error)
        return { materialId, isComplete: false }
      }
    })
    
    const results = await Promise.all(completionPromises)
    results.forEach(({ materialId, isComplete }) => {
      completionData[materialId] = isComplete
    })
    
    console.log('[Course] Fetched completion data for', materialIds.length, 'materials:', completionData)
    return completionData
  }

  const loadCourseDetails = async (id: string) => {
    try {
      // Abort any previous request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
      
      // Create new abort controller for this request
      abortControllerRef.current = new AbortController()
      
      setIsLoading(true)
      setError(null)
      
      // Use learner-safe enrollment data as primary source (memoized)
      const enrollments = await apiClient.getMyEnrollments();
      const enrollment = enrollments.find((e: any) => e.course?.id === id);
      
      if (!enrollment) {
        throw new Error('You are not enrolled in this course or it has been removed.');
      }

      // Get course data from enrollment (learner-safe)
      const courseData = enrollment.course;
      
      // Fetch additional data in parallel with fallbacks
      const [curriculaData, progressData] = await Promise.all([
        apiClient.getLearnerCourseHierarchy(id).catch(() => []), // Fallback to empty array
        apiClient.getCourseProgressByCourseId(id).catch(() => null) // Fallback to null
      ])
      
      // Log the raw response from getLearnerCourseHierarchy for debugging
      console.debug('[learner curricula] Raw response for courseId:', id, curriculaData)
      
      // Normalize material types in curricula to handle case mismatches
      const normalizedCurricula = curriculaData?.map(curriculum => ({
        ...curriculum,
        sections: curriculum.sections?.map(section => ({
          ...section,
          materials: section.materials?.map(material => ({
            ...material,
            type: normalizeMaterialType(material.type)
          })).filter(material => material.type !== null) || [] // Filter out null types
        })) || []
      })) || [];
      
      // Fetch completion status for all materials
      let materialCompletionData: {[materialId: string]: boolean} = {}
      if (normalizedCurricula.length > 0) {
        try {
          materialCompletionData = await fetchMaterialCompletionData(normalizedCurricula as unknown as Curriculum[])
        } catch (error) {
          console.warn('Failed to fetch material completion data:', error)
        }
      }
      
      // Update curricula with server-side completion status
      const curriculaWithCompletion = normalizedCurricula.map(curriculum => ({
        ...curriculum,
        sections: curriculum.sections?.map(section => ({
          ...section,
          materials: section.materials?.map(material => ({
            ...material,
            isComplete: materialCompletionData[material.id] || false,
            completedAt: materialCompletionData[material.id] ? new Date() : undefined
          })) || []
        })) || []
      }))
      
      // Only update state if request wasn't aborted
      if (!abortControllerRef.current.signal.aborted) {
        // Enhance course data with enrollment info
        const enhancedCourseData = {
          ...courseData,
          enrollmentStatus: enrollment.status,
          enrollmentProgress: enrollment.progress,
          enrolledAt: enrollment.createdAt,
          batchId: enrollment.batchId,
          batch: enrollment.batch
        } as Course & {
          enrollmentStatus: typeof enrollment.status;
          enrollmentProgress: number;
          enrolledAt: string;
          batchId: string | undefined;
          batch: typeof enrollment.batch;
        };
        
        setCourse(enhancedCourseData)
        setCurricula(curriculaWithCompletion as unknown as Curriculum[])
        
        // Calculate progress based on server-side completion data
        let finalProgressData = progressData;
        if (!progressData || ((progressData as any)?.modules && (progressData as any)?.modules.length === 0) || progressData.total === 0) {
          if (curriculaWithCompletion.length > 0) {
            console.log('[progress] Server progress empty/unavailable, calculating from server completion data');
            
            // Calculate progress from server-side material completion
            let totalMaterials = 0
            let completedMaterials = 0
            
            curriculaWithCompletion.forEach(curriculum => {
              curriculum.sections?.forEach(section => {
                section.materials?.forEach(material => {
                  totalMaterials++
                  if (material.isComplete) {
                    completedMaterials++
                  }
                })
              })
            })
            
            const progressPct = totalMaterials > 0 ? Math.round((completedMaterials / totalMaterials) * 100) : 0
            
            finalProgressData = {
              progressPct: progressPct,
              completed: completedMaterials,
              total: totalMaterials,
              lastAccessed: new Date()
            };
            
            console.log(`[Course] Calculated progress: ${completedMaterials}/${totalMaterials} materials (${progressPct}%)`)
          }
        }
        
        setLearnerProgress(finalProgressData)
        setCompletionStatus(finalProgressData)
        
        // Log analytics event
        try {
          console.info('Analytics: course_opened', { 
            courseId: id, 
            courseTitle: courseData?.title,
            userId: user?.id 
          });
        } catch (e) {
          // Silent fail for analytics
        }
      }
    } catch (error) {
      // Don't show error if request was aborted (component unmounted)
      if (error instanceof Error && error.name === 'AbortError') {
        return
      }
      
      console.error('Failed to load course details:', error)
      const errorMessage = getApiErrorMessage(error)
      
      // Only update state if request wasn't aborted
      if (!abortControllerRef.current?.signal.aborted) {
        setError(errorMessage)
        
        // Show user-friendly error messages instead of technical errors
        if (errorMessage.includes('not enrolled') || errorMessage.includes('removed')) {
          toast.error('This course is not available in your enrollments. Please contact support if you think this is an error.')
        } else if (errorMessage.includes('Network Error') || errorMessage.includes('failed to fetch')) {
          toast.error('Unable to load course. Please check your connection and try again.')
        } else {
          toast.error('Failed to load course details. Please try again later.')
        }
      }
    } finally {
      // Only update loading state if request wasn't aborted
      if (!abortControllerRef.current?.signal.aborted) {
        setIsLoading(false)
      }
    }
  }

  const toggleCurriculum = (curriculumId: string) => {
    setExpandedCurricula(prev => {
      const newSet = new Set(prev)
      if (newSet.has(curriculumId)) {
        newSet.delete(curriculumId)
      } else {
        newSet.add(curriculumId)
      }
      return newSet
    })
  }

  const getCurriculumProgress = (curriculum: Curriculum) => {
    if (!curriculum.sections || curriculum.sections.length === 0) return 0
    
    const totalMaterials = curriculum.sections.reduce((total, section) => 
      total + (section.materials?.length || 0), 0
    )
    
    if (totalMaterials === 0) return 0
    
    const completedMaterials = curriculum.sections.reduce((total, section) => 
      total + (section.materials?.filter(material => material.isComplete).length || 0), 0
    )
    
    return Math.round((completedMaterials / totalMaterials) * 100)
  }

  const calculateCourseProgress = (curriculaData: Curriculum[]) => {
    const totalMaterials = curriculaData.reduce((total, curr) => 
      total + (curr.sections?.reduce((secTotal, sec) => 
        secTotal + (sec.materials?.length || 0), 0) || 0), 0
    )
    
    if (totalMaterials === 0) return 0
    
    const completedMaterials = curriculaData.reduce((total, curr) => 
      total + (curr.sections?.reduce((secTotal, sec) => 
        secTotal + (sec.materials?.filter(mat => mat.isComplete).length || 0), 0) || 0), 0
    )
    
    return Math.round((completedMaterials / totalMaterials) * 100)
  }

  const handleContinueLearning = () => {
    if (!user) return

    try {
      // Primary strategy: Find first incomplete material
      const firstIncompleteMaterial = findFirstIncompleteMaterial(user.id, courseId, curricula);
      
      if (firstIncompleteMaterial) {
        // Switch to Curriculum tab and open first incomplete material
        setActiveTab('curriculum')
        setSelectedMaterial(firstIncompleteMaterial)
        setMaterialPlayerOpen(true)
        console.info('Analytics: continue_learning_clicked', { 
          courseId: courseId,
          courseTitle: course?.title,
          source: 'course_details',
          action: 'opened_first_incomplete_material',
          materialId: firstIncompleteMaterial.id,
          materialTitle: firstIncompleteMaterial.title
        });
        return
      }
      
      // Fallback: Try to get last opened material if all materials are completed
      const lastOpenedMaterialId = localStorage.getItem(`orion:lastMaterial:${courseId}`)
      
      if (lastOpenedMaterialId) {
        const allMaterials = curricula.flatMap(curr => 
          curr.sections?.flatMap(sec => sec.materials || []) || []
        )
        const lastMaterial = allMaterials.find(mat => mat.id === lastOpenedMaterialId)
        
        if (lastMaterial) {
          setActiveTab('curriculum')
          setSelectedMaterial(lastMaterial)
          setMaterialPlayerOpen(true)
          console.info('Analytics: continue_learning_clicked', { 
            courseId: courseId,
            courseTitle: course?.title,
            source: 'course_details',
            action: 'resumed_last_material_all_completed',
            materialId: lastMaterial.id
          });
          return
        }
      }
      
      // Smart fallback: Use first incomplete material or first material as final fallback
      let targetMaterial = null;
      
      // Try to find first incomplete material using the learning progress utility
      if (user?.id) {
        targetMaterial = findFirstIncompleteMaterial(user.id, courseId, curricula);
      }
      
      // If no incomplete materials found, use first material as fallback
      if (!targetMaterial) {
        targetMaterial = curricula.flatMap(curr => 
          curr.sections?.flatMap(sec => sec.materials || []) || []
        )[0];
      }
      
      if (targetMaterial) {
        setActiveTab('curriculum')
        setSelectedMaterial(targetMaterial)
        setMaterialPlayerOpen(true)
        console.info('Analytics: continue_learning_clicked', { 
          courseId: courseId,
          courseTitle: course?.title,
          source: 'course_details',
          action: 'started_first_material_fallback',
          materialId: targetMaterial.id
        });
      } else {
        // No materials available - switch to Curriculum tab to show placeholder
        setActiveTab('curriculum')
        console.info('Analytics: continue_learning_clicked', { 
          courseId: courseId,
          courseTitle: course?.title,
          source: 'course_details',
          action: 'no_materials_available'
        });
      }
    } catch (error) {
      console.warn('Failed to continue learning:', error)
      // Fallback to Curriculum tab
      setActiveTab('curriculum')
    }
  }

  const getMaterialIcon = (material: Material) => {
    const normalizedType = normalizeMaterialType(material.type);
    switch (normalizedType) {
      case 'video': return Video
      case 'pdf': return FileText
      case 'doc':
      case 'docx': return BookMarked
      case 'image': return FileText
      case 'youtube': return Video
      case 'link': return LinkIcon
      case 'html': return BookOpen
      case 'audio': return Volume2
      default: return BookMarked
    }
  }

  const getMaterialTypeColor = (type: string) => {
    const normalizedType = normalizeMaterialType(type);
    switch (normalizedType) {
      case 'video':
      case 'youtube':
        return 'text-primary bg-primary/10 border-primary/20'
      case 'pdf':
      case 'doc':
      case 'docx':
        return 'text-accent bg-accent/10 border-accent/20'
      case 'image':
        return 'text-secondary bg-secondary/10 border-secondary/20'
      case 'link':
      case 'html':
        return 'text-warning bg-warning/10 border-warning/20'
      case 'audio':
        return 'text-green-600 bg-green-50 border-green-200'
      default:
        return 'text-muted-foreground bg-muted/10 border-border/20'
    }
  }

  const formatDuration = (minutes: number) => {
    if (minutes >= 60) {
      const hours = Math.floor(minutes / 60)
      const mins = minutes % 60
      return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
    }
    return `${minutes}m`
  }

  // Loading state
  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center space-x-2 text-sm text-muted-foreground">
          <div className="h-4 w-16 bg-muted/20 rounded animate-pulse"></div>
          <ChevronRight className="h-4 w-4" />
          <div className="h-4 w-32 bg-muted/20 rounded animate-pulse"></div>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="h-8 w-32 bg-muted/20 rounded animate-pulse"></div>
            <div className="space-y-2">
              <div className="h-10 w-3/4 bg-muted/20 rounded animate-pulse"></div>
              <div className="h-6 w-full bg-muted/20 rounded animate-pulse"></div>
              <div className="h-6 w-2/3 bg-muted/20 rounded animate-pulse"></div>
            </div>
          </div>
          <div className="space-y-4">
            <div className="h-48 bg-muted/20 rounded-lg animate-pulse"></div>
            <div className="h-32 bg-muted/20 rounded-lg animate-pulse"></div>
          </div>
        </div>
      </div>
    )
  }

  // Error state
  if (error || !course) {
    return (
      <div className="space-y-6">
        <div className="flex items-center space-x-2 text-sm text-muted-foreground">
          <Link href="/app/courses" className="hover:text-foreground transition-colors">
            My Courses
          </Link>
          <ChevronRight className="h-4 w-4" />
          <span className="text-foreground font-medium">Course Not Found</span>
        </div>
        
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <BookOpen className="h-12 w-12 text-muted-foreground mb-4" />
          <h1 className="text-2xl font-bold text-foreground mb-2">Course Not Available</h1>
          <p className="text-muted-foreground mb-6 max-w-md">
            {error || "We couldn't find the course you're looking for. It may have been moved or is no longer available."}
          </p>
          <div className="space-x-4">
            <Button onClick={() => loadCourseDetails(courseId)}>
              Try Again
            </Button>
            <Button variant="outline" asChild>
              <Link href="/app/courses">Browse Courses</Link>
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center space-x-2 text-sm text-muted-foreground">
        <Link href="/app/courses" className="hover:text-foreground transition-colors">
          My Courses
        </Link>
        <ChevronRight className="h-4 w-4" />
        <span className="text-foreground font-medium line-clamp-1">{course.title}</span>
      </div>

      {/* Course Header */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <Button 
            variant="ghost" 
            className="glass p-2 mb-4 w-fit"
            onClick={() => router.back()}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Courses
          </Button>

          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                {course.level && (
                  <Badge className={`text-xs ${course.level === 'beginner' ? 'bg-success/10 text-success' : course.level === 'intermediate' ? 'bg-warning/10 text-warning' : 'bg-destructive/10 text-destructive'}`}>
                    {course.level.charAt(0).toUpperCase() + course.level.slice(1)}
                  </Badge>
                )}
                {course.category && (
                  <Badge variant="secondary" className="text-xs glass">
                    {course.category}
                  </Badge>
                )}
              </div>
              <h1 className="text-3xl font-bold text-foreground">{course.title}</h1>
              <p className="text-lg text-muted-foreground leading-relaxed">
                {course.description}
              </p>
            </div>

            {/* Course Stats */}
            <div className="flex flex-wrap items-center gap-6 text-sm text-muted-foreground">
              {course.averageRating > 0 && (
                <div className="flex items-center space-x-1">
                  <Star className="h-4 w-4 text-warning fill-warning" />
                  <span className="font-medium text-foreground">{course.averageRating.toFixed(1)}</span>
                  <span>({course.totalRatings.toLocaleString()} ratings)</span>
                </div>
              )}
              {course.duration && (
                <div className="flex items-center space-x-1">
                  <Clock className="h-4 w-4" />
                  <span>{Math.round(course.duration / 60)} hours</span>
                </div>
              )}
              {course.enrollmentCount > 0 && (
                <div className="flex items-center space-x-1">
                  <Users className="h-4 w-4" />
                  <span>{course.enrollmentCount.toLocaleString()} enrolled</span>
                </div>
              )}
              {course.publishedAt && (
                <div className="flex items-center space-x-1">
                  <Calendar className="h-4 w-4" />
                  <span>Published {new Date(course.publishedAt).toLocaleDateString()}</span>
                </div>
              )}
            </div>

            {/* Progress Overview */}
            {(learnerProgress || completionStatus) && (
              <Card className="glass-card">
                <CardContent className="p-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-foreground">Your Progress</h3>
                      <span className="text-2xl font-bold text-primary">
                        {(() => {
                          const completedMaterials = Array.isArray(curricula) ? curricula.reduce((total, curr) => 
                            total + (curr.sections?.reduce((secTotal, sec) => 
                              secTotal + (sec.materials?.filter(mat => mat.isComplete).length || 0), 0) || 0), 0
                          ) : 0;
                          const totalMaterials = Array.isArray(curricula) ? curricula.reduce((total, curr) => 
                            total + (curr.sections?.reduce((secTotal, sec) => 
                              secTotal + (sec.materials?.length || 0), 0) || 0), 0
                          ) : 0;
                          const progressPct = totalMaterials > 0 ? Math.round((completedMaterials / totalMaterials) * 100) : 0;
                          return progressPct;
                        })()}%
                      </span>
                    </div>
                    <Progress value={(() => {
                      const completedMaterials = Array.isArray(curricula) ? curricula.reduce((total, curr) => 
                        total + (curr.sections?.reduce((secTotal, sec) => 
                          secTotal + (sec.materials?.filter(mat => mat.isComplete).length || 0), 0) || 0), 0
                      ) : 0;
                      const totalMaterials = Array.isArray(curricula) ? curricula.reduce((total, curr) => 
                        total + (curr.sections?.reduce((secTotal, sec) => 
                          secTotal + (sec.materials?.length || 0), 0) || 0), 0
                      ) : 0;
                      return totalMaterials > 0 ? (completedMaterials / totalMaterials) * 100 : 0;
                    })()} className="h-3" />
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <span>
                        {Array.isArray(curricula) ? curricula.reduce((total, curr) => 
                          total + (curr.sections?.reduce((secTotal, sec) => 
                            secTotal + (sec.materials?.filter(mat => mat.isComplete).length || 0), 0) || 0), 0
                        ) : 0} of{' '}
                        {Array.isArray(curricula) ? curricula.reduce((total, curr) => 
                          total + (curr.sections?.reduce((secTotal, sec) => 
                            secTotal + (sec.materials?.length || 0), 0) || 0), 0
                        ) : 0} materials completed
                    </span>
                    <span>Updated {course.updatedAt ? 
                      new Date(course.updatedAt).toLocaleDateString('en-US', { 
                        year: 'numeric', 
                        month: 'short', 
                        day: 'numeric' 
                      }) : 'Recently'
                    }</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Sidebar */}
      <div className="space-y-6">
        {/* Course Preview */}
        <Card className="glass-panel border-primary/20">
          <div className="relative aspect-video bg-gray-900 rounded-t-lg overflow-hidden">
            {(course as any)?.thumbnailUrl || course?.coverUrl ? (
              <img 
                src={(course as any)?.thumbnailUrl || course?.coverUrl} 
                alt={course?.title || 'Course preview'}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="bg-gradient-to-br from-primary/20 to-accent/20 w-full h-full flex items-center justify-center">
                <Button size="lg" className="glass-primary rounded-full w-16 h-16">
                  <Play className="h-6 w-6" />
                </Button>
              </div>
            )}
          </div>
          <CardContent className="p-4 space-y-3">
            <Button 
              className="w-full glass-primary"
              onClick={handleContinueLearning}
              disabled={!Array.isArray(curricula) || curricula.length === 0 || curricula.every(curr => !curr.sections || curr.sections.every(sec => !sec.materials || sec.materials.length === 0))}
              title={(!Array.isArray(curricula) || curricula.length === 0 || curricula.every(curr => !curr.sections || curr.sections.every(sec => !sec.materials || sec.materials.length === 0))) ? "Content coming soon" : ""}
            >
              Continue Learning
              <ChevronRight className="ml-2 h-4 w-4" />
            </Button>
            <div className="flex space-x-2">
              <Button 
                variant="outline" 
                size="sm" 
                className={`flex-1 glass ${isSaved ? 'bg-primary/10 border-primary text-primary' : ''}`}
                onClick={handleSaveCourse}
                title={isSaved ? 'Remove from saved courses' : 'Save course for later'}
              >
                <Bookmark className={`h-4 w-4 mr-1 ${isSaved ? 'fill-current' : ''}`} />
                {isSaved ? 'Saved' : 'Save'}
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                className="flex-1 glass"
                onClick={handleShareCourse}
                title="Share this course"
              >
                <Share2 className="h-4 w-4 mr-1" />
                Share
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Instructor Info */}
        {course.instructor && (
          <Card className="glass-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Instructor</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center space-x-3">
                {course.instructor.avatar ? (
                  <img 
                    src={course.instructor.avatar} 
                    alt={course.instructor.name}
                    className="w-12 h-12 rounded-full"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center">
                    <User className="h-6 w-6 text-primary" />
                  </div>
                )}
                <div>
                  <p className="font-semibold text-foreground">{course.instructor.name}</p>
                  <p className="text-sm text-muted-foreground">Instructor</p>
                </div>
              </div>
              {course.instructor.email && (
                <p className="text-sm text-muted-foreground">
                  {course.instructor.email}
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Course Summary */}
        {course.summary && (
          <Card className="glass-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Course Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {course.summary}
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>

    {/* Course Content Tabs */}
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2 glass">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="curriculum">Curriculum</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <BookOpen className="h-5 w-5 text-primary" />
                  <span>Course Details</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {course.learningOutcomes && (
                  <div>
                    <h4 className="font-medium text-foreground mb-2">Learning Outcomes</h4>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {course.learningOutcomes}
                    </p>
                  </div>
                )}
                {course.prerequisites && (
                  <div>
                    <h4 className="font-medium text-foreground mb-2">Prerequisites</h4>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {course.prerequisites}
                    </p>
                  </div>
                )}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Course Level:</span>
                    <span className="font-medium text-foreground">
                      {course.level ? course.level.charAt(0).toUpperCase() + course.level.slice(1) : 'Not specified'}
                    </span>
                  </div>
                  {course.language && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Language:</span>
                      <span className="font-medium text-foreground">{course.language}</span>
                    </div>
                  )}
                  {course.isCertified && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Certification:</span>
                      <Badge variant="secondary" className="text-xs">
                        <Award className="h-3 w-3 mr-1" />
                        Certificate Available
                      </Badge>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <BarChart3 className="h-5 w-5 text-accent" />
                  <span>Course Statistics</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Total Materials:</span>
                  <span className="font-medium text-foreground">
                    {Array.isArray(curricula) ? curricula.reduce((total, curr) => 
                      total + (curr.sections?.reduce((secTotal, sec) => 
                        secTotal + (sec.materials?.length || 0), 0) || 0), 0
                    ) : 0}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Curricula:</span>
                  <span className="font-medium text-foreground">{Array.isArray(curricula) ? curricula.length : 0}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Sections:</span>
                  <span className="font-medium text-foreground">
                    {Array.isArray(curricula) ? curricula.reduce((total, curr) => total + (curr.sections?.length || 0), 0) : 0}
                  </span>
                </div>
                {course.publishedAt && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Published:</span>
                    <span className="font-medium text-foreground">
                      {new Date(course.publishedAt).toLocaleDateString()}
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="curriculum" className="space-y-4">
          {Array.isArray(curricula) && curricula.length > 0 ? (
            <div className="space-y-4">
              {curricula.map((curriculum) => (
                <Card key={curriculum.id} className="glass-card">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex items-start space-x-3 flex-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 mt-0.5"
                          onClick={() => toggleCurriculum(curriculum.id)}
                        >
                          {expandedCurricula.has(curriculum.id) ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </Button>
                        <div className="flex-1">
                          <div className="flex items-start justify-between">
                            <h3 className="font-semibold text-foreground">{curriculum.title}</h3>
                            <div className="flex flex-col items-center space-y-1.5 ml-4">
                              <Badge variant="outline" className="text-xs whitespace-nowrap flex items-center">
                                <Clock className="h-3 w-3 mr-1" />
                                {formatDuration(curriculum.duration || 60)}
                              </Badge>
                              <div className="text-xs text-muted-foreground whitespace-nowrap">
                                {(() => {
                                  const totalMaterials = curriculum.sections?.reduce((total, sec) => total + (sec.materials?.length || 0), 0) || 0
                                  return `${totalMaterials} ${totalMaterials === 1 ? 'material' : 'materials'}`
                                })()}
                              </div>
                            </div>
                          </div>
                          {curriculum.description && (
                            <p className="text-sm text-muted-foreground mt-1">{curriculum.description}</p>
                          )}
                          <div className="flex items-center space-x-2 mt-1">
                            <span className="text-xs text-muted-foreground">Day {curriculum.day}</span>
                            <span className="text-xs text-muted-foreground">•</span>
                            <span className="text-xs font-medium text-foreground">
                              {getCurriculumProgress(curriculum)}% complete
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                    <Progress value={getCurriculumProgress(curriculum)} className="h-2 mt-3" />
                  </CardHeader>
                  
                  {expandedCurricula.has(curriculum.id) && curriculum.sections && (
                    <CardContent className="space-y-3">
                      {curriculum.sections.map((section) => (
                        <div key={section.id} className="border-l-2 border-primary/20 pl-4 space-y-2">
                          <div className="flex items-center justify-between p-2">
                            <div className="flex-1 min-w-0">
                              <h4 className="font-medium text-foreground">{section.title}</h4>
                              {(section.descriptionRich || (section as any).description) && (
                                <TruncatedDescription
                                  description={section.descriptionRich || (section as any).description || ''}
                                  title={section.title}
                                  className="mt-1"
                                />
                              )}
                            </div>
                            <div className="grid grid-cols-[90px_90px] gap-2 items-center ml-2">
                              <Badge variant="outline" className="text-xs whitespace-nowrap justify-self-end">
                                <Clock className="h-3 w-3 mr-1" />
                                {formatDuration(section.duration || 30)}
                              </Badge>
                              <div className="text-xs text-muted-foreground whitespace-nowrap justify-self-start">
                                {section.materials?.length || 0} {section.materials?.length === 1 ? 'material' : 'materials'}
                              </div>
                            </div>
                          </div>
                          
                          {section.materials && section.materials.length > 0 && (
                            <div className="space-y-2 pl-2">
                              {section.materials.map((material) => {
                                const IconComponent = getMaterialIcon(material)
                                return (
                                  <div
                                    key={material.id}
                                    className="flex items-center space-x-3 p-2 rounded-lg hover:bg-muted/10 transition-colors cursor-pointer group"
                                    onClick={() => {
                                      try {
                                        console.info('Analytics: material_clicked', {
                                          materialId: material.id,
                                          materialTitle: material.title,
                                          materialType: material.type,
                                          courseId: courseId
                                        });
                                      } catch (e) {
                                        // Silent fail for analytics
                                      }
                                      // Open material in player
                                      setSelectedMaterial(material)
                                      setMaterialPlayerOpen(true)
                                    }}
                                  >
                                    <div className="flex items-center justify-center w-5">
                                      {material.isComplete ? (
                                        <CheckCircle2 className="h-4 w-4 text-success" />
                                      ) : (
                                        <Circle className="h-4 w-4 text-muted-foreground" />
                                      )}
                                    </div>
                                    <div className={`p-1.5 rounded ${getMaterialTypeColor(material.type)} w-8 flex items-center justify-center`}>
                                      <IconComponent className="h-4 w-4" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                                        {material.title}
                                      </p>
                                      {(material.descriptionRich || (material as any).description) && (
                                        <TruncatedDescription
                                          description={material.descriptionRich || (material as any).description || ''}
                                          title={material.title}
                                          className="mt-1"
                                        />
                                      )}
                                    </div>
                                    <div className="grid grid-cols-[90px_90px] gap-2 items-center">
                                      <Badge variant="outline" className="text-xs whitespace-nowrap justify-self-end">
                                        <Clock className="h-3 w-3 mr-1" />
                                        {formatDuration(material.duration || 30)}
                                      </Badge>
                                      <Badge variant="outline" className="text-xs justify-self-start">
                                        {material.type}
                                      </Badge>
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      ))}
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          ) : (
            <Card className="glass-card">
              <CardContent className="text-center py-12">
                <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-foreground mb-2">Course Content Coming Soon</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  The course materials are being prepared and will be available soon. You'll be notified when they're ready.
                </p>
                <div className="flex flex-col sm:flex-row gap-3 justify-center mt-6">
                  <Button 
                    onClick={() => router.push('/app/dashboard')}
                    variant="outline"
                  >
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    Browse Other Courses
                  </Button>
                  <Button 
                    onClick={() => window.location.reload()}
                    variant="default"
                  >
                    <Clock className="h-4 w-4 mr-2" />
                    Check for Updates
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

      </Tabs>

      {/* Material Player Modal */}
      {selectedMaterial && (
        <MaterialPlayer
          material={selectedMaterial}
          materials={curricula.flatMap(curr => 
            curr.sections?.flatMap(sec => sec.materials || []) || []
          )}
          isOpen={materialPlayerOpen}
          onClose={() => {
            setMaterialPlayerOpen(false)
            setSelectedMaterial(null)
          }}
          onNavigate={(direction) => {
            const allMaterials = curricula.flatMap(curr => 
              curr.sections?.flatMap(sec => sec.materials || []) || []
            )
            const currentIndex = allMaterials.findIndex(m => m.id === selectedMaterial?.id)
            
            if (direction === 'prev' && currentIndex > 0) {
              setSelectedMaterial(allMaterials[currentIndex - 1] || null)
            } else if (direction === 'next' && currentIndex < allMaterials.length - 1) {
              setSelectedMaterial(allMaterials[currentIndex + 1] || null)
            }
          }}
          onComplete={async (materialId) => {
            // Optimistically update local material completion status
            setCurricula(prev => {
              const updatedCurricula = prev.map(curr => ({
                ...curr,
                sections: curr.sections?.map(sec => ({
                  ...sec,
                  materials: sec.materials?.map(mat => 
                    mat.id === materialId ? { ...mat, isComplete: true, completedAt: new Date() } : mat
                  )
                }))
              }))
              
              // Update selectedMaterial if it's the one that was completed
              if (selectedMaterial?.id === materialId) {
                const updatedMaterial = updatedCurricula
                  .flatMap(curr => curr.sections || [])
                  .flatMap(sec => sec.materials || [])
                  .find(mat => mat.id === materialId)
                if (updatedMaterial) {
                  setSelectedMaterial(updatedMaterial)
                }
              }
              
              // Recalculate course progress and update completion status
              const newCourseProgress = calculateCourseProgress(updatedCurricula)
              setCompletionStatus((prev: any) => prev ? {
                ...prev,
                courseProgress: newCourseProgress
              } : {
                courseProgress: newCourseProgress,
                completedMaterials: updatedCurricula.reduce((total, curr) => 
                  total + (curr.sections?.reduce((secTotal, sec) => 
                    secTotal + (sec.materials?.filter(mat => mat.isComplete).length || 0), 0) || 0), 0
                ),
                totalMaterials: updatedCurricula.reduce((total, curr) => 
                  total + (curr.sections?.reduce((secTotal, sec) => 
                    secTotal + (sec.materials?.length || 0), 0) || 0), 0
                )
              })
              
              return updatedCurricula
            })

            // Refetch completion status from server to ensure consistency
            // Wait a bit for the server to process the completion
            await new Promise(resolve => setTimeout(resolve, 500))
            
            try {
              // Refetch all materials' completion status from server to ensure consistency
              const currentCurricula = curricula
              if (currentCurricula && currentCurricula.length > 0) {
                // Get all material IDs
                const allMaterialIds: string[] = []
                currentCurricula.forEach(curr => {
                  curr.sections?.forEach(sec => {
                    sec.materials?.forEach(mat => {
                      allMaterialIds.push(mat.id)
                    })
                  })
                })

                // Fetch completion status for all materials in parallel
                const completionResults = await Promise.all(
                  allMaterialIds.map(async (matId) => {
                    try {
                      const status = await apiClient.getMaterialCompletionStatus(matId)
                      return { materialId: matId, isComplete: status.isComplete, completedAt: status.completedAt }
                    } catch (error) {
                      console.warn(`Failed to refetch completion for material ${matId}:`, error)
                      // Fall back to existing status
                      const existingMaterial = currentCurricula
                        .flatMap(curr => curr.sections || [])
                        .flatMap(sec => sec.materials || [])
                        .find(mat => mat.id === matId)
                      return { 
                        materialId: matId, 
                        isComplete: existingMaterial?.isComplete || false,
                        completedAt: existingMaterial?.completedAt
                      }
                    }
                  })
                )

                // Create a map of completion statuses
                const completionMap = new Map(
                  completionResults.map(r => [r.materialId, { isComplete: r.isComplete, completedAt: r.completedAt }])
                )
                
                // Update curricula with server-confirmed completion status
                setCurricula(prev => {
                  const updatedCurricula = prev.map(curr => ({
                    ...curr,
                    sections: curr.sections?.map(sec => ({
                      ...sec,
                      materials: sec.materials?.map(mat => {
                        const completion = completionMap.get(mat.id)
                        if (completion) {
                          return {
                            ...mat,
                            isComplete: completion.isComplete,
                            completedAt: completion.completedAt ? new Date(completion.completedAt) : (completion.isComplete ? new Date() : mat.completedAt)
                          }
                        }
                        return mat
                      })
                    }))
                  }))
                  
                  // Update selectedMaterial with server-confirmed status
                  if (selectedMaterial) {
                    const updatedMaterial = updatedCurricula
                      .flatMap(curr => curr.sections || [])
                      .flatMap(sec => sec.materials || [])
                      .find(mat => mat.id === selectedMaterial.id)
                    if (updatedMaterial) {
                      setSelectedMaterial(updatedMaterial)
                    }
                  }
                  
                  // Recalculate course progress with server data
                  const newCourseProgress = calculateCourseProgress(updatedCurricula)
                  setCompletionStatus((prev: any) => prev ? {
                    ...prev,
                    courseProgress: newCourseProgress
                  } : {
                    courseProgress: newCourseProgress,
                    completedMaterials: updatedCurricula.reduce((total, curr) => 
                      total + (curr.sections?.reduce((secTotal, sec) => 
                        secTotal + (sec.materials?.filter(mat => mat.isComplete).length || 0), 0) || 0), 0
                    ),
                    totalMaterials: updatedCurricula.reduce((total, curr) => 
                      total + (curr.sections?.reduce((secTotal, sec) => 
                        secTotal + (sec.materials?.length || 0), 0) || 0), 0
                    )
                  })
                  
                  return updatedCurricula
                })
              }
            } catch (error) {
              console.error('Failed to refetch material completion status:', error)
              // Don't show error to user as the optimistic update is already applied
            }
          }}
          courseId={courseId}
          sectionTitle={curricula
            .flatMap(curr => curr.sections || [])
            .find(sec => sec.materials?.some(mat => mat.id === selectedMaterial?.id))?.title
          }
        />
      )}
    </div>
  </div>
)
}