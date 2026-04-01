'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ExternalLink, AlertCircle, Loader2, Youtube } from 'lucide-react'
import { sanitizeYouTubeIframe, extractVideoIdFromEmbedUrl } from '@/lib/youtube-iframe-utils'

interface YoutubePreviewProps {
  youtubeEmbedUrl: string // Now contains iframe code, not just URL
  materialId: string
  fileName?: string
  className?: string
  compact?: boolean
}

export function YoutubePreview({ youtubeEmbedUrl, materialId, fileName, className = '', compact = false }: YoutubePreviewProps) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [embedReady, setEmbedReady] = useState(false)
  const [sanitizedResult, setSanitizedResult] = useState<ReturnType<typeof sanitizeYouTubeIframe> | null>(null)

  // Check if the input looks like an iframe or just a URL for backward compatibility
  const isIframeCode = youtubeEmbedUrl.trim().toLowerCase().includes('<iframe')
  
  let videoId: string | null = null
  let watchUrl: string | null = null
  let thumbnailUrl: string | null = null

  if (isIframeCode) {
    // New iframe-based approach
    const result = sanitizeYouTubeIframe(youtubeEmbedUrl)
    if (result.isValid && result.originalSrc) {
      videoId = extractVideoIdFromEmbedUrl(result.originalSrc!)
      watchUrl = videoId ? `https://www.youtube.com/watch?v=${videoId}` : null
      thumbnailUrl = videoId ? `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg` : null
    }
  } else {
    // Legacy URL-based approach for backward compatibility
    const extractVideoId = (url: string) => {
      const patterns = [
        /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/,
        /^([a-zA-Z0-9_-]{11})$/
      ]
      
      for (const pattern of patterns) {
        const match = url.match(pattern)
        if (match && match[1]) return match[1]
      }
      return null
    }

    videoId = extractVideoId(youtubeEmbedUrl)
    watchUrl = videoId ? `https://www.youtube.com/watch?v=${videoId}` : youtubeEmbedUrl
    thumbnailUrl = videoId ? `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg` : null
  }

  useEffect(() => {
    if (isIframeCode) {
      // Handle iframe code input
      const result = sanitizeYouTubeIframe(youtubeEmbedUrl)
      setSanitizedResult(result)
      
      if (!result.isValid) {
        setError(result.error || 'Invalid YouTube iframe code')
        setLoading(false)
        return
      }

      // Simulate loading delay for iframe
      const timer = setTimeout(() => {
        setLoading(false)
        setEmbedReady(true)
      }, 1000)

      return () => clearTimeout(timer)
    } else {
      // Handle legacy URL input
      if (!videoId) {
        setError('Invalid YouTube URL')
        setLoading(false)
        return
      }

      // Simulate loading delay for iframe
      const timer = setTimeout(() => {
        setLoading(false)
        setEmbedReady(true)
      }, 1000)

      return () => clearTimeout(timer)
    }
  }, [youtubeEmbedUrl, isIframeCode, videoId])

  const openOnYoutube = () => {
    if (watchUrl) {
      window.open(watchUrl, '_blank')
    }
  }

  if (loading) {
    if (compact) {
      return (
        <div className={`${className} p-2`}>
          <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-lg p-2 flex items-center space-x-2">
            <Loader2 className="h-4 w-4 text-red-500 animate-spin flex-shrink-0" />
            <p className="text-xs text-red-600 truncate">Loading...</p>
          </div>
        </div>
      )
    }
    return (
      <Card className={`${className} border-dashed border-2 border-red-200`}>
        <CardContent className="p-4">
          <div className="flex items-center justify-center h-40 bg-red-50 rounded-lg">
            <div className="flex flex-col items-center space-y-2">
              <Loader2 className="h-6 w-6 text-red-500 animate-spin" />
              <p className="text-sm text-red-600">Loading YouTube video...</p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (error || (!isIframeCode && !videoId) || (isIframeCode && (!sanitizedResult || !sanitizedResult.isValid))) {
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
          <div className="flex items-center justify-center h-40 bg-destructive/5 rounded-lg">
            <div className="flex flex-col items-center space-y-2">
              <AlertCircle className="h-6 w-6 text-destructive" />
              <p className="text-sm text-destructive">{error || 'Invalid YouTube URL'}</p>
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
        <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-lg p-3 flex items-center space-x-3">
          <div className="flex-shrink-0">
            <Youtube className="h-6 w-6 text-red-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">
              {fileName ?? 'YouTube Video'}
            </p>
            {videoId && (
              <p className="text-xs text-gray-500">ID: {videoId}</p>
            )}
          </div>
          <div className="flex items-center space-x-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={openOnYoutube}
              className="h-8 w-8 p-0 hover:bg-red-200"
              title="Open on YouTube"
            >
              <ExternalLink className="h-4 w-4 text-red-600" />
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <Card className={`${className} border-red-200`}>
      <CardContent className="p-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Badge variant="secondary" className="bg-red-100 text-red-800">
                <Youtube className="h-3 w-3 mr-1" />
                YouTube
              </Badge>
              {fileName && (
                <span className="text-sm text-muted-foreground truncate">{fileName}</span>
              )}
            </div>
            
            <Button
              size="sm"
              variant="ghost"
              onClick={openOnYoutube}
              className="h-8 w-8 p-0"
              title="Open on YouTube"
            >
              <ExternalLink className="h-4 w-4" />
            </Button>
          </div>
          
          <div className="relative aspect-video bg-gray-900 rounded-lg overflow-hidden">
            {embedReady && isIframeCode && sanitizedResult && sanitizedResult.sanitizedHtml ? (
              // Render sanitized iframe directly
              <div 
                className="w-full h-full"
                dangerouslySetInnerHTML={{ 
                  __html: sanitizedResult.sanitizedHtml.replace(
                    '<iframe',
                    '<iframe class="w-full h-full" style="border: 0;" loading="lazy"'
                  )
                }}
              />
            ) : embedReady && !isIframeCode && videoId && (
              // Legacy: construct iframe for URL-based input
              <iframe
                src={`https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`}
                title={fileName ?? "YouTube Video"}
                className="w-full h-full"
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                loading="lazy"
                onError={() => setError('Failed to load YouTube video')}
              />
            )}
            
            {/* Thumbnail fallback */}
            {!embedReady && thumbnailUrl && (
              <div className="relative w-full h-full">
                <img
                  src={thumbnailUrl}
                  alt={fileName ?? "YouTube Video Thumbnail"}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                  <div className="w-16 h-16 bg-red-600 rounded-full flex items-center justify-center">
                    <div className="w-0 h-0 border-t-6 border-b-6 border-l-8 border-transparent border-l-white ml-1" />
                  </div>
                </div>
              </div>
            )}
          </div>
          
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center space-x-2">
              {videoId && <span>Video ID: {videoId}</span>}
              {isIframeCode && (
                <Badge variant="outline" className="text-xs">
                  Iframe Code
                </Badge>
              )}
            </div>
            {watchUrl && (
              <Button
                size="sm"
                variant="outline"
                onClick={openOnYoutube}
                className="h-7 px-2 text-xs"
              >
                <Youtube className="h-3 w-3 mr-1" />
                Watch on YouTube
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}