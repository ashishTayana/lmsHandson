'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ExternalLink, Globe, AlertCircle, Loader2 } from 'lucide-react'

interface LinkPreviewProps {
  url: string
  materialId: string
  fileName?: string
  className?: string
  compact?: boolean
}

interface LinkMetadata {
  title?: string
  description?: string
  favicon?: string
  domain?: string
}

export function LinkPreview({ url, materialId, fileName, className = '', compact = false }: LinkPreviewProps) {
  const [metadata, setMetadata] = useState<LinkMetadata | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchLinkMetadata = async () => {
      try {
        setLoading(true)
        setError(null)

        // Extract domain from URL
        const urlObj = new URL(url)
        const domain = urlObj.hostname.replace('www.', '')
        
        // For now, we'll just extract basic info from the URL
        // In a real implementation, you might want to fetch metadata from a backend service
        setMetadata({
          domain,
          title: fileName || url,
          description: `External link to ${domain}`,
        })
      } catch (err) {
        console.error('Failed to parse URL:', err)
        setError('Invalid URL')
      } finally {
        setLoading(false)
      }
    }

    if (url) {
      fetchLinkMetadata()
    } else {
      setError('No URL provided')
      setLoading(false)
    }
  }, [url, fileName])

  const openLink = () => {
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }

  const isValidUrl = (string: string) => {
    try {
      new URL(string)
      return true
    } catch (_) {
      return false
    }
  }

  if (loading) {
    if (compact) {
      return (
        <div className={`${className} p-2`}>
          <div className="bg-gradient-to-br from-indigo-50 to-indigo-100 rounded-lg p-2 flex items-center space-x-2">
            <Loader2 className="h-4 w-4 text-indigo-500 animate-spin flex-shrink-0" />
            <p className="text-xs text-indigo-600 truncate">Loading...</p>
          </div>
        </div>
      )
    }
    return (
      <Card className={`${className} border-dashed border-2 border-indigo-200`}>
        <CardContent className="p-4">
          <div className="flex items-center justify-center h-24 bg-indigo-50 rounded-lg">
            <div className="flex items-center space-x-2">
              <Loader2 className="h-5 w-5 text-indigo-500 animate-spin" />
              <p className="text-sm text-indigo-600">Loading link...</p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (error || !isValidUrl(url)) {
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
          <div className="flex items-center justify-center h-24 bg-destructive/5 rounded-lg">
            <div className="flex items-center space-x-2">
              <AlertCircle className="h-5 w-5 text-destructive" />
              <p className="text-sm text-destructive">{error || 'Invalid URL'}</p>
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
        <div className="bg-gradient-to-br from-indigo-50 to-indigo-100 rounded-lg p-3 flex items-center space-x-3 cursor-pointer hover:from-indigo-100 hover:to-indigo-200 transition-colors" onClick={openLink}>
          <div className="flex-shrink-0">
            <Globe className="h-6 w-6 text-indigo-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">
              {metadata?.title || fileName || 'External Link'}
            </p>
            <p className="text-xs text-gray-500 truncate">
              {metadata?.domain || 'External URL'}
            </p>
          </div>
          <div className="flex items-center space-x-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={(e) => {
                e.stopPropagation()
                openLink()
              }}
              className="h-8 w-8 p-0 hover:bg-indigo-200"
              title="Open link"
            >
              <ExternalLink className="h-4 w-4 text-indigo-600" />
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <Card className={`${className} border-indigo-200 hover:border-indigo-300 transition-colors cursor-pointer`} onClick={openLink}>
      <CardContent className="p-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Badge variant="secondary" className="bg-indigo-100 text-indigo-800">
                🔗 Link
              </Badge>
              {metadata?.domain && (
                <span className="text-sm text-muted-foreground">{metadata.domain}</span>
              )}
            </div>
            
            <Button
              size="sm"
              variant="ghost"
              onClick={(e) => {
                e.stopPropagation()
                openLink()
              }}
              className="h-8 w-8 p-0"
              title="Open link"
            >
              <ExternalLink className="h-4 w-4" />
            </Button>
          </div>
          
          <div className="bg-gradient-to-r from-indigo-50 to-blue-50 rounded-lg p-4 hover:from-indigo-100 hover:to-blue-100 transition-colors">
            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0">
                <div className="w-10 h-10 bg-indigo-200 rounded-lg flex items-center justify-center">
                  <Globe className="h-5 w-5 text-indigo-600" />
                </div>
              </div>
              
              <div className="flex-1 min-w-0">
                <h4 className="font-medium text-gray-900 truncate">
                  {metadata?.title || fileName || 'External Link'}
                </h4>
                
                {metadata?.description && (
                  <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                    {metadata.description}
                  </p>
                )}
                
                <div className="mt-2 flex items-center space-x-2">
                  <code className="text-xs bg-white/60 px-2 py-1 rounded border text-indigo-700 truncate max-w-xs">
                    {url}
                  </code>
                </div>
              </div>
            </div>
          </div>
          
          <div className="flex items-center justify-end">
            <Button
              size="sm"
              onClick={(e) => {
                e.stopPropagation()
                openLink()
              }}
              className="bg-indigo-500 hover:bg-indigo-600 text-white"
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              Open Link
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}