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
import { Section, UpdateSectionDto, apiClient } from '@/lib/api-client'
import { Clock } from 'lucide-react'

interface EditSectionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  section: Section
  onSectionUpdated: (section: Section) => void
}

// Helper function to format duration
function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
}

// Helper function to calculate total duration from materials
function calculateTotalDuration(materials?: any[]): number {
  if (!materials || materials.length === 0) return 0
  return materials.reduce((total, material) => total + (material.duration || 0), 0)
}

export function EditSectionDialog({ 
  open, 
  onOpenChange, 
  section,
  onSectionUpdated 
}: EditSectionDialogProps) {
  const [formData, setFormData] = useState({
    title: '',
    descriptionRich: '',
    isPublished: false
  })
  const [isUpdating, setIsUpdating] = useState(false)

  useEffect(() => {
    if (section) {
      setFormData({
        title: section.title,
        descriptionRich: section.descriptionRich || '',
        isPublished: section.isPublished
      })
    }
  }, [section])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.title.trim()) {
      toast.error('Title is required')
      return
    }

    setIsUpdating(true)
    
    try {
      // Update section using real API
      const updateData: UpdateSectionDto = {
        title: formData.title,
        descriptionRich: formData.descriptionRich || undefined,
        isPublished: formData.isPublished
      }
      
      const updatedSection = await apiClient.updateSection(section.id, updateData)
      onSectionUpdated(updatedSection)
      onOpenChange(false)
      toast.success('Section updated successfully')
      
    } catch (error) {
      console.error('Failed to update section:', error)
      toast.error('Failed to update section')
    } finally {
      setIsUpdating(false)
    }
  }

  const handleCancel = () => {
    // Reset to original values
    if (section) {
      setFormData({
        title: section.title,
        descriptionRich: section.descriptionRich || '',
        isPublished: section.isPublished
      })
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Edit Section</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
              placeholder="Enter section title..."
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.descriptionRich}
              onChange={(e) => setFormData(prev => ({ ...prev, descriptionRich: e.target.value }))}
              placeholder="Describe this section..."
              rows={4}
            />
            <p className="text-xs text-muted-foreground">
              You can use basic HTML tags for formatting
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="duration">Lesson Duration (Calculated)</Label>
            <div className="flex items-center space-x-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <Input
                id="duration"
                type="text"
                value={formatDuration(calculateTotalDuration(section?.materials || []))}
                disabled
                className="bg-muted cursor-not-allowed"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Auto-calculated from sum of material durations. Add or edit materials to change this value.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <Switch
              id="published"
              checked={formData.isPublished}
              onCheckedChange={(checked: boolean) => setFormData(prev => ({ ...prev, isPublished: checked }))}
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
              {isUpdating ? 'Updating...' : 'Update Section'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}