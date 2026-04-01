'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FileText, Download, ExternalLink, AlertCircle, Loader2, File } from 'lucide-react'
import { apiClient } from '@/lib/api-client'

interface DocumentPreviewProps {
  materialId: string
  fileName?: string
  sizeBytes?: number
  contentType?: string
  type: 'pdf' | 'doc'
  className?: string
  compact?: boolean
  showActions?: boolean
}

export function DocumentPreview({ 
  materialId, 
  fileName, 
  sizeBytes, 
  contentType, 
  type,
  className = '',
  compact = false,
  showActions = true
}: DocumentPreviewProps) {
  const [documentUrl, setDocumentUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchDocumentUrl = async () => {
      try {
        setLoading(true)
        setError(null)
        const response = await apiClient.getMaterialSignedUrl(materialId)
        setDocumentUrl(response.signedUrl)
      } catch (err) {
        console.error('Failed to fetch document URL:', err)
        setError('Failed to load document')
      } finally {
        setLoading(false)
      }
    }

    fetchDocumentUrl()
  }, [materialId])

  const handleDownload = async () => {
    if (!documentUrl) return
    
    try {
      const response = await fetch(documentUrl)
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName || `document.${type}`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (err) {
      console.error('Download failed:', err)
    }
  }

  const openInNewTab = () => {
    if (documentUrl) {
      window.open(documentUrl, '_blank')
    }
  }

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return ''
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(1024))
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`
  }

  const getDocumentIcon = () => {
    if (type === 'pdf') return <FileText className="h-12 w-12 text-red-500" />
    return <File className="h-12 w-12 text-blue-500" />
  }

  const getDocumentColor = () => {
    if (type === 'pdf') return 'red'
    return 'blue'
  }

  const color = getDocumentColor()

  if (loading) {
    if (compact) {
      return (
        <div className={`${className} p-2`}>
          <div className={`bg-gradient-to-br ${type === 'pdf' ? 'from-red-50 to-red-100' : 'from-blue-50 to-blue-100'} rounded-lg p-2 flex items-center space-x-2`}>
            <Loader2 className={`h-4 w-4 ${type === 'pdf' ? 'text-red-500' : 'text-blue-500'} animate-spin flex-shrink-0`} />
            <p className={`text-xs ${type === 'pdf' ? 'text-red-600' : 'text-blue-600'} truncate`}>Loading...</p>
          </div>
        </div>
      )
    }
    return (
      <Card className={`${className} border-dashed border-2 ${type === 'pdf' ? 'border-red-200' : 'border-blue-200'}`}>
        <CardContent className="p-4">
          <div className={`flex items-center justify-center h-24 ${type === 'pdf' ? 'bg-red-50' : 'bg-blue-50'} rounded-lg`}>
            <div className="flex items-center space-x-2">
              <Loader2 className={`h-5 w-5 ${type === 'pdf' ? 'text-red-500' : 'text-blue-500'} animate-spin`} />
              <p className={`text-sm ${type === 'pdf' ? 'text-red-600' : 'text-blue-600'}`}>Loading document...</p>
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
          <div className="flex items-center justify-center h-24 bg-destructive/5 rounded-lg">
            <div className="flex items-center space-x-2">
              <AlertCircle className="h-5 w-5 text-destructive" />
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
        <div className={`bg-gradient-to-br ${type === 'pdf' ? 'from-red-50 to-red-100' : 'from-blue-50 to-blue-100'} rounded-lg p-3 flex items-center space-x-3 hover:${type === 'pdf' ? 'from-red-100 to-red-200' : 'from-blue-100 to-blue-200'} transition-colors cursor-pointer`} onClick={openInNewTab}>
          <div className="flex-shrink-0">
            {React.createElement(type === 'pdf' ? FileText : File, {
              className: `h-8 w-8 ${type === 'pdf' ? 'text-red-500' : 'text-blue-500'}`
            })}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">
              {fileName || `${type.toUpperCase()}`}
            </p>
            {sizeBytes && (
              <p className="text-xs text-gray-500">{formatFileSize(sizeBytes)}</p>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={className}>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Badge 
              variant="secondary" 
              className={`${type === 'pdf' ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'}`}
            >
              {type === 'pdf' ? '📄 PDF' : '📝 Document'}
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
                title="Download document"
              >
                <Download className="h-4 w-4" />
              </Button>
              {type === 'pdf' && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={openInNewTab}
                  className="h-8 w-8 p-0"
                  title="Open in new tab"
                >
                  <ExternalLink className="h-4 w-4" />
                </Button>
              )}
            </div>
          )}
        </div>
        
        <div className={`bg-gradient-to-br ${type === 'pdf' ? 'from-red-50 to-red-100' : 'from-blue-50 to-blue-100'} rounded-lg p-6 hover:${type === 'pdf' ? 'from-red-100 to-red-200' : 'from-blue-100 to-blue-200'} transition-colors`}>
          <div className="flex flex-col items-center space-y-4">
            {getDocumentIcon()}
            
            <div className="text-center space-y-2">
              <h4 className="font-medium text-gray-900">
                {fileName || `${type.toUpperCase()} Document`}
              </h4>
              
              <div className="flex items-center justify-center space-x-4 text-sm text-muted-foreground">
                {sizeBytes && (
                  <span>{formatFileSize(sizeBytes)}</span>
                )}
                {contentType && (
                  <span>{contentType}</span>
                )}
              </div>
              
              {showActions && (
                <div className="flex items-center justify-center space-x-2 pt-2">
                  <Button
                    size="sm"
                    onClick={handleDownload}
                    className={`${type === 'pdf' ? 'bg-red-500 hover:bg-red-600' : 'bg-blue-500 hover:bg-blue-600'} text-white`}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download
                  </Button>
                  
                  {type === 'pdf' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={openInNewTab}
                      className={`${type === 'pdf' ? 'border-red-300 text-red-700 hover:bg-red-50' : 'border-blue-300 text-blue-700 hover:bg-blue-50'}`}
                    >
                      <ExternalLink className="h-4 w-4 mr-2" />
                      View
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}