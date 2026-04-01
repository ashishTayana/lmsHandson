'use client'

import { useState, useEffect } from 'react'
import { FileText, Loader2, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface DocumentViewerProps {
  url: string
  fileName?: string
  contentType?: string
  onLoadSuccess?: () => void
  onLoadError?: (error: any) => void
}

export default function DocumentViewer({ 
  url, 
  fileName, 
  contentType,
  onLoadSuccess, 
  onLoadError 
}: DocumentViewerProps) {
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [previewMode, setPreviewMode] = useState<'embed' | 'google' | 'office' | 'download'>('embed')

  useEffect(() => {
    if (url) {
      determinePreviewMode()
    }
  }, [url, contentType])

  const determinePreviewMode = () => {
    setIsLoading(true)
    setError(null)

    // Use Google Docs viewer for all document types to avoid built-in download options
    if (contentType?.includes('vnd.openxmlformats-officedocument.wordprocessingml.document') || 
        fileName?.toLowerCase().endsWith('.docx') ||
        contentType?.includes('msword') || fileName?.toLowerCase().endsWith('.doc') ||
        contentType?.includes('application/pdf') || fileName?.toLowerCase().endsWith('.pdf')) {
      // Force all documents (PDF, DOC, DOCX) to use Google Docs viewer for content protection
      setPreviewMode('google')
    } else {
      // For other documents, try embed first
      setPreviewMode('embed')
    }

    setIsLoading(false)
    onLoadSuccess?.()
  }

  const getOfficeOnlineUrl = () => {
    // Office Online viewer for DOCX files
    return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`
  }

  const getGoogleDocsUrl = () => {
    // Google Docs viewer for DOC/DOCX files
    return `https://docs.google.com/gview?url=${encodeURIComponent(url)}&embedded=true`
  }

  const handlePreviewError = () => {
    console.warn(`[DocumentViewer] Preview failed for mode: ${previewMode}`)
    
    // Fallback chain: google -> error (no download option)
    if (previewMode === 'google') {
      setError('Document preview not available.')
      onLoadError?.(new Error('Preview failed'))
    } else if (previewMode === 'embed') {
      setPreviewMode('google')
    } else {
      setError('Unable to preview document')
      onLoadError?.(new Error('Preview failed'))
    }
  }

  const renderPreview = () => {
    if (isLoading) {
      return (
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
            <p className="text-muted-foreground">Loading document preview...</p>
          </div>
        </div>
      )
    }

    if (error || previewMode === 'download') {
      return (
        <div className="text-center py-8 space-y-6">
          <div className="w-20 h-20 rounded-full bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center mx-auto">
            <FileText className="h-10 w-10 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <h3 className="text-xl font-semibold mb-2">Document Preview</h3>
            <p className="text-muted-foreground mb-4">
              {fileName || 'Document file'}
            </p>
            {error && (
              <p className="text-sm text-muted-foreground mb-6 max-w-md mx-auto">
                {error}
              </p>
            )}
            <div className="flex justify-center space-x-4">
              <p className="text-sm text-muted-foreground">
                Document preview is not available for this file type.
              </p>
            </div>
          </div>
        </div>
      )
    }

    let iframeSrc = ''
    switch (previewMode) {
      case 'office':
        iframeSrc = getOfficeOnlineUrl()
        break
      case 'google':
        iframeSrc = getGoogleDocsUrl()
        break
      case 'embed':
        iframeSrc = url
        break
    }

    return (
      <div className="w-full bg-gray-50 dark:bg-gray-900 rounded-lg overflow-hidden">
        {/* Document Preview Controls */}
        <div className="flex items-center justify-between p-4 bg-white dark:bg-gray-800 border-b">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-blue-50 dark:bg-blue-900/20 rounded-lg flex items-center justify-center">
              <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="font-medium text-sm">{fileName || 'Document'}</p>
              <p className="text-xs text-muted-foreground">
                {previewMode === 'google' ? 'Google Docs Preview' : 'Document Preview'}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {/* Download functionality removed for content protection */}
          </div>
        </div>

        {/* Document Preview */}
        <div className="relative w-full h-96">
          <iframe
            src={iframeSrc}
            className="w-full h-full border-0"
            title={`Preview of ${fileName || 'document'}`}
            onError={handlePreviewError}
            onLoad={() => {
              console.log(`[DocumentViewer] Preview loaded successfully: ${previewMode}`)
            }}
            sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
          />
        </div>
      </div>
    )
  }

  return (
    <div className="w-full">
      {renderPreview()}
    </div>
  )
}