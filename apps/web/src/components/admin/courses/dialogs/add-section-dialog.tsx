'use client'

import React, { useState } from 'react'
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
import { toast } from 'sonner'
import { Section, CreateSectionDto, apiClient } from '@/lib/api-client'

interface AddSectionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  curriculumId: string
  onSectionCreated: (section: Section) => void
}

export function AddSectionDialog({ 
  open, 
  onOpenChange, 
  curriculumId, 
  onSectionCreated 
}: AddSectionDialogProps) {
  const [formData, setFormData] = useState({
    title: '',
    descriptionRich: ''
  })
  const [isCreating, setIsCreating] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.title.trim()) {
      toast.error('Title is required')
      return
    }

    setIsCreating(true)
    
    try {
      // Create section using real API
      const sectionData: CreateSectionDto = {
        title: formData.title,
        descriptionRich: formData.descriptionRich || undefined,
        day: 1,
        isPublished: false
      }
      
      const newSection = await apiClient.createSection(curriculumId, sectionData)
      onSectionCreated(newSection)
      
      // Reset form
      setFormData({ title: '', descriptionRich: '' })
      onOpenChange(false)
      
    } catch (error) {
      console.error('Failed to create section:', error)
      toast.error('Failed to create section')
    } finally {
      setIsCreating(false)
    }
  }

  const handleCancel = () => {
    setFormData({ title: '', descriptionRich: '' })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Add New Section</DialogTitle>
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

          <div className="flex justify-end space-x-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={handleCancel}
              disabled={isCreating}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isCreating}
              className="bg-primary hover:bg-primary/90"
            >
              {isCreating ? 'Creating...' : 'Create Section'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}