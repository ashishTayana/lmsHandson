'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { toast } from 'sonner'
import { apiClient, Material, MaterialType } from '@/lib/api-client'
import { normalizeMaterialType, isMaterialType, requiresSignedUrl, getMaterialTypeLabel } from '@/lib/material'
import { useLearnerAuth } from '@/contexts/learner-auth-provider'
import { getApiErrorMessage } from '@/lib/error'
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Circle,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Video,
  Youtube,
  Link as LinkIcon,
  X,
  Loader2,
  AlertTriangle
} from 'lucide-react'

// Dynamic imports for heavy libraries
import dynamic from 'next/dynamic'


// Clappr Video Player Component
const ClapprPlayer = dynamic(() => import('./ClapprPlayer'), {
  loading: () => (
    <div className="flex items-center justify-center h-96 bg-black rounded-lg">
      <Loader2 className="h-8 w-8 animate-spin text-white" />
    </div>
  ),
  ssr: false
})

// Document Viewer Component
const DocumentViewer = dynamic(() => import('./DocumentViewer'), {
  loading: () => (
    <div className="flex items-center justify-center h-96">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  ),
  ssr: false
})

export interface MaterialPlayerProps {
  material: Material | null
  materials: Material[]
  isOpen: boolean
  onClose: () => void
  onNavigate?: (direction: 'prev' | 'next') => void
  onComplete?: (materialId: string) => void
  courseId: string
  sectionTitle?: string
}

interface ProgressState {
  [materialId: string]: {
    completed: boolean
    progress: number
    lastAccessed: Date
  }
}

// Utility function to strip HTML tags from text
const stripHtmlTags = (html: string): string => {
  if (!html) return ''
  
  if (typeof document !== 'undefined') {
    // Client-side: Use DOM API for better accuracy
    const tempDiv = document.createElement('div')
    tempDiv.innerHTML = html
    return tempDiv.textContent || tempDiv.innerText || ''
  }
  
  // Server-side fallback: Use regex to strip tags
  return html
    .replace(/<[^>]*>/g, '') // Remove HTML tags
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .trim()
}

export default function MaterialPlayer({
  material,
  materials,
  isOpen,
  onClose,
  onNavigate,
  onComplete,
  courseId,
  sectionTitle
}: MaterialPlayerProps) {
  const { user } = useLearnerAuth()
  const [isLoading, setIsLoading] = useState(false)
  const [contentError, setContentError] = useState<string | null>(null)
  const [signedUrl, setSignedUrl] = useState<string | null>(null)
  const [progressState, setProgressState] = useState<ProgressState>({})
  const [videoProgress, setVideoProgress] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [serverCompletionStatus, setServerCompletionStatus] = useState<{[materialId: string]: boolean}>({})
  const [isLoadingCompletion, setIsLoadingCompletion] = useState(false)
  const progressUpdateRef = useRef<NodeJS.Timeout>()

  // Get current material index for navigation
  const currentIndex = material ? materials.findIndex(m => m.id === material.id) : -1
  const hasPrev = currentIndex > 0
  const hasNext = currentIndex < materials.length - 1
  // Use server-side completion status as the source of truth, but also check material prop for sync
  const isCompleted = material ? (
    serverCompletionStatus[material.id] ?? 
    material.isComplete ?? 
    progressState[material.id]?.completed ?? 
    false
  ) : false

  // Load material content and completion status when material changes
  useEffect(() => {
    if (material && isOpen && user) {
      loadMaterialContent(material)
      // Always fetch fresh completion status from server when opening material
      fetchMaterialCompletionStatus(material.id)
      
      // Track last opened material for "Continue Learning"
      try {
        localStorage.setItem(`last_opened_material_${user?.id}_${courseId}`, material.id)
      } catch (error) {
        console.warn('Failed to save last opened material:', error)
      }
      
      emitAnalyticsEvent('material_opened', {
        materialId: material.id,
        materialType: material.type,
        materialTitle: material.title,
        courseId
      })
    }
  }, [material?.id, isOpen, user])

  // Load progress state from localStorage and server
  useEffect(() => {
    if (user && courseId) {
      loadProgressState()
      
      // Clear localStorage on mount to prevent stale completion data
      // Server data (material.isComplete) is now the primary source of truth
      if (typeof window !== 'undefined') {
        console.log('Clearing stale localStorage completion data to sync with server')
        localStorage.removeItem(`course_progress_${user?.id}_${courseId}`)
        setProgressState({})
      }
    }
  }, [user, courseId])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (progressUpdateRef.current) {
        clearTimeout(progressUpdateRef.current)
      }
    }
  }, [])

  // Fetch completion status from server using API client
  const fetchMaterialCompletionStatus = async (materialId: string) => {
    if (!user || !materialId) return
    
    setIsLoadingCompletion(true)
    try {
      const completionStatus = await apiClient.getMaterialCompletionStatus(materialId)
      setServerCompletionStatus(prev => ({
        ...prev,
        [materialId]: completionStatus.isComplete || false
      }))
      console.log(`[MaterialPlayer] Material ${materialId} completion status:`, completionStatus.isComplete)
      console.log(`[MaterialPlayer] Full completion data:`, completionStatus)
    } catch (error) {
      console.error('Error fetching material completion status:', error)
      // Don't show error toast for failed status fetch as it's not critical
      // If fetch fails, sync with material prop as fallback
      if (material && material.id === materialId && material.isComplete !== undefined) {
        setServerCompletionStatus(prev => ({
          ...prev,
          [materialId]: material.isComplete || false
        }))
      }
    } finally {
      setIsLoadingCompletion(false)
    }
  }

  // Sync serverCompletionStatus with material prop when it changes
  useEffect(() => {
    if (material?.id && material.isComplete !== undefined) {
      // Update server status if material prop indicates completion but our state doesn't
      const currentStatus = serverCompletionStatus[material.id]
      if (material.isComplete && currentStatus !== true) {
        setServerCompletionStatus(prev => ({
          ...prev,
          [material.id]: true
        }))
      }
    }
  }, [material?.id, material?.isComplete])

  const loadMaterialContent = async (mat: Material) => {
    if (!mat) return

    console.log(`[MaterialPlayer] Loading ${mat.type} material: ${mat.title}`)

    setIsLoading(true)
    setContentError(null)
    setSignedUrl(null)

    try {

      // Handle different material types
      const normalizedType = normalizeMaterialType(mat.type);
      
      if (normalizedType === 'youtube') {
        // YouTube materials use youtubeEmbedUrl
        if (mat.youtubeEmbedUrl) {
          setSignedUrl(mat.youtubeEmbedUrl)
        } else {
          setContentError('YouTube URL not available')
        }
      } else if (requiresSignedUrl(normalizedType)) {
        // File-based materials need signed URLs
        if (mat.storageKey) {
          const response = await apiClient.getMaterialSignedUrl(mat.id)
          
          if (response && response.signedUrl) {
            setSignedUrl(response.signedUrl)
          } else {
            throw new Error('No signed URL received from server')
          }
        } else {
          setContentError('Material file not available - no storage key')
        }
      } else if (mat.publicUrl) {
        // Use public URL for other material types
        setSignedUrl(mat.publicUrl)
      } else if (mat.linkUrl) {
        // Use direct link URL
        setSignedUrl(mat.linkUrl)
      } else {
        setContentError('Material content not available')
      }
    } catch (error) {
      console.error('Failed to get material signed URL:', error)
      setContentError(getApiErrorMessage(error))
      toast.error(`Failed to load material: ${getApiErrorMessage(error)}`)
    } finally {
      setIsLoading(false)
    }
  }

  const loadProgressState = () => {
    try {
      const saved = localStorage.getItem(`course_progress_${user?.id}_${courseId}`)
      if (saved) {
        setProgressState(JSON.parse(saved))
      }
    } catch (error) {
      console.warn('Failed to load progress state from localStorage:', error)
    }
  }

  const saveProgressState = (newState: ProgressState) => {
    setProgressState(newState)
    try {
      localStorage.setItem(`course_progress_${user?.id}_${courseId}`, JSON.stringify(newState))
    } catch (error) {
      console.warn('Failed to save progress state to localStorage:', error)
    }
  }

  const markMaterialComplete = async (materialId: string) => {
    if (!user || !materialId) return

    // Optimistically update local state for immediate UI feedback
    const newState = {
      ...progressState,
      [materialId]: {
        completed: true,
        progress: 100,
        lastAccessed: new Date()
      }
    } as ProgressState
    
    saveProgressState(newState)
    
    // Optimistically update server completion status
    setServerCompletionStatus(prev => ({
      ...prev,
      [materialId]: true
    }))

    try {
      // Update progress on server
      await apiClient.markMaterialComplete(materialId)
      console.log('Material marked as complete on server:', materialId)
      
      // Refresh server completion status to ensure accuracy
      await fetchMaterialCompletionStatus(materialId)
      
      toast.success('Material marked as complete!')
    } catch (error) {
      console.error('Failed to mark material complete on server:', error)
      
      // Extract specific error message from the error
      let errorMessage = 'Failed to mark material complete. Please try again.'
      if (error instanceof Error) {
        // Check if error message contains validation details
        const errorText = error.message
        if (errorText.includes('Material cannot be completed')) {
          // Extract the specific validation issues
          errorMessage = errorText
        } else if (errorText.includes('already completed')) {
          errorMessage = 'This material is already marked as complete.'
        } else {
          errorMessage = `Failed to mark material complete: ${errorText}`
        }
      }
      
      toast.error(errorMessage)
      
      // Revert optimistic updates on failure
      setServerCompletionStatus(prev => ({
        ...prev,
        [materialId]: false
      }))
      const revertedState = {
        ...progressState,
        [materialId]: {
          completed: false,
          progress: progressState[materialId]?.progress || 0,
          lastAccessed: new Date()
        }
      } as ProgressState
      saveProgressState(revertedState)
      return
    }

    // Emit analytics
    emitAnalyticsEvent('material_completed', {
      materialId,
      materialType: material?.type,
      materialTitle: material?.title,
      courseId,
      progressPercent: 100
    })

    // Notify parent - this will trigger a refresh of the curricula state
    onComplete?.(materialId)
    
    // Ensure we keep the server status updated after completion
    // Small delay to allow server to process the completion
    setTimeout(() => {
      fetchMaterialCompletionStatus(materialId)
    }, 500)
  }

  const handleVideoProgress = (progress: number) => {
    if (!material) return

    setVideoProgress(progress)

    // Auto-complete at 90% watched
    if (progress >= 90 && !isCompleted) {
      markMaterialComplete(material.id)
    }

    // Update progress state
    const newState = {
      ...progressState,
      [material.id]: {
        completed: isCompleted || false,
        progress: Math.round(progress),
        lastAccessed: new Date()
      }
    }
    saveProgressState(newState)
  }

  const handleNavigation = (direction: 'prev' | 'next') => {
    let newIndex = currentIndex
    if (direction === 'prev' && hasPrev) {
      newIndex = currentIndex - 1
    } else if (direction === 'next' && hasNext) {
      newIndex = currentIndex + 1
    }

    if (newIndex !== currentIndex && materials[newIndex]) {
      // Reset state
      setVideoProgress(0)
      setIsPlaying(false)
      setSignedUrl(null)
      setContentError(null)
      
      // Call parent navigation handler
      onNavigate?.(direction)
    }
  }

  const emitAnalyticsEvent = (eventName: string, data: any) => {
    try {
      console.info(`Analytics: ${eventName}`, data)
      // Integration with analytics service would go here
    } catch (e) {
      // Silent fail for analytics
    }
  }

  const getYouTubeEmbedUrl = (url: string) => {
    const videoId = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]+)/)?.[1]
    return videoId ? `https://www.youtube.com/embed/${videoId}?autoplay=0&rel=0` : url
  }

  const renderMaterialContent = () => {
    if (!material) return null

    if (isLoading) {
      return (
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
            <p className="text-muted-foreground">Loading material...</p>
          </div>
        </div>
      )
    }

    if (contentError) {
      return (
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <AlertTriangle className="h-8 w-8 mx-auto mb-4 text-destructive" />
            <p className="text-destructive mb-4">Failed to load material content</p>
            <p className="text-sm text-muted-foreground mb-4">{contentError}</p>
            <Button 
              onClick={() => loadMaterialContent(material)}
              variant="outline"
              size="sm"
            >
              Try Again
            </Button>
          </div>
        </div>
      )
    }

    const normalizedType = normalizeMaterialType(material.type);
    
    switch (normalizedType) {
      case 'video':
        return (
          <div className="w-full">
            {signedUrl ? (
              <ClapprPlayer
                source={signedUrl}
                onProgress={handleVideoProgress}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onRetry={() => loadMaterialContent(material)}
                className="w-full h-auto max-h-96 rounded-lg"
              />
            ) : (
              <div className="w-full h-96 bg-black rounded-lg flex items-center justify-center">
                <p className="text-white">Video source not available</p>
              </div>
            )}
            
            {videoProgress > 0 && (
              <div className="mt-4">
                <div className="flex justify-between text-sm text-muted-foreground mb-2">
                  <span>Watch Progress</span>
                  <span>{Math.round(videoProgress)}%</span>
                </div>
                <Progress value={videoProgress} className="h-2" />
              </div>
            )}
          </div>
        )

      case 'audio':
        return (
          <div className="w-full">
            {signedUrl ? (
              <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-6">
                <div className="flex items-center space-x-4 mb-4">
                  <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
                    <Volume2 className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-medium">{material.title}</h3>
                    <p className="text-sm text-muted-foreground">Audio File</p>
                  </div>
                </div>
                <audio
                  src={signedUrl}
                  controls
                  controlsList="nodownload"
                  className="w-full"
                  onTimeUpdate={(e) => {
                    const progress = ((e.target as HTMLAudioElement).currentTime / (e.target as HTMLAudioElement).duration) * 100
                    handleVideoProgress(progress)
                  }}
                >
                  Your browser does not support the audio tag.
                </audio>
              </div>
            ) : (
              <div className="w-full h-32 bg-gray-100 rounded-lg flex items-center justify-center">
                <p className="text-gray-500">Audio source not available</p>
              </div>
            )}
          </div>
        )

      case 'youtube':
        return (
          <div className="w-full aspect-video">
            <iframe
              src={material.youtubeEmbedUrl || getYouTubeEmbedUrl(material.linkUrl || '')}
              className="w-full h-full rounded-lg"
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              title={material.title}
            />
          </div>
        )

      case 'pdf':
        return (
          <div className="w-full">
            {signedUrl ? (
              <div className="w-full bg-gray-50 dark:bg-gray-900 rounded-lg overflow-hidden">
                {/* PDF Preview Controls */}
                <div className="flex items-center justify-between p-4 bg-white dark:bg-gray-800 border-b">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-red-50 dark:bg-red-900/20 rounded-lg flex items-center justify-center">
                      <FileText className="h-4 w-4 text-red-600 dark:text-red-400" />
                    </div>
                    <div>
                      <p className="font-medium text-sm">{material.fileName || 'PDF Document'}</p>
                      <p className="text-xs text-muted-foreground">Google Docs PDF Preview</p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    {/* Download functionality removed for content protection */}
                  </div>
                </div>

                {/* PDF Preview using Google Docs viewer - same as DOCX */}
                <div className="relative w-full h-96">
                  <iframe
                    src={`https://docs.google.com/gview?url=${encodeURIComponent(signedUrl)}&embedded=true`}
                    className="w-full h-full border-0"
                    title={`Preview of ${material.fileName || 'PDF document'}`}
                    onLoad={() => {
                      console.log(`[PDF Viewer] Preview loaded successfully via Google Docs viewer`)
                    }}
                    onError={() => {
                      console.error(`[PDF Viewer] Google Docs preview failed`)
                      setContentError('PDF preview failed - unable to display this file')
                    }}
                  />
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <FileText className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">PDF document not available</p>
              </div>
            )}
          </div>
        )

      case 'doc':
      case 'docx':
        return (
          <div className="w-full">
            {signedUrl ? (
              <DocumentViewer 
                url={signedUrl} 
                fileName={material.fileName || undefined}
                contentType={material.contentType || undefined}
                onLoadSuccess={() => console.log('Document loaded successfully')}
                onLoadError={(error: any) => {
                  console.error('Document load error:', error)
                  setContentError('Failed to load document preview')
                }}
              />
            ) : (
              <div className="text-center py-8 space-y-6">
                <div className="w-20 h-20 rounded-full bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center mx-auto">
                  <FileText className="h-10 w-10 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold mb-2">{material.title}</h3>
                  <p className="text-muted-foreground mb-4">
                    {normalizedType === 'docx' ? 'Word Document' : 'Document'}: {material.fileName}
                  </p>
                  <Button disabled variant="outline">
                    <FileText className="h-4 w-4 mr-2" />
                    Document Not Available
                  </Button>
                </div>
              </div>
            )}
          </div>
        )

      case 'image':
        return (
          <div className="text-center">
            {signedUrl ? (
              <div className="space-y-4">
                <img
                  src={signedUrl}
                  alt={material.title}
                  className="max-w-full max-h-96 mx-auto rounded-lg shadow-lg"
                  onError={() => setContentError('Failed to load image')}
                  onLoad={() => console.log('Image loaded successfully')}
                />
                <p className="text-sm text-muted-foreground">{material.fileName}</p>
              </div>
            ) : (
              <div className="w-full h-64 bg-gray-100 dark:bg-gray-800 rounded-lg flex items-center justify-center">
                <div className="text-center">
                  <ImageIcon className="h-12 w-12 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-muted-foreground">Image not available</p>
                </div>
              </div>
            )}
          </div>
        )

      case 'link':
        return (
          <div className="text-center py-8 space-y-6">
            <div className="w-20 h-20 rounded-full bg-green-50 dark:bg-green-900/20 flex items-center justify-center mx-auto">
              <LinkIcon className="h-10 w-10 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <h3 className="text-xl font-semibold mb-2">{material.title}</h3>
              <p className="text-muted-foreground mb-6">External Resource</p>
              {material.descriptionRich && (
                <p className="text-sm text-muted-foreground mb-6 max-w-md mx-auto">
                  {stripHtmlTags(material.descriptionRich)}
                </p>
              )}
              {material.linkUrl && (
                <Button asChild size="lg">
                  <a href={material.linkUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Open Link
                  </a>
                </Button>
              )}
            </div>
          </div>
        )

      case 'html':
        return (
          <div className="prose prose-sm max-w-none dark:prose-invert">
            <div dangerouslySetInnerHTML={{ __html: material.embedHtml || material.descriptionRich || '' }} />
          </div>
        )

      default:
        return (
          <div className="text-center py-8">
            <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mx-auto mb-4">
              <FileText className="h-8 w-8 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground">
              Material type not supported: {getMaterialTypeLabel(normalizedType)} ({material.type})
            </p>
          </div>
        )
    }
  }

  const getMaterialIcon = (type: string) => {
    const normalizedType = normalizeMaterialType(type);
    switch (normalizedType) {
      case 'video': return Video
      case 'youtube': return Youtube
      case 'pdf':
      case 'doc':
      case 'docx': return FileText
      case 'image': return ImageIcon
      case 'link': return LinkIcon
      case 'audio': return Volume2
      case 'html': return FileText
      default: return FileText
    }
  }

  if (!material) return null

  const MaterialIcon = getMaterialIcon(material.type)

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl max-h-[95vh] overflow-y-auto">
        <DialogHeader className="space-y-4 pb-4 border-b">
          <div className="flex items-start justify-between">
            <div className="flex items-center space-x-4 flex-1">
              <div className={`p-3 rounded-xl ${
                isMaterialType(material.type, 'video') || isMaterialType(material.type, 'youtube')
                  ? 'bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400'
                  : isMaterialType(material.type, 'pdf') || isMaterialType(material.type, 'doc') || isMaterialType(material.type, 'docx')
                    ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400'
                    : 'bg-gray-50 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
              }`}>
                <MaterialIcon className="h-6 w-6" />
              </div>
              <div className="flex-1 min-w-0">
                <DialogTitle className="text-left text-xl font-bold line-clamp-2">
                  {material.title}
                </DialogTitle>
                {sectionTitle && (
                  <p className="text-sm text-muted-foreground mt-1">{sectionTitle}</p>
                )}
                {material.descriptionRich && !isMaterialType(material.type, 'html') && (
                  <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                    {stripHtmlTags(material.descriptionRich)}
                  </p>
                )}
              </div>
            </div>
            
            <div className="flex items-center space-x-3">
              <Badge 
                variant={isCompleted ? "default" : "outline"}
                className={`px-3 py-1 ${isCompleted ? "bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400" : ""}`}
              >
                {isCompleted ? (
                  <>
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Completed
                  </>
                ) : (
                  <>
                    <Circle className="h-3 w-3 mr-1" />
                    Not Completed
                  </>
                )}
              </Badge>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Material Content */}
          <div className="min-h-[300px]">
            {renderMaterialContent()}
          </div>

          {/* Navigation and Actions */}
          <div className="flex items-center justify-between pt-4 border-t">
            <div className="flex items-center space-x-4">
              {/* Navigation */}
              <div className="flex items-center space-x-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => handleNavigation('prev')}
                  disabled={!hasPrev}
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Previous
                </Button>
                
                <span className="text-sm text-muted-foreground px-3">
                  {currentIndex + 1} of {materials.length}
                </span>
                
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => handleNavigation('next')}
                  disabled={!hasNext}
                >
                  Next
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>

            {/* Mark Complete Button */}
            <div className="flex items-center space-x-2">
              <Button
                onClick={() => markMaterialComplete(material.id)}
                disabled={isCompleted}
                className={isCompleted ? "opacity-50" : ""}
                size="lg"
              >
                {isCompleted ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Completed
                  </>
                ) : (
                  <>
                    <Circle className="h-4 w-4 mr-2" />
                    Mark as Done
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}