'use client'

import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface SimplePDFViewerProps {
  url: string
  fileName?: string
  onLoadSuccess?: () => void
  onLoadError?: (error: any) => void
}

export default function SimplePDFViewer({ 
  url, 
  fileName, 
  onLoadSuccess, 
  onLoadError 
}: SimplePDFViewerProps) {
  const [hasError, setHasError] = useState(false)

  const handleLoad = () => {
    setHasError(false)
    onLoadSuccess?.()
  }

  const handleError = () => {
    console.error('[SimplePDFViewer] Failed to load PDF:', url)
    setHasError(true)
    onLoadError?.(new Error('Failed to load PDF'))
  }

  if (hasError) {
    return (
      <div className="flex items-center justify-center h-96 bg-gray-50 dark:bg-gray-900 rounded-lg">
        <div className="text-center">
          <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-destructive" />
          <p className="text-destructive mb-4">Failed to load PDF document</p>
          <p className="text-sm text-muted-foreground">
            PDF preview is not available.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full bg-gray-50 dark:bg-gray-900 rounded-lg overflow-hidden">
      {/* PDF Controls */}
      <div className="flex items-center justify-between p-4 bg-white dark:bg-gray-800 border-b">
        <div className="flex items-center space-x-2">
          <span className="text-sm font-medium">
            {fileName || 'PDF Document'}
          </span>
        </div>

        <div className="flex items-center space-x-2">
          {/* Download functionality removed for content protection */}
        </div>
      </div>

      {/* PDF Display */}
      <div className="relative h-[600px] w-full">
        <iframe
          src={url}
          className="w-full h-full border-0"
          title="PDF Viewer"
          onLoad={handleLoad}
          onError={handleError}
        />
      </div>
    </div>
  )
}