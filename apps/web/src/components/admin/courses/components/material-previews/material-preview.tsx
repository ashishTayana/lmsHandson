'use client'

import React from 'react'
import { Material, ItemType } from '@/lib/api-client'
import { VideoPreview } from './video-preview'
import { AudioPreview } from './audio-preview'
import { ImagePreview } from './image-preview'
import { DocumentPreview } from './document-preview'
import { YoutubePreview } from './youtube-preview'
import { LinkPreview } from './link-preview'
import { HtmlPreview } from './html-preview'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { AlertCircle, FileText, Clock, User, Target } from 'lucide-react'
import { format } from 'date-fns'

interface MaterialPreviewProps {
  material: Material
  className?: string
  showMetadata?: boolean
  showInteractiveControls?: boolean
  compact?: boolean
}

export function MaterialPreview({ 
  material, 
  className = '', 
  showMetadata = true,
  showInteractiveControls = true,
  compact = false
}: MaterialPreviewProps) {
  const { 
    type, 
    id, 
    fileName, 
    sizeBytes, 
    contentType, 
    youtubeEmbedUrl, 
    meta,
    title,
    descriptionRich,
    itemType,
    sourceKind,
    trainerOrAssessorRequired,
    completionPercent,
    deadlineAt,
    liveAt,
    createdAt,
    linkUrl,
    embedHtml,
    publicUrl
  } = material
  
  // Smart type inference for better previews
  const inferredType = (() => {
    // Use explicit type if available and valid
    if (type && ['video', 'audio', 'pdf', 'doc', 'image', 'youtube', 'link', 'html'].includes(type)) {
      return type
    }
    
    // Infer type from sourceKind and content
    if (sourceKind === 'link' && linkUrl) {
      return 'link'
    }
    if (sourceKind === 'embed') {
      if (embedHtml) return 'html'
      if (youtubeEmbedUrl) return 'youtube'
    }
    if (sourceKind === 'file' && fileName) {
      const ext = fileName.toLowerCase().split('.').pop()
      const contentTypeLower = (contentType || '').toLowerCase()
      
      // Video types
      if (ext && ['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm', 'mkv'].includes(ext) || 
          contentTypeLower.includes('video')) {
        return 'video'
      }
      
      // Audio types
      if (ext && ['mp3', 'wav', 'ogg', 'flac', 'aac', 'wma', 'm4a'].includes(ext) || 
          contentTypeLower.includes('audio')) {
        return 'audio'
      }
      
      // Image types
      if (ext && ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp'].includes(ext) || 
          contentTypeLower.includes('image')) {
        return 'image'
      }
      
      // Document types
      if (ext && ['doc', 'docx', 'rtf', 'txt'].includes(ext) || 
          contentTypeLower.includes('word') || contentTypeLower.includes('text')) {
        return 'doc'
      }
      
      // HTML files
      if (ext && ['html', 'htm'].includes(ext) || 
          contentTypeLower.includes('html')) {
        return 'html'
      }
      
      // PDF (explicit check)
      if (ext === 'pdf' || contentTypeLower.includes('pdf')) {
        return 'pdf'
      }
    }
    
    // Special case for YouTube embeds
    if (itemType === 'youtube_embed' || youtubeEmbedUrl) return 'youtube'
    
    // Default to document preview for unknown types
    return 'doc'
  })()
  
  const getItemTypeInfo = (type: ItemType) => {
    switch (type) {
      case ItemType.STUDY_MATERIAL:
        return { label: 'Study Material', color: 'bg-blue-100 text-blue-800', icon: FileText }
      case ItemType.ASSESSMENT:
        return { label: 'Assessment', color: 'bg-red-100 text-red-800', icon: Target }
      case ItemType.LIVE_CLASS:
        return { label: 'Live Class', color: 'bg-green-100 text-green-800', icon: Clock }
      case ItemType.YOUTUBE_EMBED:
        return { label: 'YouTube Video', color: 'bg-red-100 text-red-800', icon: FileText }
      default:
        return { label: 'Material', color: 'bg-gray-100 text-gray-800', icon: FileText }
    }
  }
  
  const itemTypeInfo = getItemTypeInfo(itemType || ItemType.STUDY_MATERIAL)
  const IconComponent = itemTypeInfo.icon
  
  const renderMaterialMetadata = () => {
    if (!showMetadata || compact) return null
    
    return (
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <IconComponent className="h-4 w-4" />
              <h3 className="font-medium text-sm">{title}</h3>
            </div>
            
            <div className="flex items-center space-x-2">
              <Badge variant="secondary" className={itemTypeInfo.color}>
                {itemTypeInfo.label}
              </Badge>
              
              {completionPercent && completionPercent > 0 && (
                <Badge variant="outline" className="text-xs">
                  {completionPercent}% completion
                </Badge>
              )}
              
              {trainerOrAssessorRequired && (
                <Badge variant="outline" className="text-xs bg-yellow-50 text-yellow-800">
                  <User className="h-3 w-3 mr-1" />
                  Trainer Required
                </Badge>
              )}
            </div>
            
            {descriptionRich && (
              <div 
                className="text-xs text-muted-foreground prose prose-sm max-w-none"
                dangerouslySetInnerHTML={{ __html: descriptionRich }}
              />
            )}
            
            <div className="flex items-center space-x-4 text-xs text-muted-foreground">
              {deadlineAt && (
                <span className="flex items-center space-x-1">
                  <Clock className="h-3 w-3" />
                  <span>Due: {format(new Date(deadlineAt), 'MMM dd, yyyy')}</span>
                </span>
              )}
              
              {liveAt && (
                <span className="flex items-center space-x-1">
                  <Clock className="h-3 w-3 text-green-600" />
                  <span>Live: {format(new Date(liveAt), 'MMM dd, yyyy HH:mm')}</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </CardHeader>
    )
  }

  // Handle YouTube materials with enhanced metadata
  if (inferredType === 'youtube') {
    if (!youtubeEmbedUrl) {
      return (
        <Card className={`${className} border-destructive border-2 border-dashed`}>
          {renderMaterialMetadata()}
          <CardContent className={compact ? "p-2" : "p-4"}>
            <div className="flex items-center justify-center h-24 bg-destructive/5 rounded-lg">
              <div className="flex items-center space-x-2">
                <AlertCircle className="h-5 w-5 text-destructive" />
                <p className="text-sm text-destructive">YouTube embed code is missing</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )
    }
    return (
      <Card className={className}>
        {renderMaterialMetadata()}
        <CardContent className={compact ? "p-2" : "p-4"}>
          <YoutubePreview
            youtubeEmbedUrl={youtubeEmbedUrl}
            materialId={id}
            fileName={fileName}
            className="border-0"
            compact={compact}
          />
        </CardContent>
      </Card>
    )
  }

  // Handle link materials with enhanced metadata
  if (inferredType === 'link') {
    const linkUrl = material.linkUrl || meta?.url || meta?.href
    if (!linkUrl) {
      return (
        <Card className={`${className} border-destructive border-2 border-dashed`}>
          {renderMaterialMetadata()}
          <CardContent className={compact ? "p-2" : "p-4"}>
            <div className="flex items-center justify-center h-24 bg-destructive/5 rounded-lg">
              <div className="flex items-center space-x-2">
                <AlertCircle className="h-5 w-5 text-destructive" />
                <p className="text-sm text-destructive">Link URL is missing</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )
    }
    return (
      <Card className={className}>
        {renderMaterialMetadata()}
        <CardContent className={compact ? "p-2" : "p-4"}>
          <LinkPreview
            url={linkUrl}
            materialId={id}
            fileName={fileName}
            className="border-0"
            compact={compact}
          />
        </CardContent>
      </Card>
    )
  }

  // Handle file-based materials with enhanced metadata wrapper
  const renderFileBasedPreview = (previewComponent: React.ReactNode) => {
    if (compact) {
      return (
        <Card className={className}>
          <CardContent className="p-2">
            {previewComponent}
          </CardContent>
        </Card>
      )
    }
    
    return (
      <Card className={className}>
        {renderMaterialMetadata()}
        <CardContent className="p-4">
          {previewComponent}
        </CardContent>
      </Card>
    )
  }
  
  switch (inferredType) {
    case 'video':
      return renderFileBasedPreview(
        <VideoPreview
          materialId={id}
          fileName={fileName}
          sizeBytes={sizeBytes}
          className="border-0"
          compact={compact}
          showActions={showInteractiveControls}
        />
      )

    case 'audio':
      return renderFileBasedPreview(
        <AudioPreview
          materialId={id}
          fileName={fileName}
          sizeBytes={sizeBytes}
          className="border-0"
          compact={compact}
        />
      )

    case 'image':
      return renderFileBasedPreview(
        <ImagePreview
          materialId={id}
          fileName={fileName}
          sizeBytes={sizeBytes}
          className="border-0"
          compact={compact}
          showActions={showInteractiveControls}
        />
      )

    case 'pdf':
      return renderFileBasedPreview(
        <DocumentPreview
          materialId={id}
          fileName={fileName}
          sizeBytes={sizeBytes}
          contentType={contentType}
          type="pdf"
          className="border-0"
          compact={compact}
          showActions={showInteractiveControls}
        />
      )

    case 'doc':
      return renderFileBasedPreview(
        <DocumentPreview
          materialId={id}
          fileName={fileName}
          sizeBytes={sizeBytes}
          contentType={contentType}
          type="doc"
          className="border-0"
          compact={compact}
          showActions={showInteractiveControls}
        />
      )

    case 'html':
      return renderFileBasedPreview(
        <HtmlPreview
          materialId={id}
          fileName={fileName}
          sizeBytes={sizeBytes}
          className="border-0"
          compact={compact}
        />
      )

    default:
      return (
        <Card className={`${className} border-gray-200`}>
          {renderMaterialMetadata()}
          <CardContent className={compact ? "p-2" : "p-4"}>
            <div className="flex items-center justify-center h-24 bg-gray-50 rounded-lg">
              <div className="flex flex-col items-center space-y-2">
                <AlertCircle className="h-6 w-6 text-gray-400" />
                <div className="text-center">
                  <p className="text-sm text-gray-600">Unsupported Material Type</p>
                  <Badge variant="secondary" className="mt-1">
                    {type}
                  </Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )
  }
}