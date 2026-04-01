'use client'

import React, { useState, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import { toast } from 'sonner'
import { 
  Upload, 
  X,
  File,
  AlertTriangle,
  CheckCircle,
  RefreshCw
} from 'lucide-react'
import { 
  Material, 
  UpdateMaterialDto, 
  apiClient 
} from '@/lib/api-client'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useDropzone } from 'react-dropzone'

interface ReplaceMaterialDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  material: Material
  onMaterialUpdated: (material: Material) => void
}

// File type validation
const ALLOWED_CONTENT_TYPES = [
  'video/mp4', 'video/webm', 'video/ogg', // Videos
  'audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/ogg', // Audio
  'application/pdf', // PDFs
  'application/msword', // DOC
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // DOCX
  'image/jpeg', 'image/png', 'image/gif', 'image/webp', // Images
]

// File size limits per Sharad requirements
const MAX_VIDEO_SIZE = 40 * 1024 * 1024 // 40MB for videos
const MAX_DOC_SIZE = 20 * 1024 * 1024   // 20MB for documents
const MAX_IMAGE_SIZE = 10 * 1024 * 1024 // 10MB for images
const MAX_AUDIO_SIZE = 20 * 1024 * 1024 // 20MB for audio

export function ReplaceMaterialDialog({ 
  open, 
  onOpenChange, 
  material,
  onMaterialUpdated 
}: ReplaceMaterialDialogProps) {
  // Guard clause: Don't render if material is null
  if (!material) {
    return null
  }
  const [file, setFile] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadError, setUploadError] = useState<string | null>(null)

  // Validation function with type-specific size limits
  const validateFile = useCallback((file: File): string | null => {
    if (!ALLOWED_CONTENT_TYPES.includes(file.type)) {
      return `File type "${file.type}" is not allowed. Please upload a supported file format.`
    }
    
    // Type-specific size validation per Sharad requirements
    if (file.type.startsWith('video/')) {
      if (file.size > MAX_VIDEO_SIZE) {
        return `Video file size must be less than ${Math.round(MAX_VIDEO_SIZE / (1024 * 1024))}MB`
      }
    } else if (file.type.startsWith('audio/')) {
      if (file.size > MAX_AUDIO_SIZE) {
        return `Audio file size must be less than ${Math.round(MAX_AUDIO_SIZE / (1024 * 1024))}MB`
      }
    } else if (file.type === 'application/pdf' || 
               file.type === 'application/msword' || 
               file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      if (file.size > MAX_DOC_SIZE) {
        return `Document file size must be less than ${Math.round(MAX_DOC_SIZE / (1024 * 1024))}MB`
      }
    } else if (file.type.startsWith('image/')) {
      if (file.size > MAX_IMAGE_SIZE) {
        return `Image file size must be less than ${Math.round(MAX_IMAGE_SIZE / (1024 * 1024))}MB`
      }
    } else {
      // Default size for other file types
      if (file.size > MAX_DOC_SIZE) {
        return `File size must be less than ${Math.round(MAX_DOC_SIZE / (1024 * 1024))}MB`
      }
    }
    
    return null
  }, [])

  // File selection handler
  const handleFileSelect = useCallback((acceptedFiles: File[]) => {
    const selectedFile = acceptedFiles[0]
    if (!selectedFile) return

    const error = validateFile(selectedFile)
    if (error) {
      toast.error(error)
      return
    }

    setFile(selectedFile)
    setUploadError(null)
    toast.success(`File "${selectedFile.name}" selected for replacement`)
  }, [validateFile])

  // Dropzone configuration
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: handleFileSelect,
    maxFiles: 1,
    multiple: false,
    accept: {
      'video/*': ['.mp4', '.webm', '.ogg'],
      'audio/*': ['.mp3', '.mpeg', '.wav', '.ogg'],
      'application/pdf': ['.pdf'],
      'application/msword': ['.doc'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'image/*': ['.jpeg', '.jpg', '.png', '.gif', '.webp']
    }
  })

  // Remove selected file
  const removeFile = () => {
    setFile(null)
    setUploadError(null)
  }

  // Replace material handler
  const handleReplaceMaterial = async () => {
    if (!file) {
      toast.error('Please select a file to upload')
      return
    }

    const error = validateFile(file)
    if (error) {
      toast.error(error)
      return
    }

    setIsUploading(true)
    setUploadProgress(0)
    setUploadError(null)

    try {
      // Step 1: Get presigned URL for the material
      setUploadProgress(10)
      const uploadData = await apiClient.getMaterialUploadUrl(material.id, file.name, file.type)
      
      setUploadProgress(20)
      
      // Step 2: Upload file to S3
      const formData = new FormData()
      Object.entries(uploadData.fields).forEach(([key, value]) => {
        formData.append(key, value)
      })
      formData.append('file', file)
      
      setUploadProgress(30)
      
      const uploadResponse = await fetch(uploadData.url, {
        method: 'POST',
        body: formData
      })
      
      if (!uploadResponse.ok) {
        throw new Error(`Upload failed: ${uploadResponse.statusText}`)
      }
      
      setUploadProgress(70)
      
      // Step 3: Update material with new file metadata
      const updateData: UpdateMaterialDto = {
        fileName: file.name,
        contentType: file.type,
        sizeBytes: file.size,
        publicUrl: uploadData.publicUrl,
        isUploadComplete: true
      }
      
      const updatedMaterial = await apiClient.updateMaterial(material.id, updateData)
      
      setUploadProgress(90)
      
      // Step 4: Mark upload as complete (if needed)
      const finalMaterial = await apiClient.markMaterialUploadComplete(material.id)
      
      setUploadProgress(100)
      
      // Success
      onMaterialUpdated(finalMaterial)
      onOpenChange(false)
      toast.success(`Material file replaced successfully with "${file.name}"`)
      
      // Reset state
      setFile(null)
      setUploadProgress(0)
      
    } catch (error) {
      console.error('Failed to replace material:', error)
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred'
      setUploadError(errorMessage)
      toast.error(`Failed to replace material: ${errorMessage}`)
    } finally {
      setIsUploading(false)
    }
  }

  // Format file size
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  // Cancel and reset
  const handleCancel = () => {
    setFile(null)
    setUploadError(null)
    setUploadProgress(0)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RefreshCw className="h-5 w-5" />
            Replace Material File
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* Current Material Info */}
          <div className="bg-muted/50 p-4 rounded-lg">
            <h4 className="font-medium text-sm text-muted-foreground mb-2">Current Material</h4>
            <div className="space-y-1">
              <p className="font-medium">{material.title}</p>
              {material.fileName && (
                <p className="text-sm text-muted-foreground">
                  File: {material.fileName} 
                  {material.sizeBytes && ` (${formatFileSize(material.sizeBytes)})`}
                </p>
              )}
              {material.contentType && (
                <p className="text-sm text-muted-foreground">Type: {material.contentType}</p>
              )}
            </div>
          </div>

          {/* Upload Error */}
          {uploadError && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{uploadError}</AlertDescription>
            </Alert>
          )}

          {/* File Upload Section */}
          {!file && !isUploading && (
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                isDragActive 
                  ? 'border-primary bg-primary/5' 
                  : 'border-muted-foreground/25 hover:border-primary hover:bg-muted/50'
              }`}
            >
              <input {...getInputProps()} />
              <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              
              {isDragActive ? (
                <p className="text-lg font-medium">Drop the file here...</p>
              ) : (
                <div className="space-y-2">
                  <p className="text-lg font-medium">Choose a new file to replace the current one</p>
                  <p className="text-sm text-muted-foreground">
                    Drag and drop a file here, or click to browse
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Supported: Videos (40MB), Audio/Docs (20MB), Images (10MB)
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Selected File Display */}
          {file && !isUploading && (
            <div className="bg-muted/50 p-4 rounded-lg">
              <h4 className="font-medium text-sm text-muted-foreground mb-3">New File Selected</h4>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <File className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{file.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatFileSize(file.size)} • {file.type}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={removeFile}
                  className="h-8 w-8 p-0"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Upload Progress */}
          {isUploading && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span className="text-sm font-medium">Replacing material...</span>
              </div>
              <Progress value={uploadProgress} className="w-full" />
              <p className="text-xs text-muted-foreground text-center">
                {uploadProgress}% complete
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={handleCancel}
              disabled={isUploading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleReplaceMaterial}
              disabled={!file || isUploading}
              className="gap-2"
            >
              {isUploading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Replacing...
                </>
              ) : (
                <>
                  <CheckCircle className="h-4 w-4" />
                  Replace Material
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}