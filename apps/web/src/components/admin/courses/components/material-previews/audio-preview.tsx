'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Play, Pause, Volume2, VolumeX, AlertCircle, Loader2, Music, Download, ExternalLink } from 'lucide-react'
import { apiClient } from '@/lib/api-client'

interface AudioPreviewProps {
  materialId: string
  fileName?: string
  sizeBytes?: number
  className?: string
  compact?: boolean
}

export function AudioPreview({ materialId, fileName, sizeBytes, className = '', compact = false }: AudioPreviewProps) {
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  
  const audioRef = React.useRef<HTMLAudioElement>(null)

  useEffect(() => {
    const fetchAudioUrl = async () => {
      try {
        setLoading(true)
        setError(null)
        const response = await apiClient.getMaterialSignedUrl(materialId)
        setAudioUrl(response.signedUrl)
      } catch (err) {
        console.error('Failed to fetch audio URL:', err)
        setError('Failed to load audio')
      } finally {
        setLoading(false)
      }
    }

    fetchAudioUrl()
  }, [materialId])

  const togglePlay = () => {
    if (!audioRef.current) return
    
    if (isPlaying) {
      audioRef.current.pause()
    } else {
      audioRef.current.play()
    }
    setIsPlaying(!isPlaying)
  }

  const toggleMute = () => {
    if (!audioRef.current) return
    
    audioRef.current.muted = !isMuted
    setIsMuted(!isMuted)
  }

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime)
    }
  }

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration)
    }
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const handleDownload = async () => {
    if (!audioUrl) return
    
    try {
      const response = await fetch(audioUrl)
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName || 'audio.mp3'
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (err) {
      console.error('Download failed:', err)
    }
  }

  const openInNewTab = () => {
    if (audioUrl) {
      window.open(audioUrl, '_blank')
    }
  }

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return ''
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(1024))
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`
  }

  if (loading) {
    if (compact) {
      return (
        <div className={`${className} p-2`}>
          <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-2 flex items-center space-x-2">
            <Loader2 className="h-4 w-4 text-green-500 animate-spin flex-shrink-0" />
            <p className="text-xs text-green-600 truncate">Loading...</p>
          </div>
        </div>
      )
    }
    return (
      <Card className={`${className} border-dashed border-2 border-green-200`}>
        <CardContent className="p-4">
          <div className="flex items-center justify-center h-20 bg-green-50 rounded-lg">
            <div className="flex items-center space-x-2">
              <Loader2 className="h-5 w-5 text-green-500 animate-spin" />
              <p className="text-sm text-green-600">Loading audio...</p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (error) {
    if (compact) {
      return (
        <div className={`${className} p-2`}>
          <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-lg p-2 flex items-center space-x-2">
            <AlertCircle className="h-4 w-4 text-red-500 flex-shrink-0" />
            <p className="text-xs text-red-600 truncate">Error</p>
          </div>
        </div>
      )
    }
    return (
      <Card className={`${className} border-destructive border-2 border-dashed`}>
        <CardContent className="p-4">
          <div className="flex items-center justify-center h-20 bg-destructive/5 rounded-lg">
            <div className="flex items-center space-x-2">
              <AlertCircle className="h-5 w-5 text-destructive" />
              <p className="text-sm text-destructive">{error}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  // Compact mode
  if (compact) {
    return (
      <div className={`${className} p-2`}>
        <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-3 flex items-center space-x-3">
          <div className="flex-shrink-0">
            <Music className="h-6 w-6 text-green-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">
              {fileName || 'Audio File'}
            </p>
            {sizeBytes && (
              <p className="text-xs text-gray-500">{formatFileSize(sizeBytes)}</p>
            )}
          </div>
          {audioUrl && (
            <div className="flex items-center space-x-1">
              <audio
                ref={audioRef}
                src={audioUrl}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onTimeUpdate={handleTimeUpdate}
                onLoadedMetadata={handleLoadedMetadata}
                onError={() => setError('Audio playback error')}
                preload="metadata"
                className="hidden"
              />
              <Button
                size="sm"
                variant="ghost"
                onClick={togglePlay}
                className="h-8 w-8 p-0 hover:bg-green-200"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 text-green-600" />
                ) : (
                  <Play className="h-4 w-4 text-green-600" />
                )}
              </Button>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <Card className={`${className} border-green-200`}>
      <CardContent className="p-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Badge variant="secondary" className="bg-green-100 text-green-800">
                🎵 Audio
              </Badge>
              {fileName && (
                <span className="text-sm text-muted-foreground truncate">{fileName}</span>
              )}
              {sizeBytes && (
                <span className="text-xs text-muted-foreground">({formatFileSize(sizeBytes)})</span>
              )}
            </div>
            
            <div className="flex items-center space-x-1">
              <Button
                size="sm"
                variant="ghost"
                onClick={handleDownload}
                className="h-8 w-8 p-0"
                title="Download audio"
              >
                <Download className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={openInNewTab}
                className="h-8 w-8 p-0"
                title="Open in new tab"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
          </div>
          
          <div className="bg-gradient-to-r from-green-50 to-blue-50 rounded-lg p-4">
            {audioUrl && (
              <>
                <audio
                  ref={audioRef}
                  src={audioUrl}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onTimeUpdate={handleTimeUpdate}
                  onLoadedMetadata={handleLoadedMetadata}
                  onError={() => setError('Audio playback error')}
                  preload="metadata"
                  className="hidden"
                />
                
                {/* Audio Visualization */}
                <div className="flex items-center justify-center mb-4">
                  <div className="flex items-center space-x-2">
                    <Music className="h-8 w-8 text-green-500" />
                    <div className="flex space-x-1">
                      {[...Array(5)].map((_, i) => (
                        <div
                          key={i}
                          className={`w-1 bg-green-400 rounded-full transition-all duration-200 ${
                            isPlaying ? 'animate-pulse h-8' : 'h-4'
                          }`}
                          style={{
                            animationDelay: `${i * 0.1}s`,
                            height: isPlaying ? `${Math.random() * 32 + 16}px` : '16px'
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
                
                {/* Controls */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={togglePlay}
                      className="bg-green-200 hover:bg-green-300 text-green-800"
                    >
                      {isPlaying ? (
                        <Pause className="h-4 w-4" />
                      ) : (
                        <Play className="h-4 w-4" />
                      )}
                    </Button>
                    
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={toggleMute}
                      className="bg-green-200 hover:bg-green-300 text-green-800"
                    >
                      {isMuted ? (
                        <VolumeX className="h-4 w-4" />
                      ) : (
                        <Volume2 className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  
                  {duration > 0 && (
                    <div className="text-sm text-green-700">
                      {formatTime(currentTime)} / {formatTime(duration)}
                    </div>
                  )}
                </div>
                
                {/* Progress Bar */}
                {duration > 0 && (
                  <div className="mt-3">
                    <div className="w-full bg-green-200 rounded-full h-2">
                      <div
                        className="bg-green-500 h-2 rounded-full transition-all duration-200"
                        style={{
                          width: `${(currentTime / duration) * 100}%`
                        }}
                      />
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}