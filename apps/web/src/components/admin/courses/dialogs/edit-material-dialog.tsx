'use client'

import React, { useState, useEffect, useCallback } from 'react'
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
import { Switch } from '@/components/ui/switch'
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
  Calendar,
  CheckCircle,
  AlertTriangle
} from 'lucide-react'
import { 
  Material, 
  MaterialType, 
  UpdateMaterialDto, 
  ItemType, 
  SourceKind, 
  apiClient 
} from '@/lib/api-client'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useDropzone } from 'react-dropzone'

interface EditMaterialDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  material: Material
  onMaterialUpdated: (material: Material) => void
}

// Constants for dropdowns
const ITEM_TYPE_OPTIONS = [
  { value: ItemType.STUDY_MATERIAL, label: 'Study Material', icon: FileText },
  { value: ItemType.ASSESSMENT, label: 'Assessment', icon: AlertTriangle },
  { value: ItemType.LIVE_CLASS, label: 'Live Class', icon: Calendar },
  { value: ItemType.YOUTUBE_EMBED, label: 'YouTube Embed', icon: Video }
]

const SOURCE_KIND_OPTIONS = [
  { value: SourceKind.FILE, label: 'File Upload', icon: Upload },
  { value: SourceKind.LINK, label: 'External Link', icon: Link },
  { value: SourceKind.EMBED, label: 'HTML Embed', icon: FileText }
]

const MATERIAL_TYPE_OPTIONS = [
  { value: MaterialType.VIDEO, label: 'Video', icon: Video },
  { value: MaterialType.AUDIO, label: 'Audio', icon: Music },
  { value: MaterialType.PDF, label: 'PDF', icon: FileText },
  { value: MaterialType.DOC, label: 'Document', icon: FileText },
  { value: MaterialType.IMAGE, label: 'Image', icon: Image },
  { value: MaterialType.YOUTUBE, label: 'YouTube', icon: Youtube },
  { value: MaterialType.LINK, label: 'Link', icon: Link },
  { value: MaterialType.HTML, label: 'HTML', icon: Globe }
]

export function EditMaterialDialog({ 
  open, 
  onOpenChange, 
  material,
  onMaterialUpdated 
}: EditMaterialDialogProps) {
  // Guard clause: Don't render if material is null
  if (!material) {
    return null
  }

  const [formData, setFormData] = useState({
    title: '',
    descriptionRich: '',
    type: MaterialType.PDF,
    itemType: ItemType.STUDY_MATERIAL,
    sourceKind: SourceKind.FILE,
    linkUrl: '',
    embedHtml: '',
    trainerOrAssessorRequired: false,
    completionPercent: 10,
    duration: 30,
    deadlineAt: '',
    liveAt: ''
  })
  const [isUpdating, setIsUpdating] = useState(false)
  const [file, setFile] = useState<File | null>(null)

  useEffect(() => {
    if (material && open) {
      setFormData({
        title: material.title,
        descriptionRich: material.descriptionRich || '',
        type: material.type,
        itemType: material.itemType,
        sourceKind: material.sourceKind,
        linkUrl: material.linkUrl || '',
        embedHtml: material.embedHtml || '',
        trainerOrAssessorRequired: material.trainerOrAssessorRequired,
        completionPercent: material.completionPercent,
        duration: material.duration || 30,
        deadlineAt: material.deadlineAt ? new Date(material.deadlineAt).toISOString().slice(0, 16) : '',
        liveAt: material.liveAt ? new Date(material.liveAt).toISOString().slice(0, 16) : ''
      })
    }
  }, [material, open])

  const handleFileSelect = useCallback((acceptedFiles: File[]) => {
    const selectedFile = acceptedFiles[0]
    if (selectedFile) {
      if (selectedFile.size > 100 * 1024 * 1024) { // 100MB limit
        toast.error('File size must be less than 100MB')
        return
      }
      setFile(selectedFile)
      toast.success(`File "${selectedFile.name}" selected`)
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: handleFileSelect,
    maxFiles: 1,
    disabled: formData.sourceKind !== SourceKind.FILE
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.title.trim()) {
      toast.error('Title is required')
      return
    }

    if (formData.completionPercent < 1 || formData.completionPercent > 100) {
      toast.error('Completion percentage must be between 1 and 100')
      return
    }

    if (formData.sourceKind === SourceKind.LINK && !formData.linkUrl.trim()) {
      toast.error('Link URL is required')
      return
    }

    if (formData.sourceKind === SourceKind.EMBED && !formData.embedHtml.trim()) {
      toast.error('Embed HTML is required')
      return
    }

    setIsUpdating(true)
    
    try {
      // Prepare update data
      const updateData: UpdateMaterialDto = {
        title: formData.title.trim(),
        descriptionRich: formData.descriptionRich.trim() || undefined,
        type: formData.type,
        itemType: formData.itemType,
        sourceKind: formData.sourceKind,
        linkUrl: formData.sourceKind === SourceKind.LINK ? formData.linkUrl : undefined,
        embedHtml: formData.sourceKind === SourceKind.EMBED ? formData.embedHtml : undefined,
        trainerOrAssessorRequired: formData.trainerOrAssessorRequired,
        completionPercent: formData.completionPercent,
        duration: formData.duration,
        deadlineAt: formData.itemType !== ItemType.LIVE_CLASS && formData.deadlineAt ? 
                    new Date(formData.deadlineAt) : undefined,
        liveAt: formData.itemType === ItemType.LIVE_CLASS && formData.liveAt ? 
               new Date(formData.liveAt) : undefined
      }

      // Handle file upload if new file is selected
      if (file && formData.sourceKind === SourceKind.FILE) {
        // 1. Upload file first using generic upload
        const uploadData = await apiClient.getGenericUploadUrl(
          file.name, 
          file.type, 
          'materials' // Use materials folder for organization
        )
        
        // 2. Upload file to S3
        const formDataUpload = new FormData()
        Object.entries(uploadData.fields).forEach(([key, value]) => {
          formDataUpload.append(key, value)
        })
        formDataUpload.append('file', file)
        
        const uploadResponse = await fetch(uploadData.url, {
          method: 'POST',
          body: formDataUpload
        })
        
        if (!uploadResponse.ok) {
          throw new Error(`Upload failed: ${uploadResponse.statusText}`)
        }
        
        // 3. Update material data with successful upload information
        updateData.fileName = file.name
        updateData.contentType = file.type
        updateData.sizeBytes = file.size
        updateData.storageKey = uploadData.key
        updateData.publicUrl = uploadData.publicUrl
        updateData.isUploadComplete = true
      }
      
      const updatedMaterial = await apiClient.updateMaterial(material.id, updateData)
      onMaterialUpdated(updatedMaterial)
      onOpenChange(false)
      toast.success('Material updated successfully')
      
    } catch (error) {
      console.error('Failed to update material:', error)
      toast.error('Failed to update material')
    } finally {
      setIsUpdating(false)
    }
  }

  const handleCancel = () => {
    // Reset to original values
    if (material) {
      setFormData({
        title: material.title,
        descriptionRich: material.descriptionRich || '',
        type: material.type,
        itemType: material.itemType,
        sourceKind: material.sourceKind,
        linkUrl: material.linkUrl || '',
        embedHtml: material.embedHtml || '',
        trainerOrAssessorRequired: material.trainerOrAssessorRequired,
        completionPercent: material.completionPercent,
        duration: material.duration || 30,
        deadlineAt: material.deadlineAt ? new Date(material.deadlineAt).toISOString().slice(0, 16) : '',
        liveAt: material.liveAt ? new Date(material.liveAt).toISOString().slice(0, 16) : ''
      })
    }
    setFile(null)
    onOpenChange(false)
  }

  const getItemTypeIcon = (itemType: ItemType) => {
    const option = ITEM_TYPE_OPTIONS.find(opt => opt.value === itemType)
    return option?.icon || FileText
  }

  const getSourceKindIcon = (sourceKind: SourceKind) => {
    const option = SOURCE_KIND_OPTIONS.find(opt => opt.value === sourceKind)
    return option?.icon || Upload
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Material</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
              placeholder="Enter material title..."
              required
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.descriptionRich}
              onChange={(e) => setFormData(prev => ({ ...prev, descriptionRich: e.target.value }))}
              placeholder="Describe this material..."
              rows={3}
            />
          </div>

          {/* Type and Item Type */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Material Type</Label>
              <Select value={formData.type} onValueChange={(value) => setFormData(prev => ({ ...prev, type: value as MaterialType }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MATERIAL_TYPE_OPTIONS.map(option => (
                    <SelectItem key={option.value} value={option.value}>
                      <div className="flex items-center space-x-2">
                        <option.icon className="h-4 w-4" />
                        <span>{option.label}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Item Type</Label>
              <Select value={formData.itemType} onValueChange={(value) => setFormData(prev => ({ ...prev, itemType: value as ItemType }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ITEM_TYPE_OPTIONS.map(option => (
                    <SelectItem key={option.value} value={option.value}>
                      <div className="flex items-center space-x-2">
                        <option.icon className="h-4 w-4" />
                        <span>{option.label}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Source Kind */}
          <div className="space-y-2">
            <Label>Source Kind</Label>
            <Select value={formData.sourceKind} onValueChange={(value) => setFormData(prev => ({ ...prev, sourceKind: value as SourceKind }))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SOURCE_KIND_OPTIONS.map(option => (
                  <SelectItem key={option.value} value={option.value}>
                    <div className="flex items-center space-x-2">
                      <option.icon className="h-4 w-4" />
                      <span>{option.label}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Conditional fields based on source kind */}
          {formData.sourceKind === SourceKind.FILE && (
            <div className="space-y-2">
              <Label>File Upload</Label>
              <div
                {...getRootProps()}
                className={`
                  border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors
                  ${isDragActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/25'}
                `}
              >
                <input {...getInputProps()} />
                <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  {file ? `Selected: ${file.name}` : 
                   isDragActive ? 'Drop file here' : 'Click or drag file to upload (max 100MB)'}
                </p>
              </div>
              {material?.fileName && !file && (
                <p className="text-xs text-muted-foreground">
                  Current file: {material.fileName}
                </p>
              )}
            </div>
          )}

          {formData.sourceKind === SourceKind.LINK && (
            <div className="space-y-2">
              <Label htmlFor="linkUrl">Link URL *</Label>
              <Input
                id="linkUrl"
                type="url"
                value={formData.linkUrl}
                onChange={(e) => setFormData(prev => ({ ...prev, linkUrl: e.target.value }))}
                placeholder="https://example.com"
                required={formData.sourceKind === SourceKind.LINK}
              />
            </div>
          )}

          {formData.sourceKind === SourceKind.EMBED && (
            <div className="space-y-2">
              <Label htmlFor="embedHtml">Embed HTML *</Label>
              <Textarea
                id="embedHtml"
                value={formData.embedHtml}
                onChange={(e) => setFormData(prev => ({ ...prev, embedHtml: e.target.value }))}
                placeholder='<iframe src="https://example.com" width="560" height="315"></iframe>'
                rows={4}
                className="font-mono text-xs"
                required={formData.sourceKind === SourceKind.EMBED}
              />
            </div>
          )}

          {/* Trainer Required */}
          <div className="flex items-center space-x-2">
            <Switch
              id="trainerRequired"
              checked={formData.trainerOrAssessorRequired}
              onCheckedChange={(checked) => setFormData(prev => ({ ...prev, trainerOrAssessorRequired: checked }))}
            />
            <Label htmlFor="trainerRequired" className="text-sm font-medium">
              Trainer/Assessor Required
            </Label>
          </div>

          {/* Duration and Completion */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="duration">Duration (minutes) *</Label>
              <Input
                id="duration"
                type="number"
                min="1"
                max="1440"
                value={formData.duration}
                onChange={(e) => setFormData(prev => ({ ...prev, duration: parseInt(e.target.value) || 1 }))}
                placeholder="30"
                required
              />
              <p className="text-xs text-muted-foreground">Enter duration in minutes (1-1440)</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="completionPercent">Completion % *</Label>
              <Input
                id="completionPercent"
                type="number"
                min="1"
                max="100"
                value={formData.completionPercent}
                onChange={(e) => setFormData(prev => ({ ...prev, completionPercent: parseInt(e.target.value) || 1 }))}
                required
              />
            </div>
          </div>

          {/* Date Fields */}
          <div className="grid grid-cols-2 gap-4">
            {formData.itemType === ItemType.LIVE_CLASS ? (
              <div className="space-y-2">
                <Label htmlFor="liveAt">Live Date</Label>
                <Input
                  id="liveAt"
                  type="datetime-local"
                  value={formData.liveAt}
                  onChange={(e) => setFormData(prev => ({ ...prev, liveAt: e.target.value }))}
                />
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="deadlineAt">Deadline</Label>
                <Input
                  id="deadlineAt"
                  type="datetime-local"
                  value={formData.deadlineAt}
                  onChange={(e) => setFormData(prev => ({ ...prev, deadlineAt: e.target.value }))}
                />
              </div>
            )}
          </div>

          <div className="flex justify-end space-x-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={handleCancel}
              disabled={isUpdating}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isUpdating}
              className="bg-primary hover:bg-primary/90"
            >
              {isUpdating ? 'Updating...' : 'Update Material'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}