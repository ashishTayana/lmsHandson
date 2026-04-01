'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Play, AlertCircle, Loader2, Download, ExternalLink } from 'lucide-react'
import { apiClient } from '@/lib/api-client'

interface VideoPreviewProps {
  materialId: string
  fileName?: string
  sizeBytes?: number
  className?: string
  compact?: boolean
  showActions?: boolean
}

export function VideoPreview({ 
  materialId, 
  fileName, 
  sizeBytes, 
  className = '', 
  compact = false, 
  showActions = true 
}: VideoPreviewProps) {
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchVideoUrl = async () => {
      try {
        setLoading(true)
        setError(null)
        const response = await apiClient.getMaterialSignedUrl(materialId)
        setVideoUrl(response.signedUrl)
      } catch (err) {
        console.error('Failed to fetch video URL:', err)
        setError('Failed to load video')
      } finally {
        setLoading(false)
      }
    }

    fetchVideoUrl()
  }, [materialId])

  const handleDownload = async () => {
    if (!videoUrl) return
    
    try {
      const response = await fetch(videoUrl)
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName || 'video.mp4'
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (err) {
      console.error('Download failed:', err)
    }
  }

  const openInNewTab = () => {
    if (videoUrl) {
      window.open(videoUrl, '_blank')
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
          <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-2 flex items-center space-x-2">
            <Loader2 className="h-4 w-4 text-blue-500 animate-spin flex-shrink-0" />
            <p className="text-xs text-blue-600 truncate">Loading...</p>
          </div>
        </div>
      )
    }
    return (
      <Card className={`${className} border-dashed border-2 border-blue-200`}>
        <CardContent className="p-4">
          <div className="flex items-center justify-center h-32 bg-blue-50 rounded-lg">
            <div className="flex flex-col items-center space-y-2">
              <Loader2 className="h-6 w-6 text-blue-500 animate-spin" />
              <p className="text-sm text-blue-600">Loading video...</p>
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
          <div className="flex items-center justify-center h-32 bg-destructive/5 rounded-lg">
            <div className="flex flex-col items-center space-y-2">
              <AlertCircle className="h-6 w-6 text-destructive" />
              <p className="text-sm text-destructive">{error}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (compact) {
    return (
      <div className={`${className} p-2`}>
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-3 flex items-center space-x-3">
          <div className="flex-shrink-0 relative">
            <div className="w-10 h-8 bg-gradient-to-br from-gray-800 to-gray-900 rounded flex items-center justify-center">
              <Play className="h-4 w-4 text-white" />
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">
              {fileName || 'Video File'}
            </p>
            {sizeBytes && (
              <p className="text-xs text-gray-500">{formatFileSize(sizeBytes)}</p>
            )}
          </div>
          {showActions && (
            <div className="flex items-center space-x-1">
              <Button
                size="sm"
                variant="ghost"
                onClick={handleDownload}
                className="h-8 w-8 p-0 hover:bg-blue-200"
                title="Download video"
              >
                <Download className="h-4 w-4 text-blue-600" />
              </Button>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className={className}>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Badge variant="secondary" className="bg-blue-100 text-blue-800">
              🎥 Video
            </Badge>
            {fileName && (
              <span className="text-sm text-muted-foreground truncate">{fileName}</span>
            )}
            {sizeBytes && (
              <span className="text-xs text-muted-foreground">({formatFileSize(sizeBytes)})</span>
            )}
          </div>
          
          {showActions && (
            <div className="flex items-center space-x-1">
              <Button
                size="sm"
                variant="ghost"
                onClick={handleDownload}
                className="h-8 w-8 p-0"
                title="Download video"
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
          )}
        </div>
        
        <div className="relative aspect-video bg-gradient-to-br from-gray-800 to-gray-900 rounded-lg overflow-hidden group cursor-pointer hover:from-gray-700 hover:to-gray-800 transition-colors" onClick={openInNewTab}>
          {/* Video Preview Background */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
          
          {/* Play Button Overlay */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center group-hover:bg-white/30 transition-colors">
              <Play className="h-8 w-8 text-white ml-1" />
            </div>
          </div>
          
          {/* Video Info Overlay */}
          <div className="absolute bottom-0 left-0 right-0 p-4">
            <div className="flex items-center justify-between">
              <div className="flex-1 min-w-0">
                <h4 className="font-medium text-white truncate">
                  {fileName || 'Video File'}
                </h4>
                {sizeBytes && (
                  <p className="text-xs text-white/80">{formatFileSize(sizeBytes)}</p>
                )}
              </div>
            </div>
          </div>
        </div>
        
        {showActions && (
          <div className="flex items-center justify-end space-x-2">
            <Button
              size="sm"
              variant="outline"
              onClick={handleDownload}
              className="border-blue-300 text-blue-700 hover:bg-blue-50"
            >
              <Download className="h-4 w-4 mr-2" />
              Download
            </Button>
            <Button
              size="sm"
              onClick={openInNewTab}
              className="bg-blue-500 hover:bg-blue-600 text-white"
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              Open
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}