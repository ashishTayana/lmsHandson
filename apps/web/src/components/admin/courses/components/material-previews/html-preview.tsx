'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Code, Eye, EyeOff, Shield, AlertCircle, Loader2, Download } from 'lucide-react'
import { apiClient } from '@/lib/api-client'

interface HtmlPreviewProps {
  materialId: string
  fileName?: string
  sizeBytes?: number
  className?: string
  compact?: boolean
}

export function HtmlPreview({ materialId, fileName, sizeBytes, className = '', compact = false }: HtmlPreviewProps) {
  const [htmlContent, setHtmlContent] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCode, setShowCode] = useState(false)
  const [showPreview, setShowPreview] = useState(false)

  useEffect(() => {
    const fetchHtmlContent = async () => {
      try {
        setLoading(true)
        setError(null)
        const response = await apiClient.getMaterialSignedUrl(materialId)
        
        // Fetch the HTML content
        const contentResponse = await fetch(response.signedUrl)
        const content = await contentResponse.text()
        setHtmlContent(content)
      } catch (err) {
        console.error('Failed to fetch HTML content:', err)
        setError('Failed to load HTML content')
      } finally {
        setLoading(false)
      }
    }

    fetchHtmlContent()
  }, [materialId])

  // Security: Sanitize HTML content for safe preview
  const getSanitizedContentForPreview = (content: string) => {
    // Remove potentially dangerous elements and attributes
    const sanitized = content
      .replace(/<script[^>]*>.*?<\/script>/gi, '<!-- script removed for security -->')
      .replace(/<iframe[^>]*>.*?<\/iframe>/gi, '<!-- iframe removed for security -->')
      .replace(/<object[^>]*>.*?<\/object>/gi, '<!-- object removed for security -->')
      .replace(/<embed[^>]*>/gi, '<!-- embed removed for security -->')
      .replace(/<form[^>]*>.*?<\/form>/gi, '<!-- form removed for security -->')
      .replace(/on\w+\s*=/gi, '') // Remove event handlers like onclick, onload, etc.
      .replace(/javascript:/gi, 'blocked:') // Block javascript: URLs
      .replace(/data:text\/html/gi, 'blocked:text/html') // Block data URLs
      .replace(/vbscript:/gi, 'blocked:') // Block vbscript
    
    return sanitized
  }

  // Security: Download file safely instead of opening directly
  const downloadFile = async () => {
    if (!htmlContent) return
    
    try {
      const response = await apiClient.getMaterialSignedUrl(materialId)
      // Use the original signed URL to download the file
      const link = document.createElement('a')
      link.href = response.signedUrl
      link.download = fileName || 'content.html'
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch (err) {
      console.error('Failed to download file:', err)
    }
  }

  const getContentPreview = (content: string, maxLength = 200) => {
    // Strip HTML tags for preview
    const textContent = content.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
    if (textContent.length <= maxLength) return textContent
    return textContent.slice(0, maxLength) + '...'
  }

  const getCodePreview = (content: string, maxLines = 10) => {
    const lines = content.split('\n')
    if (lines.length <= maxLines) return content
    return lines.slice(0, maxLines).join('\n') + '\n...'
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
          <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-2 flex items-center space-x-2">
            <Loader2 className="h-4 w-4 text-orange-500 animate-spin flex-shrink-0" />
            <p className="text-xs text-orange-600 truncate">Loading...</p>
          </div>
        </div>
      )
    }
    return (
      <Card className={`${className} border-dashed border-2 border-orange-200`}>
        <CardContent className="p-4">
          <div className="flex items-center justify-center h-32 bg-orange-50 rounded-lg">
            <div className="flex items-center space-x-2">
              <Loader2 className="h-5 w-5 text-orange-500 animate-spin" />
              <p className="text-sm text-orange-600">Loading HTML content...</p>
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
        <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-3 flex items-center space-x-3">
          <div className="flex-shrink-0">
            <Code className="h-6 w-6 text-orange-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">
              {fileName || 'HTML File'}
            </p>
            {sizeBytes && (
              <p className="text-xs text-gray-500">{formatFileSize(sizeBytes)}</p>
            )}
          </div>
          <div className="flex items-center space-x-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={downloadFile}
              className="h-8 w-8 p-0 hover:bg-orange-200"
              title="Download file"
            >
              <Download className="h-4 w-4 text-orange-600" />
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <Card className={`${className} border-orange-200`}>
      <CardContent className="p-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Badge variant="secondary" className="bg-orange-100 text-orange-800">
                🌐 HTML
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
                onClick={() => setShowCode(!showCode)}
                className="h-8 w-8 p-0"
                title={showCode ? "Hide code" : "Show code"}
              >
                <Code className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowPreview(!showPreview)}
                className="h-8 w-8 p-0"
                title={showPreview ? "Hide preview" : "Show preview"}
              >
                <Eye className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={downloadFile}
                className="h-8 w-8 p-0"
                title="Download file"
              >
                <Download className="h-4 w-4" />
              </Button>
            </div>
          </div>
          
          <div className="space-y-3">
            {/* Default Text Preview */}
            {!showCode && !showPreview && htmlContent && (
              <div className="bg-gradient-to-r from-orange-50 to-yellow-50 rounded-lg p-4">
                <div className="flex items-start space-x-3">
                  <div className="flex-shrink-0">
                    <Code className="h-6 w-6 text-orange-500" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium text-gray-900 mb-2">
                      {fileName || 'HTML Content'}
                    </h4>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {getContentPreview(htmlContent)}
                    </p>
                    <div className="mt-3 flex space-x-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setShowPreview(true)}
                        className="text-orange-600 border-orange-200 hover:bg-orange-50"
                      >
                        <Shield className="h-4 w-4 mr-2" />
                        Sandboxed Preview
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setShowCode(true)}
                        className="text-orange-600 border-orange-200 hover:bg-orange-50"
                      >
                        <Code className="h-4 w-4 mr-2" />
                        View Source
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}
            
            {/* Sandboxed Preview */}
            {showPreview && !showCode && htmlContent && (
              <div className="border-2 border-orange-200 rounded-lg overflow-hidden">
                <div className="bg-orange-100 px-3 py-2 border-b border-orange-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <span className="text-sm font-medium text-orange-800">Sandboxed Preview</span>
                      <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200">
                        🔒 Secure
                      </Badge>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setShowPreview(false)}
                      className="h-6 w-6 p-0 text-orange-600 hover:text-orange-800"
                    >
                      <EyeOff className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
                <div className="bg-white p-4">
                  <div className="bg-blue-50 border border-blue-200 rounded p-3 mb-4 text-sm text-blue-800">
                    <div className="flex items-start space-x-2">
                      <Shield className="h-4 w-4 text-blue-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium">Security Features Active</p>
                        <p className="text-xs mt-1">Scripts, iframes, forms, and event handlers have been removed. This is a safe preview only.</p>
                      </div>
                    </div>
                  </div>
                  <iframe
                    srcDoc={getSanitizedContentForPreview(htmlContent)}
                    className="w-full h-96 border border-gray-200 rounded bg-white"
                    sandbox="allow-same-origin"
                    title="HTML Preview (Sandboxed)"
                  />
                </div>
              </div>
            )}
            
            {/* Code View */}
            {showCode && !showPreview && htmlContent && (
              <div className="border-2 border-orange-200 rounded-lg overflow-hidden">
                <div className="bg-orange-100 px-3 py-2 border-b border-orange-200">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-orange-800">HTML Source</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setShowCode(false)}
                      className="h-6 w-6 p-0 text-orange-600 hover:text-orange-800"
                    >
                      <EyeOff className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
                <div className="bg-gray-900 text-green-400 p-4 max-h-96 overflow-auto">
                  <pre className="text-xs font-mono whitespace-pre-wrap">
                    {getCodePreview(htmlContent)}
                  </pre>
                </div>
              </div>
            )}
          </div>
          
          {/* Action Buttons */}
          <div className="flex items-center justify-end space-x-2">
            {!showCode && !showPreview && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowCode(true)}
                  className="border-orange-300 text-orange-700 hover:bg-orange-50"
                >
                  <Code className="h-4 w-4 mr-2" />
                  View Code
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowPreview(true)}
                  className="border-orange-300 text-orange-700 hover:bg-orange-50"
                >
                  <Shield className="h-4 w-4 mr-2" />
                  Safe Preview
                </Button>
              </>
            )}
            
            <Button
              size="sm"
              onClick={downloadFile}
              className="bg-orange-500 hover:bg-orange-600 text-white"
            >
              <Download className="h-4 w-4 mr-2" />
              Download
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}