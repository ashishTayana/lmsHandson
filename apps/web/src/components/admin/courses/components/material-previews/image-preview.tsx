'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { AlertCircle, Loader2, ZoomIn, Download, ExternalLink } from 'lucide-react'
import { apiClient } from '@/lib/api-client'

interface ImagePreviewProps {
  materialId: string
  fileName?: string
  sizeBytes?: number
  className?: string
  compact?: boolean
  showActions?: boolean
}

export function ImagePreview({ 
  materialId, 
  fileName, 
  sizeBytes, 
  className = '', 
  compact = false, 
  showActions = true 
}: ImagePreviewProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [imageLoaded, setImageLoaded] = useState(false)
  const [showFullSize, setShowFullSize] = useState(false)

  useEffect(() => {
    const fetchImageUrl = async () => {
      try {
        setLoading(true)
        setError(null)
        const response = await apiClient.getMaterialSignedUrl(materialId)
        setImageUrl(response.signedUrl)
      } catch (err) {
        console.error('Failed to fetch image URL:', err)
        setError('Failed to load image')
      } finally {
        setLoading(false)
      }
    }

    fetchImageUrl()
  }, [materialId])

  const handleImageLoad = () => {
    setImageLoaded(true)
  }

  const handleImageError = () => {
    setError('Failed to load image')
    setImageLoaded(false)
  }

  const handleDownload = async () => {
    if (!imageUrl) return
    
    try {
      const response = await fetch(imageUrl)
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName || 'image'
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (err) {
      console.error('Download failed:', err)
    }
  }

  const openFullSize = () => {
    if (imageUrl) {
      window.open(imageUrl, '_blank')
    }
  }

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return ''
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(1024))
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`
  }

  if (loading) {
    return (
      <Card className={`${className} border-dashed border-2 border-purple-200`}>
        <CardContent className="p-4">
          <div className="flex items-center justify-center h-24 bg-purple-50 rounded-lg">
            <div className="flex flex-col items-center space-y-2">
              <Loader2 className="h-6 w-6 text-purple-500 animate-spin" />
              <p className="text-sm text-purple-600">Loading image...</p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card className={`${className} border-destructive border-2 border-dashed`}>
        <CardContent className="p-4">
          <div className="flex items-center justify-center h-24 bg-destructive/5 rounded-lg">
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
      <div className={`relative ${className}`}>
        {imageUrl && (
          <div className="relative aspect-square bg-gray-100 rounded-lg overflow-hidden">
            {!imageLoaded && (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="h-4 w-4 text-purple-500 animate-spin" />
              </div>
            )}
            <img
              src={imageUrl}
              alt={fileName || 'Preview'}
              className={`w-full h-full object-cover transition-opacity duration-200 ${
                imageLoaded ? 'opacity-100' : 'opacity-0'
              }`}
              onLoad={handleImageLoad}
              onError={handleImageError}
            />
          </div>
        )}
      </div>
    )
  }

  return (
    <div className={className}>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Badge variant="secondary" className="bg-purple-100 text-purple-800">
              🖼️ Image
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
                title="Download image"
              >
                <Download className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={openFullSize}
                className="h-8 w-8 p-0"
                title="Open in new tab"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
        
        <div className="relative">
          {imageUrl && (
            <div className="relative aspect-[4/3] bg-gray-100 rounded-lg overflow-hidden group max-h-48">
              {!imageLoaded && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <Loader2 className="h-6 w-6 text-purple-500 animate-spin" />
                </div>
              )}
              
              <img
                src={imageUrl}
                alt={fileName || 'Preview'}
                className={`w-full h-full object-contain transition-opacity duration-200 ${
                  imageLoaded ? 'opacity-100' : 'opacity-0'
                }`}
                onLoad={handleImageLoad}
                onError={handleImageError}
              />
              
              {/* Hover overlay */}
              {showActions && (
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-200 flex items-center justify-center opacity-0 group-hover:opacity-100">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={openFullSize}
                    className="bg-white/90 hover:bg-white text-gray-800 shadow-md"
                  >
                    <ZoomIn className="h-4 w-4 mr-2" />
                    View Full Size
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}