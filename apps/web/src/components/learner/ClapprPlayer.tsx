'use client'

import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Play, Pause, Volume2, VolumeX, Maximize } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface ClapprPlayerProps {
  source: string
  onProgress?: (progress: number) => void
  onPlay?: () => void
  onPause?: () => void
  onRetry?: () => void
  className?: string
}

export default function ClapprPlayer({ 
  source, 
  onProgress, 
  onPlay, 
  onPause, 
  onRetry,
  className = "w-full aspect-video" 
}: ClapprPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [retryCount, setRetryCount] = useState(0)
  const [hasAttemptedLoad, setHasAttemptedLoad] = useState(false)
  const MAX_RETRIES = 2

  useEffect(() => {
    const video = videoRef.current
    if (!video || !source) return

    // Reset state for new attempts
    setHasAttemptedLoad(false)
    setError(null)
    setIsLoading(true)

    const handleLoadStart = () => {
      setIsLoading(true)
      setError(null)
    }

    const handleCanPlay = () => {
      console.log('[VideoPlayer] Can play - stopping loading')
      setIsLoading(false)
      setRetryCount(0) // Reset retry count on success
    }

    const handleLoadedData = () => {
      console.log('[VideoPlayer] Loaded data - video ready')
      setIsLoading(false)
    }

    const handleError = (e: Event) => {
      const target = e.target as HTMLVideoElement
      console.error('[VideoPlayer] Error:', e)
      
      setIsLoading(false)
      
      // Prevent infinite retries
      if (retryCount >= MAX_RETRIES) {
        setError('Video failed to load after multiple attempts. The video may not be available.')
        return
      }
      
      // Check if it's a network protocol error (common with Supabase storage)
      if (target.error?.code === MediaError.MEDIA_ERR_NETWORK) {
        setError('Network error loading video. The video may be temporarily unavailable.')
      } else {
        setError('Failed to load video. This video format may not be supported for streaming.')
      }
    }

    const handleTimeUpdate = () => {
      if (video && onProgress) {
        const progress = duration > 0 ? (video.currentTime / duration) * 100 : 0
        setCurrentTime(video.currentTime)
        onProgress(progress)
      }
    }

    const handleLoadedMetadata = () => {
      setDuration(video.duration)
    }

    const handlePlay = () => {
      setIsPlaying(true)
      onPlay?.()
    }

    const handlePause = () => {
      setIsPlaying(false)
      onPause?.()
    }

    const handleVolumeChange = () => {
      setIsMuted(video.muted)
    }

    // Add event listeners
    video.addEventListener('loadstart', handleLoadStart)
    video.addEventListener('canplay', handleCanPlay)
    video.addEventListener('loadeddata', handleLoadedData)
    video.addEventListener('error', handleError)
    video.addEventListener('timeupdate', handleTimeUpdate)
    video.addEventListener('loadedmetadata', handleLoadedMetadata)
    video.addEventListener('play', handlePlay)
    video.addEventListener('pause', handlePause)
    video.addEventListener('volumechange', handleVolumeChange)

    // Set video source and mark as attempted
    video.src = source
    setHasAttemptedLoad(true)
    
    console.log('[VideoPlayer] Loading video source:', source)
    video.load()

    return () => {
      video.removeEventListener('loadstart', handleLoadStart)
      video.removeEventListener('canplay', handleCanPlay)
      video.removeEventListener('loadeddata', handleLoadedData)
      video.removeEventListener('error', handleError)
      video.removeEventListener('timeupdate', handleTimeUpdate)
      video.removeEventListener('loadedmetadata', handleLoadedMetadata)
      video.removeEventListener('play', handlePlay)
      video.removeEventListener('pause', handlePause)
      video.removeEventListener('volumechange', handleVolumeChange)
    }
  }, [source]) // Only depend on source changes

  const togglePlayPause = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause()
      } else {
        videoRef.current.play()
      }
    }
  }

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !videoRef.current.muted
    }
  }

  const toggleFullscreen = () => {
    if (videoRef.current) {
      if (videoRef.current.requestFullscreen) {
        videoRef.current.requestFullscreen()
      }
    }
  }

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (videoRef.current && duration > 0) {
      const rect = e.currentTarget.getBoundingClientRect()
      const percentage = (e.clientX - rect.left) / rect.width
      const seekTime = percentage * duration
      videoRef.current.currentTime = seekTime
      setCurrentTime(seekTime)
    }
  }

  const formatTime = (time: number) => {
    const minutes = Math.floor(time / 60)
    const seconds = Math.floor(time % 60)
    return `${minutes}:${seconds.toString().padStart(2, '0')}`
  }

  const manualRetry = () => {
    setError(null)
    setIsLoading(true)
    setRetryCount(prev => prev + 1)
    setHasAttemptedLoad(false)
    
    if (videoRef.current) {
      videoRef.current.src = source
      videoRef.current.load()
    }
    
    onRetry?.() // Notify parent
  }

  if (error) {
    return (
      <div className={`${className} bg-black rounded-lg flex items-center justify-center min-h-[400px]`}>
        <div className="text-center text-white p-8">
          <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-red-400" />
          <p className="mb-2 text-lg">Video Unavailable</p>
          <p className="text-sm text-gray-400 mb-4">{error}</p>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={manualRetry}
            disabled={retryCount >= MAX_RETRIES}
            className="text-white border-white hover:bg-white hover:text-black disabled:opacity-50"
          >
            {retryCount >= MAX_RETRIES ? 'Max Retries Reached' : `Try Again (${retryCount}/${MAX_RETRIES})`}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className={`${className} relative bg-black rounded-lg overflow-hidden min-h-[400px] group`}>
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-10">
          <div className="text-center text-white">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
            <p>Loading video...</p>
          </div>
        </div>
      )}
      
      <video
        ref={videoRef}
        className="w-full h-full min-h-[300px] object-contain"
        preload="none"
        playsInline
        controlsList="nodownload"
        style={{ minHeight: '400px' }}
      />

      {/* Custom Controls */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4 opacity-100 transition-opacity">
        {/* Progress Timeline */}
        {duration > 0 && (
          <div className="mb-3">
            <div 
              className="w-full h-1 bg-white/30 rounded-full cursor-pointer hover:h-2 transition-all"
              onClick={handleSeek}
            >
              <div 
                className="h-full bg-primary rounded-full relative"
                style={{ width: `${(currentTime / duration) * 100}%` }}
              >
                <div className="absolute right-0 top-1/2 transform translate-x-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow-lg opacity-0 hover:opacity-100 transition-opacity" />
              </div>
            </div>
          </div>
        )}
        
        <div className="flex items-center space-x-4">
          <Button
            size="sm"
            variant="ghost"
            onClick={togglePlayPause}
            className="text-white hover:bg-white/20"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </Button>

          <div className="flex-1 text-white text-sm">
            {duration > 0 && (
              <span>{formatTime(currentTime)} / {formatTime(duration)}</span>
            )}
          </div>

          <Button
            size="sm"
            variant="ghost"
            onClick={toggleMute}
            className="text-white hover:bg-white/20"
          >
            {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={toggleFullscreen}
            className="text-white hover:bg-white/20"
          >
            <Maximize className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}