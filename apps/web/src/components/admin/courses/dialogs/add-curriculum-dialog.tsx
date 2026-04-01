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
import { Curriculum, CreateCurriculumDto, apiClient } from '@/lib/api-client'

interface AddCurriculumDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  courseId: string
  onCurriculumCreated: (curriculum: Curriculum) => void
}

export function AddCurriculumDialog({ 
  open, 
  onOpenChange, 
  courseId, 
  onCurriculumCreated 
}: AddCurriculumDialogProps) {
  const [formData, setFormData] = useState({
    title: '',
    description: ''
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
      // Create curriculum using real API
      const curriculumData: CreateCurriculumDto = {
        title: formData.title,
        description: formData.description || undefined,
        day: 1,
        duration: 60,
        isPublished: false
      }
      
      const newCurriculum = await apiClient.createCurriculum(courseId, curriculumData)
      onCurriculumCreated(newCurriculum)
      
      // Reset form
      setFormData({ title: '', description: '' })
      onOpenChange(false)
      
    } catch (error) {
      console.error('Failed to create curriculum:', error)
      toast.error('Failed to create curriculum')
    } finally {
      setIsCreating(false)
    }
  }

  const handleCancel = () => {
    setFormData({ title: '', description: '' })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Add New Curriculum</DialogTitle>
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
              {isCreating ? 'Creating...' : 'Create Curriculum'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}