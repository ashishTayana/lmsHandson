'use client'

import React, { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { toast } from 'sonner'
import { Curriculum, UpdateCurriculumDto, apiClient } from '@/lib/api-client'

interface EditCurriculumDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  curriculum: Curriculum
  onCurriculumUpdated: (curriculum: Curriculum) => void
}

export function EditCurriculumDialog({ 
  open, 
  onOpenChange, 
  curriculum,
  onCurriculumUpdated 
}: EditCurriculumDialogProps) {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    isPublished: false
  })
  const [isUpdating, setIsUpdating] = useState(false)

  useEffect(() => {
    if (curriculum) {
      setFormData({
        title: curriculum.title,
        description: curriculum.description || '',
        isPublished: curriculum.isPublished
      })
    }
  }, [curriculum])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.title.trim()) {
      toast.error('Title is required')
      return
    }

    setIsUpdating(true)
    
    try {
      // Update curriculum using real API
      const updateData: UpdateCurriculumDto = {
        title: formData.title,
        description: formData.description || undefined,
        isPublished: formData.isPublished
      }
      
      const updatedCurriculum = await apiClient.updateCurriculum(curriculum.id, updateData)
      onCurriculumUpdated(updatedCurriculum)
      onOpenChange(false)
      
    } catch (error) {
      console.error('Failed to update curriculum:', error)
      toast.error('Failed to update curriculum')
    } finally {
      setIsUpdating(false)
    }
  }

  const handleCancel = () => {
    // Reset to original values
    if (curriculum) {
      setFormData({
        title: curriculum.title,
        description: curriculum.description || '',
        isPublished: curriculum.isPublished
      })
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Edit Curriculum</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
              placeholder="Enter curriculum title..."
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Describe this curriculum..."
              rows={3}
            />
          </div>

          <div className="flex items-center space-x-2">
            <Switch
              id="published"
              checked={formData.isPublished}
              onCheckedChange={(checked) => setFormData(prev => ({ ...prev, isPublished: checked }))}
            />
            <Label htmlFor="published" className="text-sm font-medium">
              Published
            </Label>
            <p className="text-xs text-muted-foreground">
              {formData.isPublished ? 'Visible to learners' : 'Hidden from learners'}
            </p>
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
              {isUpdating ? 'Updating...' : 'Update Curriculum'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}