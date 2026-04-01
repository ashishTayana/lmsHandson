'use client'

import React, { useState, useCallback, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Progress } from '@/components/ui/progress'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { 
  Upload, 
  FileText, 
  Video, 
  Music, 
  Image, 
  Youtube, 
  Link, 
  Globe, 
  Info, 
  AlertTriangle,
  X,
  Eye,
  CheckCircle,
  File,
  FileImage,
  FileVideo,
  FileAudio,
  Calendar
} from 'lucide-react'
import { Material, MaterialType, CreateMaterialDto, apiClient, ItemType, SourceKind } from '@/lib/api-client'
import { sanitizeYouTubeIframe, quickValidateYouTubeIframe, IFRAME_EXAMPLE, IFRAME_INSTRUCTIONS } from '@/lib/youtube-iframe-utils'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useDropzone } from 'react-dropzone'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { DateTimePicker } from '@/components/ui/datetime-picker'
import { Switch } from '@/components/ui/switch'

interface AddMaterialDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  sectionId: string
  onMaterialCreated: (material: Material) => void
}

// Enhanced material types with Sharad specifications (20MB docs, 40MB videos)
const materialTypes = [
  { 
    value: 'video', 
    label: 'Video', 
    icon: Video,
    accept: 'video/*',
    maxSize: 40 * 1024 * 1024, // 40MB as per Sharad requirements
    extensions: ['.mp4', '.webm', '.avi', '.mov', '.wmv', '.flv'],
    description: 'Upload video files (max 40MB)'
  },
  { 
    value: 'audio', 
    label: 'Audio', 
    icon: Music,
    accept: 'audio/*',
    maxSize: 20 * 1024 * 1024, // 20MB for audio files
    extensions: ['.mp3', '.wav', '.aac', '.ogg', '.m4a'],
    description: 'Upload audio files (max 20MB)'
  },
  { 
    value: 'pdf', 
    label: 'PDF Document', 
    icon: FileText,
    accept: '.pdf',
    maxSize: 20 * 1024 * 1024, // 20MB as per Sharad requirements
    extensions: ['.pdf'],
    description: 'Upload PDF documents (max 20MB)'
  },
  { 
    value: 'doc', 
    label: 'Word Document', 
    icon: FileText,
    accept: '.doc,.docx,.ppt,.pptx',
    maxSize: 20 * 1024 * 1024, // 20MB as per Sharad requirements
    extensions: ['.doc', '.docx', '.ppt', '.pptx'],
    description: 'Upload Word/PowerPoint documents (max 20MB)'
  },
  { 
    value: 'image', 
    label: 'Image', 
    icon: Image,
    accept: 'image/*',
    maxSize: 10 * 1024 * 1024, // 10MB for images (reasonable)
    extensions: ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg'],
    description: 'Upload image files (max 10MB)'
  },
  { 
    value: 'youtube', 
    label: 'YouTube Video', 
    icon: Youtube,
    accept: null,
    maxSize: null,
    extensions: [],
    description: 'Embed YouTube video using iframe code'
  },
  { 
    value: 'link', 
    label: 'External Link', 
    icon: Link,
    accept: null,
    maxSize: null,
    extensions: [],
    description: 'Link to external resources'
  },
  { 
    value: 'html', 
    label: 'HTML Content', 
    icon: Globe,
    accept: '.html,.htm',
    maxSize: 5 * 1024 * 1024, // 5MB
    extensions: ['.html', '.htm'],
    description: 'Upload HTML files'
  }
]

// Item types for grid-based curriculum builder
const itemTypes = [
  { value: ItemType.STUDY_MATERIAL, label: 'Study Material', description: 'Learning content and resources' },
  { value: ItemType.ASSESSMENT, label: 'Assessment', description: 'Quizzes, tests, and assignments' },
  { value: ItemType.LIVE_CLASS, label: 'Live Class', description: 'Scheduled live sessions' },
  { value: ItemType.YOUTUBE_EMBED, label: 'YouTube Embed', description: 'Embedded YouTube videos' }
]

export function AddMaterialDialog({ 
  open, 
  onOpenChange, 
  sectionId, 
  onMaterialCreated 
}: AddMaterialDialogProps) {
  const [title, setTitle] = useState('')
  const [descriptionRich, setDescriptionRich] = useState('')
  const [materialType, setMaterialType] = useState<string>('')
  const [itemType, setItemType] = useState<ItemType>(ItemType.STUDY_MATERIAL)
  const [file, setFile] = useState<File | null>(null)
  const [filePreview, setFilePreview] = useState<string | null>(null)
  const [youtubeIframe, setYoutubeIframe] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [iframeValidation, setIframeValidation] = useState<{ isValid: boolean; error?: string } | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [dragActive, setDragActive] = useState(false)
  const [trainerRequired, setTrainerRequired] = useState(false)
  const [completionPercent, setCompletionPercent] = useState(10)
  const [duration, setDuration] = useState(30)
  const [deadline, setDeadline] = useState<Date | undefined>(undefined)
  const [liveClassUrl, setLiveClassUrl] = useState('')
  const [liveClassDateTime, setLiveClassDateTime] = useState<Date | undefined>(undefined)
  
  // Rich text editor for descriptions
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        bulletList: {
          keepMarks: true,
          keepAttributes: false,
        },
        orderedList: {
          keepMarks: true,
          keepAttributes: false,
        },
      }),
      Placeholder.configure({
        placeholder: 'Write a rich description for this material...'
      })
    ],
    content: descriptionRich,
    immediatelyRender: false,
    onUpdate: ({ editor }) => {
      setDescriptionRich(editor.getHTML())
    },
    editorProps: {
      attributes: {
        class: 'prose prose-sm max-w-none p-3 min-h-[120px] border rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent bg-background'
      }
    }
  }, []) // Initialize once and reuse

  // Enhanced file handling with validation and preview
  const getCurrentMaterialTypeConfig = () => {
    return materialTypes.find(type => type.value === materialType)
  }

  const validateFile = (file: File) => {
    const typeConfig = getCurrentMaterialTypeConfig()
    if (!typeConfig) return { valid: false, error: 'Please select a material type first' }
    
    // Check file size
    if (typeConfig.maxSize && file.size > typeConfig.maxSize) {
      return { 
        valid: false, 
        error: `File size exceeds ${formatFileSize(typeConfig.maxSize)} limit` 
      }
    }
    
    // Check file extension
    if (typeConfig.extensions.length > 0) {
      const fileExtension = '.' + (file.name.split('.').pop()?.toLowerCase() || '')
      if (fileExtension !== '.' && !typeConfig.extensions.some(ext => ext === fileExtension)) {
        return { 
          valid: false, 
          error: `Invalid file type. Allowed: ${typeConfig.extensions.join(', ')}` 
        }
      }
    }
    
    return { valid: true }
  }

  const generateFilePreview = useCallback((file: File) => {
    if (file.type.startsWith('image/')) {
      const reader = new FileReader()
      reader.onload = (e) => {
        setFilePreview(e.target?.result as string)
      }
      reader.readAsDataURL(file)
    } else {
      setFilePreview(null)
    }
  }, [])

  const handleFileSelect = useCallback((selectedFiles: File[]) => {
    const file = selectedFiles[0]
    if (!file) return

    const validation = validateFile(file)
    if (!validation.valid) {
      toast.error(validation.error)
      return
    }

    setFile(file)
    generateFilePreview(file)
    toast.success(`File "${file.name}" selected successfully`)
  }, [materialType])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      handleFileSelect([selectedFile])
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!title.trim()) {
      toast.error('Please enter a material title')
      return
    }
    
    if (!materialType) {
      toast.error('Please select a material type')
      return
    }

    // Validate completion percentage
    if (completionPercent < 1 || completionPercent > 100) {
      toast.error('Completion percentage must be between 1 and 100')
      return
    }

    // YouTube validation
    if (materialType === 'youtube') {
      if (!youtubeIframe.trim()) {
        toast.error('Please enter a YouTube iframe embed code')
        return
      }
      
      const sanitizedResult = sanitizeYouTubeIframe(youtubeIframe)
      if (!sanitizedResult.isValid) {
        toast.error(sanitizedResult.error || 'Invalid YouTube iframe code')
        return
      }
    }

    // Link validation
    if (materialType === 'link') {
      if (!linkUrl.trim()) {
        toast.error('Please enter a link URL')
        return
      }
      
      try {
        new URL(linkUrl)
      } catch {
        toast.error('Please enter a valid URL')
        return
      }
    }

    // Live Class validation
    if (itemType === ItemType.LIVE_CLASS) {
      if (!liveClassUrl.trim()) {
        toast.error('Please enter a live class URL')
        return
      }
      
      try {
        new URL(liveClassUrl)
      } catch {
        toast.error('Please enter a valid live class URL')
        return
      }

      if (!liveClassDateTime) {
        toast.error('Please select a live class date and time')
        return
      }

      if (liveClassDateTime <= new Date()) {
        toast.error('Live class date and time must be in the future')
        return
      }
    }

    // Deadline validation for study material and assessment
    if ((itemType === ItemType.STUDY_MATERIAL || itemType === ItemType.ASSESSMENT) && !deadline) {
      toast.error('Please set a deadline for this material')
      return
    }

    if (deadline && deadline <= new Date()) {
      toast.error('Deadline must be in the future')
      return
    }

    // File validation for file-based materials (not live class)
    if (materialType !== 'youtube' && materialType !== 'link' && itemType !== ItemType.LIVE_CLASS && !file) {
      toast.error('Please select a file to upload')
      return
    }

    setIsUploading(true)
    setUploadProgress(10)
    
    try {
      // Get rich text content from editor
      const richDescription = editor?.getHTML() || descriptionRich
      let storageKey: string | undefined = undefined
      let publicUrl: string | undefined = undefined
      
      // 1. If there's a file to upload, upload it FIRST using generic upload
      if (file && materialType !== 'youtube' && materialType !== 'link' && itemType !== ItemType.LIVE_CLASS) {
        setUploadProgress(20)
        
        // Get generic presigned upload URL for temporary storage
        const uploadData = await apiClient.getGenericUploadUrl(
          file.name, 
          file.type, 
          'materials' // Use materials folder for organization
        )
        
        setUploadProgress(35)
        
        // Upload file to S3
        const formData = new FormData()
        Object.entries(uploadData.fields).forEach(([key, value]) => {
          formData.append(key, value)
        })
        formData.append('file', file)
        
        const uploadResponse = await fetch(uploadData.url, {
          method: 'POST',
          body: formData
        })
        
        if (!uploadResponse.ok) {
          throw new Error(`Upload failed: ${uploadResponse.statusText}`)
        }
        
        setUploadProgress(60)
        
        // Store the upload information for material creation
        storageKey = uploadData.key
        publicUrl = uploadData.publicUrl
      }
      
      // 2. Create material record with upload information (if any)
      const materialData: CreateMaterialDto = {
        title: title.trim(),
        descriptionRich: richDescription.trim() || undefined,
        type: materialType as MaterialType,
        fileName: file?.name,
        contentType: file?.type,
        sizeBytes: file?.size,
        storageKey: storageKey, // Include storageKey from successful upload
        publicUrl: publicUrl, // Include publicUrl from successful upload
        youtubeEmbedUrl: materialType === 'youtube' ? youtubeIframe : undefined,
        isUploadComplete: true, // Always true since we upload first or don't need upload
        // Enhanced grid-based fields
        itemType,
        sourceKind: materialType === 'youtube' ? SourceKind.EMBED : 
                   materialType === 'link' ? SourceKind.LINK : SourceKind.FILE,
        linkUrl: materialType === 'link' ? linkUrl : (itemType === ItemType.LIVE_CLASS ? liveClassUrl : undefined),
        embedHtml: materialType === 'youtube' ? youtubeIframe : undefined,
        trainerOrAssessorRequired: trainerRequired,
        completionPercent,
        duration,
        deadlineAt: deadline,
        liveAt: itemType === ItemType.LIVE_CLASS ? liveClassDateTime : undefined
      }
      
      setUploadProgress(80)
      
      // Create the material with all information
      const newMaterial = await apiClient.createMaterial(sectionId, materialData)
      
      setUploadProgress(100)
      
      // Call parent handler with the new material
      onMaterialCreated(newMaterial)
      resetForm()
      onOpenChange(false)
      
    } catch (error) {
      console.error('Failed to create material:', error)
      toast.error('Failed to create material')
    } finally {
      setTimeout(() => {
        setIsUploading(false)
        setUploadProgress(0)
      }, 1000)
    }
  }

  const resetForm = () => {
    setTitle('')
    setDescriptionRich('')
    setMaterialType('')
    setItemType(ItemType.STUDY_MATERIAL)
    setFile(null)
    setFilePreview(null)
    setYoutubeIframe('')
    setLinkUrl('')
    setIframeValidation(null)
    setUploadProgress(0)
    setDragActive(false)
    setTrainerRequired(false)
    setCompletionPercent(10)
    setDeadline(undefined)
    setLiveClassUrl('')
    setLiveClassDateTime(undefined)
    // Clear editor content
    editor?.commands.setContent('')
  }
  
  // Setup drag and drop
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: handleFileSelect,
    accept: getCurrentMaterialTypeConfig()?.accept ? { [getCurrentMaterialTypeConfig()!.accept!]: [] } : undefined,
    maxFiles: 1,
    disabled: !materialType || materialType === 'youtube' || materialType === 'link',
    onDragEnter: () => setDragActive(true),
    onDragLeave: () => setDragActive(false)
  })
  
  // Update editor content when descriptionRich changes externally
  useEffect(() => {
    if (editor && !editor.isFocused) {
      editor.commands.setContent(descriptionRich)
    }
  }, [editor, descriptionRich])
  
  // Clean up editor on unmount
  useEffect(() => {
    return () => {
      editor?.destroy()
    }
  }, [])

  const handleCancel = () => {
    resetForm()
    onOpenChange(false)
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B'
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(1024))
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`
  }
  
  const getFileIcon = (file: File) => {
    if (file.type.startsWith('image/')) return FileImage
    if (file.type.startsWith('video/')) return FileVideo  
    if (file.type.startsWith('audio/')) return FileAudio
    return File
  }
  
  const removeFile = () => {
    setFile(null)
    setFilePreview(null)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add New Material</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="title">Material Title *</Label>
            <Input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter material title..."
              required
              maxLength={200}
            />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="type">Material Type *</Label>
              <Select value={materialType} onValueChange={setMaterialType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select material type..." />
                </SelectTrigger>
                <SelectContent>
                  {materialTypes.map((type) => {
                    const IconComponent = type.icon
                    return (
                      <SelectItem key={type.value} value={type.value}>
                        <div className="flex items-center space-x-2">
                          <IconComponent className="h-4 w-4" />
                          <span>{type.label}</span>
                        </div>
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="itemType">Item Type *</Label>
              <Select value={itemType} onValueChange={(value) => setItemType(value as ItemType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {itemTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      <div className="flex flex-col items-start">
                        <span className="text-sm font-medium">{type.label}</span>
                        <span className="text-xs text-muted-foreground">{type.description}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <div className="space-y-2">
            <Label>Rich Description</Label>
            <div className="border rounded-md focus-within:ring-2 focus-within:ring-primary focus-within:border-transparent">
              <EditorContent editor={editor} className="min-h-[120px]" />
            </div>
            <p className="text-xs text-muted-foreground">
              Use formatting options to create rich descriptions with bold, italic, and lists
            </p>
          </div>


          {/* YouTube Embed Interface */}
          {materialType === 'youtube' && (
            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <Youtube className="h-5 w-5 text-red-500" />
                <Label htmlFor="youtube-iframe">YouTube Embed Code *</Label>
              </div>
              <div className="space-y-3">
                <Textarea
                  id="youtube-iframe"
                  value={youtubeIframe}
                  onChange={(e) => {
                    const value = e.target.value
                    setYoutubeIframe(value)
                    // Real-time validation
                    if (value.trim()) {
                      setIframeValidation(quickValidateYouTubeIframe(value))
                    } else {
                      setIframeValidation(null)
                    }
                  }}
                  placeholder={IFRAME_EXAMPLE}
                  rows={8}
                  className="font-mono text-xs resize-none"
                  required
                />
                
                {/* Validation feedback */}
                {iframeValidation && !iframeValidation.isValid && (
                  <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                      {iframeValidation.error}
                    </AlertDescription>
                  </Alert>
                )}
                
                {iframeValidation && iframeValidation.isValid && (
                  <Alert>
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <AlertDescription className="text-green-700">
                      ✓ Valid YouTube iframe embed code detected
                    </AlertDescription>
                  </Alert>
                )}
                
                {/* Enhanced Instructions */}
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertDescription className="text-xs">
                    <div className="space-y-2">
                      <div className="font-medium">How to get your YouTube embed code:</div>
                      <div>{IFRAME_INSTRUCTIONS}</div>
                      <div className="text-red-600 font-medium">⚠️ Important: Paste the complete iframe code, not just the video URL</div>
                    </div>
                  </AlertDescription>
                </Alert>
              </div>
            </div>
          )}
          
          {/* External Link Interface */}
          {materialType === 'link' && itemType !== ItemType.LIVE_CLASS && (
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <Link className="h-5 w-5 text-blue-500" />
                <Label htmlFor="linkUrl">External Link URL *</Label>
              </div>
              <Input
                id="linkUrl"
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://example.com/resource"
                required
              />
              <p className="text-xs text-muted-foreground">
                Enter a complete URL including http:// or https://
              </p>
            </div>
          )}

          {/* Live Class Interface */}
          {itemType === ItemType.LIVE_CLASS && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Calendar className="h-5 w-5 text-purple-500" />
                  <Label htmlFor="liveClassUrl">Live Class URL *</Label>
                </div>
                <Input
                  id="liveClassUrl"
                  type="url"
                  value={liveClassUrl}
                  onChange={(e) => setLiveClassUrl(e.target.value)}
                  placeholder="https://zoom.us/j/123456789 or Teams meeting URL"
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Enter the meeting URL (Zoom, Teams, Google Meet, etc.)
                </p>
              </div>

              <DateTimePicker
                value={liveClassDateTime}
                onChange={setLiveClassDateTime}
                label="Live Class Date & Time"
                description="Schedule when this live class will take place"
                required
                minDate={new Date()}
              />
            </div>
          )}

          {/* Enhanced File Upload Interface - Only for non-live class items */}
          {materialType && materialType !== 'youtube' && materialType !== 'link' && itemType !== ItemType.LIVE_CLASS && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Upload className="h-5 w-5 text-blue-500" />
                  <Label>File Upload *</Label>
                </div>
                {getCurrentMaterialTypeConfig() && (
                  <Badge variant="outline" className="text-xs">
                    Max: {formatFileSize(getCurrentMaterialTypeConfig()!.maxSize || 0)}
                  </Badge>
                )}
              </div>
              
              <div
                {...getRootProps()}
                className={`
                  relative border-2 border-dashed rounded-lg cursor-pointer transition-all duration-200
                  ${isDragActive || dragActive 
                    ? 'border-primary bg-primary/5 border-primary' 
                    : 'border-gray-300 bg-gray-50 hover:bg-gray-100'
                  }
                  ${file ? 'h-auto' : 'h-40'}
                `}
              >
                <input {...getInputProps()} />
                
                {!file ? (
                  <div className="flex flex-col items-center justify-center h-full p-6">
                    <Upload className={`w-12 h-12 mb-4 transition-colors ${
                      isDragActive || dragActive ? 'text-primary' : 'text-gray-400'
                    }`} />
                    <div className="text-center space-y-2">
                      <p className="text-sm font-medium text-gray-700">
                        {isDragActive ? 'Drop file here' : 'Click to upload or drag and drop'}
                      </p>
                      <p className="text-xs text-gray-500">
                        {getCurrentMaterialTypeConfig()?.description}
                      </p>
                      {getCurrentMaterialTypeConfig()?.extensions.length && (
                        <p className="text-xs text-gray-400">
                          Supported: {getCurrentMaterialTypeConfig()!.extensions.join(', ')}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-4">
                    <div className="flex items-start space-x-3">
                      {/* File Preview */}
                      <div className="flex-shrink-0">
                        {filePreview ? (
                          <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-100">
                            <img 
                              src={filePreview} 
                              alt={file.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ) : (
                          <div className="w-16 h-16 rounded-lg bg-gray-100 flex items-center justify-center">
                            {React.createElement(getFileIcon(file), { 
                              className: "w-8 h-8 text-gray-500" 
                            })}
                          </div>
                        )}
                      </div>
                      
                      {/* File Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-900 truncate">
                              {file.name}
                            </p>
                            <p className="text-xs text-gray-500">
                              {formatFileSize(file.size)} • {file.type || 'Unknown type'}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={removeFile}
                            className="ml-2 h-8 w-8 p-0"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                        
                        {/* File Preview Controls */}
                        {filePreview && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="mt-2 h-6 text-xs"
                            onClick={() => window.open(filePreview, '_blank')}
                          >
                            <Eye className="h-3 w-3 mr-1" />
                            Preview
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Deadline Field for Study Material and Assessment */}
          {(itemType === ItemType.STUDY_MATERIAL || itemType === ItemType.ASSESSMENT) && (
            <div className="space-y-2">
              <DateTimePicker
                value={deadline}
                onChange={setDeadline}
                label="Deadline"
                description={`When learners must complete this ${itemType === ItemType.STUDY_MATERIAL ? 'study material' : 'assessment'}`}
                required
                minDate={new Date()}
              />
            </div>
          )}

          {/* Duration Field */}
          <div className="space-y-2">
            <Label htmlFor="duration">Duration (minutes) *</Label>
            <Input
              id="duration"
              type="number"
              min="1"
              max="1440"
              value={duration}
              onChange={(e) => setDuration(parseInt(e.target.value) || 30)}
              placeholder="30"
              required
            />
            <p className="text-xs text-muted-foreground">
              Enter duration in minutes (1-1440). This will be used to calculate lesson and topic durations.
            </p>
          </div>

          {/* Additional Settings */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="completionPercent">Completion Weight (%) *</Label>
              <Input
                id="completionPercent"
                type="number"
                min="1"
                max="100"
                value={completionPercent}
                onChange={(e) => setCompletionPercent(parseInt(e.target.value) || 10)}
              />
              <p className="text-xs text-muted-foreground">
                Percentage of lesson completion this material represents
              </p>
            </div>
            
            <div className="space-y-2">
              <Label className="text-sm font-medium">Training Requirements</Label>
              <div className="flex items-center space-x-3">
                <Switch
                  id="trainerRequired"
                  checked={trainerRequired}
                  onCheckedChange={setTrainerRequired}
                />
                <Label htmlFor="trainerRequired" className="text-sm">
                  Trainer/Assessor Required
                </Label>
              </div>
              <p className="text-xs text-muted-foreground">
                {itemType === ItemType.LIVE_CLASS 
                  ? 'Live classes always require trainer presence'
                  : 'Toggle if this material requires trainer supervision'
                }
              </p>
            </div>
          </div>
          
          {/* Upload Progress */}
          {isUploading && (
            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <Upload className="h-4 w-4 animate-pulse text-primary" />
                <Label className="text-sm font-medium">Uploading Material</Label>
              </div>
              <Progress value={uploadProgress} className="w-full h-2" />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Progress: {Math.round(uploadProgress)}%</span>
                <span>
                  {uploadProgress < 50 ? 'Preparing upload...' : 
                   uploadProgress < 90 ? 'Uploading file...' : 'Finalizing...'}
                </span>
              </div>
            </div>
          )}

          <div className="flex justify-end space-x-3 pt-6 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={handleCancel}
              disabled={isUploading}
              className="px-6"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isUploading || (materialType === 'youtube' && iframeValidation !== null && !iframeValidation.isValid)}
              className="bg-primary hover:bg-primary/90 px-6"
            >
              {isUploading ? (
                <div className="flex items-center space-x-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Uploading...</span>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <CheckCircle className="h-4 w-4" />
                  <span>Add Material</span>
                </div>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}