'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { 
  Plus, 
  FolderOpen, 
  FileText, 
  Settings,
  Trash2,
  Copy,
  GripVertical,
  ChevronRight,
  ChevronDown,
  Upload,
  GripHorizontal
} from 'lucide-react'
import { toast } from 'sonner'
import DOMPurify from 'dompurify'
import { 
  Course, 
  Curriculum, 
  Section, 
  Material, 
  MaterialType,
  CreateCurriculumDto,
  UpdateCurriculumDto,
  CreateSectionDto,
  UpdateSectionDto,
  CreateMaterialDto,
  UpdateMaterialDto,
  DragDropItem,
  DragEndEvent,
  DragDropOperation,
  OptimisticUpdate,
  DropZoneData,
  apiClient 
} from '@/lib/api-client'
import {
  DndContext,
  DragEndEvent as DndKitDragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
  DragOverEvent,
  useDroppable
} from '@dnd-kit/core'
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
  useSortable
} from '@dnd-kit/sortable'
import {
  CSS
} from '@dnd-kit/utilities'
import { AddCurriculumDialog } from './dialogs/add-curriculum-dialog'
import { AddSectionDialog } from './dialogs/add-section-dialog'
import { AddMaterialDialog } from './dialogs/add-material-dialog'
import { EditCurriculumDialog } from './dialogs/edit-curriculum-dialog'
import { EditSectionDialog } from './dialogs/edit-section-dialog'
import { DeleteConfirmationDialog } from './dialogs/delete-confirmation-dialog'
import { MaterialPreview } from './components/material-previews'

interface CourseCurriculumTabProps {
  course: Course
  onUpdate: (course: Course) => void
  onRefresh: () => void
}

export function CourseCurriculumTab({ course, onUpdate, onRefresh }: CourseCurriculumTabProps) {
  const [curricula, setCurricula] = useState<Curriculum[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [expandedCurriculum, setExpandedCurriculum] = useState<string | null>(null)
  
  // Dialog states
  const [showAddCurriculum, setShowAddCurriculum] = useState(false)
  const [showAddSection, setShowAddSection] = useState<string | null>(null) // curriculumId
  const [showAddMaterial, setShowAddMaterial] = useState<string | null>(null) // sectionId
  const [editingCurriculum, setEditingCurriculum] = useState<Curriculum | null>(null)
  const [editingSection, setEditingSection] = useState<Section | null>(null)
  const [deletingItem, setDeletingItem] = useState<{ type: 'curriculum' | 'section' | 'material', id: string, title: string } | null>(null)

  // Drag and drop states
  const [activeId, setActiveId] = useState<string | null>(null)
  const [draggedItem, setDraggedItem] = useState<DragDropItem | null>(null)
  const [optimisticUpdates, setOptimisticUpdates] = useState<OptimisticUpdate[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [dragOverContainer, setDragOverContainer] = useState<string | null>(null)
  const [isProcessingDrop, setIsProcessingDrop] = useState(false)

  // Configure drag and drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8
      }
    }),
    useSensor(KeyboardSensor)
  )

  // Fetch curricula from API
  useEffect(() => {
    const fetchCurricula = async () => {
      setIsLoading(true)
      
      try {
        const data = await apiClient.getCurricula(course.id, true) // Include hierarchy
        setCurricula(data)
      } catch (error) {
        console.error('Failed to fetch curricula:', error)
        toast.error('Failed to load curricula')
        setCurricula([])
      } finally {
        setIsLoading(false)
      }
    }

    if (course.id) {
      fetchCurricula()
    }
  }, [course.id])

  const handleCurriculumCreated = (curriculum: Curriculum) => {
    setCurricula(prev => [...prev, curriculum])
    setShowAddCurriculum(false)
    toast.success('Curriculum created successfully')
  }

  const handleCurriculumUpdated = (updatedCurriculum: Curriculum) => {
    setCurricula(prev => prev.map(c => c.id === updatedCurriculum.id ? updatedCurriculum : c))
    setEditingCurriculum(null)
    toast.success('Curriculum updated successfully')
  }

  const handleSectionCreated = (section: Section, curriculumId: string) => {
    setCurricula(prev => prev.map(c => 
      c.id === curriculumId 
        ? { ...c, sections: [...(c.sections || []), section] }
        : c
    ))
    setShowAddSection(null)
    toast.success('Section created successfully')
  }

  const handleSectionUpdated = (updatedSection: Section) => {
    setCurricula(prev => prev.map(c => ({
      ...c,
      sections: c.sections?.map(s => s.id === updatedSection.id ? updatedSection : s) || []
    })))
    setEditingSection(null)
    toast.success('Section updated successfully')
  }

  const handleMaterialCreated = (material: Material, sectionId: string) => {
    setCurricula(prev => prev.map(c => ({
      ...c,
      sections: c.sections?.map(s => 
        s.id === sectionId 
          ? { ...s, materials: [...(s.materials || []), material].sort((a, b) => a.orderIndex - b.orderIndex) }
          : s
      ) || []
    })))
    setShowAddMaterial(null)
    toast.success('Material created successfully')
  }

  const handleDelete = async () => {
    if (!deletingItem) return

    try {
      const { type, id } = deletingItem

      // Make API call to delete the item
      if (type === 'curriculum') {
        await apiClient.deleteCurriculum(id)
        setCurricula(prev => prev.filter(c => c.id !== id))
      } else if (type === 'section') {
        await apiClient.deleteSection(id)
        setCurricula(prev => prev.map(c => ({
          ...c,
          sections: c.sections?.filter(s => s.id !== id) || []
        })))
      } else if (type === 'material') {
        await apiClient.deleteMaterial(id)
        setCurricula(prev => prev.map(c => ({
          ...c,
          sections: c.sections?.map(s => ({
            ...s,
            materials: s.materials?.filter(m => m.id !== id) || []
          })) || []
        })))
      }

      toast.success(`${type.charAt(0).toUpperCase() + type.slice(1)} deleted successfully`)
    } catch (error) {
      console.error(`Failed to delete ${deletingItem.type}:`, error)
      toast.error(`Failed to delete ${deletingItem.type}`)
    } finally {
      setDeletingItem(null)
    }
  }

  // Helper component for empty droppable zones
  const EmptyDropZone = ({ 
    id, 
    type, 
    parentId, 
    accepts, 
    children, 
    className = "",
    isActive = false
  }: { 
    id: string
    type: 'curriculum' | 'section'
    parentId?: string
    accepts: Array<'curriculum' | 'section' | 'material'>
    children: React.ReactNode
    className?: string
    isActive?: boolean
  }) => {
    const { isOver, setNodeRef } = useDroppable({
      id,
      data: {
        type,
        parentId,
        accepts
      } as DropZoneData
    })

    const isValidDrop = draggedItem && accepts.includes(draggedItem.type)
    const shouldHighlight = isOver && isValidDrop
    const shouldShowInvalid = isOver && !isValidDrop

    return (
      <div 
        ref={setNodeRef}
        className={`
          ${className}
          ${shouldHighlight ? 'ring-2 ring-primary ring-offset-2 bg-primary/5' : ''}
          ${shouldShowInvalid ? 'ring-2 ring-destructive ring-offset-2 bg-destructive/5' : ''}
          transition-all duration-200
        `}
      >
        {children}
        {shouldHighlight && (
          <div className="absolute inset-0 flex items-center justify-center bg-primary/10 rounded-lg pointer-events-none">
            <div className="bg-primary text-primary-foreground px-3 py-1 rounded-md text-sm font-medium">
              Drop {draggedItem?.type} here
            </div>
          </div>
        )}
        {shouldShowInvalid && (
          <div className="absolute inset-0 flex items-center justify-center bg-destructive/10 rounded-lg pointer-events-none">
            <div className="bg-destructive text-destructive-foreground px-3 py-1 rounded-md text-sm font-medium">
              Cannot drop {draggedItem?.type} here
            </div>
          </div>
        )}
      </div>
    )
  }

  const toggleCurriculumExpansion = (curriculumId: string) => {
    setExpandedCurriculum(prev => prev === curriculumId ? null : curriculumId)
  }

  // Drag and drop handlers
  const handleDragStart = useCallback((event: DragStartEvent) => {
    // CRITICAL: Prevent new drags if already processing
    if (isProcessingDrop) {
      return
    }
    
    setActiveId(event.active.id as string)
    setIsDragging(true)
    
    // Find the dragged item data
    const itemData = event.active.data.current as DragDropItem
    setDraggedItem(itemData)
  }, [isProcessingDrop])

  const handleDragOver = useCallback((event: DragOverEvent) => {
    const { over } = event
    setDragOverContainer(over?.id as string || null)
  }, [])

  // Type guards for drag and drop data
  const isDragDropItem = (data: any): data is DragDropItem & { orderIndex: number; parentId?: string } => {
    return data && typeof data === 'object' && 'orderIndex' in data && 'type' in data && 'id' in data
  }

  const isDropZoneData = (data: any): data is DropZoneData => {
    return data && typeof data === 'object' && 'accepts' in data && 'type' in data
  }

  const handleDragEnd = useCallback(async (event: DndKitDragEndEvent) => {
    const { active, over } = event
    
    // Always clean up drag state first
    setActiveId(null)
    setIsDragging(false)
    setDraggedItem(null)
    setDragOverContainer(null)

    if (!over || active.id === over.id || isProcessingDrop) {
      return
    }

    const activeData = active.data.current as DragDropItem
    const overData = over.data.current

    if (!activeData) {
      return
    }

    setIsProcessingDrop(true)

    try {
      // Handle same-type reordering (existing logic)
      if (overData && isDragDropItem(overData)) {
        const typedOverData = overData as DragDropItem & { orderIndex: number; parentId?: string }
        if (activeData.type === 'curriculum' && typedOverData.type === 'curriculum') {
          await handleCurriculumReorder(activeData.id, typedOverData.orderIndex)
        } else if (activeData.type === 'section' && typedOverData.type === 'section') {
          await handleSectionReorder(
            activeData.id, 
            typedOverData.orderIndex, 
            typedOverData.parentId
          )
        } else if (activeData.type === 'material' && typedOverData.type === 'material') {
          await handleMaterialReorder(
            activeData.id, 
            typedOverData.orderIndex, 
            typedOverData.parentId
          )
        }
      }
      // Handle cross-container drops and empty container drops
      else if (overData && isDropZoneData(overData)) {
        const dropZone = overData as DropZoneData
        
        if (!dropZone.accepts.includes(activeData.type)) {
          toast.error(`Cannot drop ${activeData.type} here`)
          return
        }

        // CRITICAL FIX: Compute proper "add to end" placement
        // Handle dropping section onto curriculum (empty or container)
        if (activeData.type === 'section' && dropZone.type === 'curriculum') {
          const targetCurriculumId = dropZone.parentId!
          // Find target curriculum and compute "add to end" index
          const targetCurriculum = curricula.find(c => c.id === targetCurriculumId)
          const newOrderIndex = targetCurriculum?.sections?.length || 0
          await handleSectionReorder(activeData.id, newOrderIndex, targetCurriculumId)
        }
        // Handle dropping material onto section (empty or container)
        else if (activeData.type === 'material' && dropZone.type === 'section') {
          const targetSectionId = dropZone.parentId!
          // Find target section and compute "add to end" index
          const targetSection = curricula
            .flatMap(c => c.sections || [])
            .find(s => s.id === targetSectionId)
          const newOrderIndex = targetSection?.materials?.length || 0
          await handleMaterialReorder(activeData.id, newOrderIndex, targetSectionId)
        }
      }
    } catch (error) {
      console.error('Drag and drop failed:', error)
      toast.error('Failed to reorder item. Please try again.')
    } finally {
      setIsProcessingDrop(false)
    }
  }, [curricula, isProcessingDrop])

  const handleCurriculumReorder = async (curriculumId: string, newOrderIndex: number) => {
    // Find current curriculum
    const curriculumIndex = curricula.findIndex(c => c.id === curriculumId)
    if (curriculumIndex === -1) {
      console.error('Curriculum not found for reorder:', curriculumId)
      throw new Error('Curriculum not found')
    }

    // Store original state for rollback
    const originalCurricula = [...curricula]
    
    try {
      // Create optimistic update
      const newCurricula = arrayMove(curricula, curriculumIndex, newOrderIndex)
      
      // Apply optimistic update
      setCurricula(newCurricula)
      
      // Make API call
      await apiClient.reorderCurriculum(curriculumId, newOrderIndex)
      toast.success('Curriculum reordered successfully')
    } catch (error) {
      // Comprehensive rollback on error
      console.error('Failed to reorder curriculum:', error)
      setCurricula(originalCurricula)
      
      // Enhanced error messaging
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred'
      toast.error(`Failed to reorder curriculum: ${errorMessage}`)
      throw error
    }
  }

  const handleSectionReorder = async (
    sectionId: string, 
    newOrderIndex: number, 
    newCurriculumId?: string
  ) => {
    // Store original state for rollback
    const originalCurricula = [...curricula]
    
    // Find current section and curriculum
    let sourceCurriculumId: string = ''
    let sectionIndex = -1
    let curriculumIndex = -1
    
    for (let i = 0; i < curricula.length; i++) {
      const curriculum = curricula[i]
      if (!curriculum?.sections) continue
      const idx = curriculum.sections.findIndex(s => s.id === sectionId)
      if (idx !== -1) {
        sourceCurriculumId = curriculum.id
        sectionIndex = idx
        curriculumIndex = i
        break
      }
    }

    if (sectionIndex === -1) {
      console.error('Section not found for reorder:', sectionId)
      throw new Error('Section not found')
    }

    const sourceCurriculum = curricula[curriculumIndex]
    if (!sourceCurriculum?.sections?.[sectionIndex]) {
      throw new Error('Section not found')
    }
    const section = sourceCurriculum.sections[sectionIndex]
    const targetCurriculumId = newCurriculumId || sourceCurriculumId
    
    try {
      // Create optimistic update
      const newCurricula = [...curricula]
      
      if (sourceCurriculumId === targetCurriculumId) {
        // Moving within same curriculum
        const sourceCurr = newCurricula[curriculumIndex]
        if (!sourceCurr?.sections) throw new Error('Source curriculum sections not found')
        const sections = [...sourceCurr.sections]
        const reorderedSections = arrayMove(sections, sectionIndex, newOrderIndex)
        newCurricula[curriculumIndex] = {
          ...sourceCurr,
          sections: reorderedSections
        }
      } else {
        // Moving between curricula
        const targetCurriculumIndex = newCurricula.findIndex(c => c.id === targetCurriculumId)
        if (targetCurriculumIndex === -1) {
          throw new Error('Target curriculum not found')
        }

        // Remove from source
        const sourceCurr = newCurricula[curriculumIndex]
        if (!sourceCurr?.sections) throw new Error('Source curriculum sections not found')
        newCurricula[curriculumIndex] = {
          ...sourceCurr,
          sections: sourceCurr.sections.filter(s => s.id !== sectionId)
        }

        // Add to target
        const targetCurr = newCurricula[targetCurriculumIndex]
        if (!targetCurr) throw new Error('Target curriculum not found')
        const targetSections = [...(targetCurr.sections || [])]
        // Ensure the section has all required fields for type compatibility
        if (!section) throw new Error('Section not found')
        const sectionWithRequiredFields: Section = {
          ...section,
          curriculumId: targetCurriculumId,
          id: section.id,
          title: section.title || 'Untitled Section',
          day: section.day || 0,
          duration: section.duration || 0,
          orderIndex: section.orderIndex || 0,
          isPublished: section.isPublished || false,
          createdAt: section.createdAt || new Date(),
          updatedAt: section.updatedAt || new Date()
        }
        targetSections.splice(newOrderIndex, 0, sectionWithRequiredFields)
        newCurricula[targetCurriculumIndex] = {
          ...targetCurr,
          sections: targetSections
        }
      }
      
      // Apply optimistic update
      setCurricula(newCurricula)
      
      // Make API call
      await apiClient.reorderSection(sectionId, newOrderIndex, newCurriculumId)
      toast.success('Section reordered successfully')
    } catch (error) {
      // Comprehensive rollback on error
      console.error('Failed to reorder section:', error)
      setCurricula(originalCurricula)
      
      // Enhanced error messaging
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred'
      toast.error(`Failed to reorder section: ${errorMessage}`)
      throw error
    }
  }

  const handleMaterialReorder = async (
    materialId: string, 
    newOrderIndex: number, 
    newSectionId?: string
  ) => {
    // Store original state for rollback
    const originalCurricula = [...curricula]
    
    // Find current material, section, and curriculum
    let sourceSectionId: string = ''
    let materialIndex = -1
    let curriculumIndex = -1
    let sectionIndex = -1
    
    for (let i = 0; i < curricula.length; i++) {
      const curriculum = curricula[i]
      if (!curriculum?.sections) continue
      for (let j = 0; j < curriculum.sections.length; j++) {
        const section = curriculum.sections[j]
        if (!section?.materials) continue
        const idx = section.materials.findIndex(m => m.id === materialId)
        if (idx !== -1) {
          sourceSectionId = section.id
          materialIndex = idx
          curriculumIndex = i
          sectionIndex = j
          break
        }
      }
      if (materialIndex !== -1) break
    }

    if (materialIndex === -1) {
      console.error('Material not found for reorder:', materialId)
      throw new Error('Material not found')
    }

    const sourceCurriculum = curricula[curriculumIndex]
    const sourceSection = sourceCurriculum?.sections?.[sectionIndex]
    if (!sourceSection?.materials?.[materialIndex]) {
      throw new Error('Material not found')
    }
    const material = sourceSection.materials[materialIndex]
    const targetSectionId = newSectionId || sourceSectionId
    
    try {
      // Create optimistic update
      const newCurricula = [...curricula]
      
      if (sourceSectionId === targetSectionId) {
        // Moving within same section
        const sourceCurr = newCurricula[curriculumIndex]
        const sourceSection = sourceCurr?.sections?.[sectionIndex]
        if (!sourceSection?.materials) throw new Error('Source section materials not found')
        const materials = [...sourceSection.materials]
        const reorderedMaterials = arrayMove(materials, materialIndex, newOrderIndex)
        const targetCurriculum = newCurricula[curriculumIndex]
        if (!targetCurriculum?.sections?.[sectionIndex]) throw new Error('Section index out of bounds')
        targetCurriculum.sections[sectionIndex] = {
          ...sourceSection,
          materials: reorderedMaterials
        }
      } else {
        // Moving between sections - find target section
        let targetCurriculumIndex = -1
        let targetSectionIndex = -1
        
        for (let i = 0; i < newCurricula.length; i++) {
          const curriculum = newCurricula[i]
          if (!curriculum?.sections) continue
          const idx = curriculum.sections.findIndex(s => s.id === targetSectionId)
          if (idx !== -1) {
            targetCurriculumIndex = i
            targetSectionIndex = idx
            break
          }
        }
        
        if (targetSectionIndex === -1) {
          throw new Error('Target section not found')
        }

        // Remove from source
        const sourceCurr = newCurricula[curriculumIndex]
        const sourceSection = sourceCurr?.sections?.[sectionIndex]
        if (!sourceSection?.materials) throw new Error('Source section materials not found')
        const sourceCurriculumTarget = newCurricula[curriculumIndex]
        if (!sourceCurriculumTarget?.sections?.[sectionIndex]) throw new Error('Section index out of bounds')
        sourceCurriculumTarget.sections[sectionIndex] = {
          ...sourceSection,
          materials: sourceSection.materials.filter(m => m.id !== materialId)
        }

        // Add to target
        const targetCurr = newCurricula[targetCurriculumIndex]
        const targetSection = targetCurr?.sections?.[targetSectionIndex]
        if (!targetSection) throw new Error('Target section not found')
        const targetMaterials = [...(targetSection.materials || [])]
        // Ensure the material has all required fields for type compatibility
        if (!material) throw new Error('Material not found')
        const materialWithRequiredFields: Material = {
          ...material,
          sectionId: targetSectionId,
          id: material.id,
          title: material.title || 'Untitled Material',
          orderIndex: material.orderIndex || 0,
          type: material.type,
          isUploadComplete: material.isUploadComplete || false,
          itemType: material.itemType,
          sourceKind: material.sourceKind,
          trainerOrAssessorRequired: material.trainerOrAssessorRequired || false,
          completionPercent: material.completionPercent || 0,
          createdAt: material.createdAt || new Date(),
          updatedAt: material.updatedAt || new Date()
        }
        targetMaterials.splice(newOrderIndex, 0, materialWithRequiredFields)
        const targetCurriculumForMaterial = newCurricula[targetCurriculumIndex]
        if (!targetCurriculumForMaterial?.sections?.[targetSectionIndex]) throw new Error('Target section index out of bounds')
        targetCurriculumForMaterial.sections[targetSectionIndex] = {
          ...targetSection,
          materials: targetMaterials
        }
      }
      
      // Apply optimistic update
      setCurricula(newCurricula)
      
      // Make API call
      await apiClient.reorderMaterial(materialId, newOrderIndex, newSectionId)
      toast.success('Material reordered successfully')
    } catch (error) {
      // Comprehensive rollback on error
      console.error('Failed to reorder material:', error)
      setCurricula(originalCurricula)
      
      // Enhanced error messaging
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred'
      toast.error(`Failed to reorder material: ${errorMessage}`)
      throw error
    }
  }

  const getMaterialTypeIcon = (type: string) => {
    switch (type) {
      case 'video': return '🎥'
      case 'audio': return '🎵'
      case 'pdf': return '📄'
      case 'doc': return '📝'
      case 'image': return '🖼️'
      case 'youtube': return '📺'
      case 'link': return '🔗'
      case 'html': return '🌐'
      default: return '📄'
    }
  }

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return ''
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(1024))
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`
  }

  // Sortable curriculum component
  const SortableCurriculum = ({ curriculum, index }: { curriculum: Curriculum; index: number }) => {
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging
    } = useSortable({
      id: curriculum.id,
      data: {
        type: 'curriculum',
        id: curriculum.id,
        title: curriculum.title,
        orderIndex: index,
        parentId: curriculum.courseId
      } as DragDropItem
    })

    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
      opacity: isDragging ? 0.5 : 1
    }

    const isExpanded = expandedCurriculum === curriculum.id
    const sectionCount = curriculum.sections?.length || 0
    const materialCount = curriculum.sections?.reduce((total, section) => 
      total + (section.materials?.length || 0), 0
    ) || 0

    return (
      <Card ref={setNodeRef} style={style} className="glass-panel bg-stone-50 border-gray-200">
        {/* Curriculum Header - Droppable for sections */}
        <CardHeader className="pb-4">
          <CurriculumHeaderDropZone curriculumId={curriculum.id}>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => toggleCurriculumExpansion(curriculum.id)}
                  className="p-1 h-8 w-8"
                  disabled={isProcessingDrop}
                >
                  {isExpanded ? 
                    <ChevronDown className="h-4 w-4" /> : 
                    <ChevronRight className="h-4 w-4" />
                  }
                </Button>
                <div className="flex items-center space-x-2">
                  <button
                    {...attributes}
                    {...listeners}
                    className={`flex items-center space-x-2 p-1 rounded transition-colors ${
                      isProcessingDrop 
                        ? 'opacity-50 cursor-not-allowed' 
                        : 'cursor-grab hover:cursor-grabbing active:cursor-grabbing hover:bg-gray-100'
                    }`}
                    disabled={isProcessingDrop}
                  >
                    <GripVertical className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium text-muted-foreground">
                      #{index + 1}
                    </span>
                  </button>
                </div>
                <div>
                  <CardTitle className="text-lg">{curriculum.title}</CardTitle>
                  {curriculum.description && (
                    <p className="text-sm text-muted-foreground mt-1">
                      {curriculum.description}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center space-x-2">
                {isProcessingDrop && (
                  <Badge variant="secondary" className="text-xs animate-pulse">
                    Processing...
                  </Badge>
                )}
                <Badge variant={curriculum.isPublished ? "default" : "secondary"} className="text-xs">
                  {curriculum.isPublished ? 'Published' : 'Draft'}
                </Badge>
                <Badge variant="outline" className="text-xs">
                  {sectionCount} sections
                </Badge>
                <Badge variant="outline" className="text-xs">
                  {materialCount} {materialCount === 1 ? 'material' : 'materials'}
                </Badge>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAddSection(curriculum.id)}
                  className="text-xs"
                  disabled={isProcessingDrop}
                >
                  <Plus className="h-3 w-3 mr-1" />
                  Add Section
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditingCurriculum(curriculum)}
                  disabled={isProcessingDrop}
                >
                  <Settings className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDeletingItem({ type: 'curriculum', id: curriculum.id, title: curriculum.title })}
                  className="text-destructive hover:text-destructive/80"
                  disabled={isProcessingDrop}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CurriculumHeaderDropZone>
        </CardHeader>
        
        {isExpanded && (
          <CardContent className="pt-0">
            {curriculum.sections && curriculum.sections.length > 0 ? (
              <SortableContext 
                items={curriculum.sections.map(s => s.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-3">
                  {curriculum.sections.map((section, sectionIndex) => (
                    <SortableSection
                      key={section.id}
                      section={section}
                      index={sectionIndex}
                      curriculumId={curriculum.id}
                    />
                  ))}
                </div>
              </SortableContext>
            ) : (
              <EmptyDropZone
                id={`curriculum-${curriculum.id}-empty`}
                type="curriculum"
                parentId={curriculum.id}
                accepts={['section']}
                className="relative"
              >
                <div className="text-center py-8 border-2 border-dashed border-muted-foreground/25 rounded-lg">
                  <FileText className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground mb-3">No sections in this curriculum yet</p>
                  <p className="text-xs text-muted-foreground/70 mb-3">Drag sections here or create a new one</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowAddSection(curriculum.id)}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add First Section
                  </Button>
                </div>
              </EmptyDropZone>
            )}
          </CardContent>
        )}
      </Card>
    )
  }

  // Curriculum header drop zone component
  const CurriculumHeaderDropZone = ({ curriculumId, children }: { curriculumId: string; children: React.ReactNode }) => {
    const { isOver, setNodeRef } = useDroppable({
      id: `curriculum-header-${curriculumId}`,
      data: {
        type: 'curriculum',
        parentId: curriculumId,
        accepts: ['section']
      } as DropZoneData
    })

    const isValidDrop = draggedItem && draggedItem.type === 'section'
    const shouldHighlight = isOver && isValidDrop
    const shouldShowInvalid = isOver && !isValidDrop

    return (
      <div 
        ref={setNodeRef}
        className={`
          ${shouldHighlight ? 'bg-primary/5 ring-1 ring-primary/30 rounded-lg' : ''}
          ${shouldShowInvalid ? 'bg-destructive/5 ring-1 ring-destructive/30 rounded-lg' : ''}
          transition-all duration-200 relative
        `}
      >
        {children}
        {shouldHighlight && (
          <div className="absolute top-2 right-2 bg-primary text-primary-foreground px-2 py-1 rounded text-xs font-medium z-10">
            Add section here
          </div>
        )}
      </div>
    )
  }

  // Section header drop zone component
  const SectionHeaderDropZone = ({ sectionId, children }: { sectionId: string; children: React.ReactNode }) => {
    const { isOver, setNodeRef } = useDroppable({
      id: `section-header-${sectionId}`,
      data: {
        type: 'section',
        parentId: sectionId,
        accepts: ['material']
      } as DropZoneData
    })

    const isValidDrop = draggedItem && draggedItem.type === 'material'
    const shouldHighlight = isOver && isValidDrop
    const shouldShowInvalid = isOver && !isValidDrop

    return (
      <div 
        ref={setNodeRef}
        className={`
          ${shouldHighlight ? 'bg-primary/5 ring-1 ring-primary/30 rounded-lg' : ''}
          ${shouldShowInvalid ? 'bg-destructive/5 ring-1 ring-destructive/30 rounded-lg' : ''}
          transition-all duration-200 relative
        `}
      >
        {children}
        {shouldHighlight && (
          <div className="absolute top-2 right-2 bg-primary text-primary-foreground px-2 py-1 rounded text-xs font-medium z-10">
            Add material here
          </div>
        )}
      </div>
    )
  }

  // Sortable section component
  const SortableSection = ({ section, index, curriculumId }: { section: Section; index: number; curriculumId: string }) => {
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging
    } = useSortable({
      id: section.id,
      data: {
        type: 'section',
        id: section.id,
        title: section.title,
        orderIndex: index,
        parentId: curriculumId
      } as DragDropItem
    })

    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
      opacity: isDragging ? 0.5 : 1
    }

    return (
      <Card ref={setNodeRef} style={style} className="bg-white border-gray-200">
        <CardContent className="p-4">
          <SectionHeaderDropZone sectionId={section.id}>
            <div className="flex items-start justify-between">
              <div className="flex items-start space-x-3 flex-1">
              <div className="flex items-center space-x-2 mt-1">
                <button
                  {...attributes}
                  {...listeners}
                  className={`p-1 rounded transition-colors ${
                    isProcessingDrop 
                      ? 'opacity-50 cursor-not-allowed' 
                      : 'cursor-grab hover:cursor-grabbing active:cursor-grabbing hover:bg-gray-100'
                  }`}
                  disabled={isProcessingDrop}
                >
                  <GripVertical className="h-3 w-3 text-muted-foreground" />
                </button>
                <span className="text-xs font-medium text-muted-foreground">
                  {index + 1}
                </span>
              </div>
              <div className="flex-1">
                <h4 className="font-medium">{section.title}</h4>
                {section.descriptionRich && (
                  <div 
                    className="text-sm text-muted-foreground mt-1 prose prose-sm max-w-none"
                    dangerouslySetInnerHTML={{ 
                      __html: DOMPurify.sanitize(section.descriptionRich, {
                        ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'u', 'a', 'ul', 'ol', 'li'],
                        ALLOWED_ATTR: ['href', 'target']
                      })
                    }}
                  />
                )}
                {section.materials && section.materials.length > 0 ? (
                  <div className="mt-4">
                    <h5 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
                      Materials ({section.materials.length})
                    </h5>
                    <SortableContext 
                      items={section.materials.map(m => m.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      <div className="space-y-4">
                        {section.materials
                          .sort((a, b) => a.orderIndex - b.orderIndex)
                          .map((material, materialIndex) => (
                            <SortableMaterial
                              key={material.id}
                              material={material}
                              index={materialIndex}
                              sectionId={section.id}
                            />
                        ))}
                      </div>
                    </SortableContext>
                  </div>
                ) : (
                  <div className="mt-4">
                    <EmptyDropZone
                      id={`section-${section.id}-empty`}
                      type="section"
                      parentId={section.id}
                      accepts={['material']}
                      className="relative"
                    >
                      <div className="text-center py-6 border border-dashed border-muted-foreground/25 rounded-lg bg-muted/20">
                        <Upload className="h-6 w-6 text-muted-foreground mx-auto mb-2" />
                        <p className="text-xs text-muted-foreground mb-2">No materials in this section yet</p>
                        <p className="text-xs text-muted-foreground/70 mb-3">Drag materials here or upload new ones</p>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setShowAddMaterial(section.id)}
                        >
                          <Plus className="h-3 w-3 mr-1" />
                          Add Material
                        </Button>
                      </div>
                    </EmptyDropZone>
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Badge variant="outline" className="text-xs">
                {section.materials?.length || 0} {(section.materials?.length || 0) === 1 ? 'material' : 'materials'}
              </Badge>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAddMaterial(section.id)}
                className="text-xs"
                disabled={isProcessingDrop}
              >
                <Upload className="h-3 w-3 mr-1" />
                Add Material
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setEditingSection(section)}
                disabled={isProcessingDrop}
              >
                <Settings className="h-3 w-3" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeletingItem({ type: 'section', id: section.id, title: section.title })}
                className="text-destructive hover:text-destructive/80"
                disabled={isProcessingDrop}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
              </div>
          </SectionHeaderDropZone>
        </CardContent>
      </Card>
    )
  }

  // Sortable material component
  const SortableMaterial = ({ material, index, sectionId }: { material: Material; index: number; sectionId: string }) => {
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging
    } = useSortable({
      id: material.id,
      data: {
        type: 'material',
        id: material.id,
        title: material.title || material.fileName || 'Untitled Material',
        orderIndex: index,
        parentId: sectionId
      } as DragDropItem
    })

    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
      opacity: isDragging ? 0.5 : 1
    }

    return (
      <div ref={setNodeRef} style={style} className="relative group">
        <div className="flex items-start space-x-3">
          <div className="flex items-center space-x-2 pt-2 flex-shrink-0">
            <button
              {...attributes}
              {...listeners}
              className={`p-1 rounded transition-colors opacity-0 group-hover:opacity-100 ${
                isProcessingDrop 
                  ? 'cursor-not-allowed' 
                  : 'cursor-grab hover:cursor-grabbing active:cursor-grabbing hover:bg-gray-100'
              }`}
              disabled={isProcessingDrop}
            >
              <GripVertical className="h-3 w-3 text-muted-foreground" />
            </button>
            <span className="text-xs font-medium text-muted-foreground min-w-[16px] bg-gray-100 rounded px-1.5 py-0.5">
              {index + 1}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            {/* Material Title and Status */}
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-2">
                <span className="font-medium text-sm truncate">
                  {material.title || material.fileName || 'Untitled Material'}
                </span>
                {!material.isUploadComplete && (
                  <Badge variant="secondary" className="text-xs">Uploading</Badge>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeletingItem({ type: 'material', id: material.id, title: material.title || material.fileName || 'Material' })}
                className="text-destructive hover:text-destructive/80 h-6 w-6 p-0 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                disabled={isProcessingDrop}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
            
            {/* Material Description */}
            {material.descriptionRich && (
              <div 
                className="text-xs text-muted-foreground prose prose-xs max-w-none mb-2"
                dangerouslySetInnerHTML={{ 
                  __html: DOMPurify.sanitize(material.descriptionRich, {
                    ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'u'],
                    ALLOWED_ATTR: []
                  })
                }}
              />
            )}
            
            {/* Material Preview */}
            {material.isUploadComplete && (
              <MaterialPreview 
                material={material} 
                className="border-l-4 border-l-blue-200"
                compact={true}
              />
            )}
            
            {/* Upload Progress for Incomplete Materials */}
            {!material.isUploadComplete && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <div className="flex items-center space-x-2">
                  <span className="text-sm">{getMaterialTypeIcon(material.type)}</span>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-yellow-800">Upload in Progress</p>
                    <p className="text-xs text-yellow-600">Material will be available once upload completes</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        {[1, 2].map(i => (
          <Card key={i} className="glass-panel bg-stone-50 border-gray-200">
            <CardContent className="p-6">
              <div className="space-y-4">
                <div className="h-6 bg-gray-200 rounded animate-pulse" />
                <div className="h-4 bg-gray-200 rounded animate-pulse w-2/3" />
                <div className="h-20 bg-gray-200 rounded animate-pulse" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Course Curriculum</h3>
          <p className="text-sm text-muted-foreground">
            Organize learning materials into curricula and sections
          </p>
        </div>
        <Button 
          onClick={() => setShowAddCurriculum(true)}
          className="bg-primary hover:bg-primary/90"
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Curriculum
        </Button>
      </div>

      {/* Curricula List with Drag and Drop */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        {curricula.length === 0 ? (
          <Card className="glass-panel bg-stone-50 border-gray-200 border-dashed border-2">
            <CardContent className="p-12 text-center">
              <FolderOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-xl font-semibold mb-2">No Curricula Yet</h3>
              <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                Create your first curriculum to start organizing learning materials into structured sections.
              </p>
              <Button 
                onClick={() => setShowAddCurriculum(true)}
                className="bg-primary hover:bg-primary/90"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Your First Curriculum
              </Button>
            </CardContent>
          </Card>
        ) : (
          <SortableContext 
            items={curricula.map(c => c.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-4">
              {curricula.map((curriculum, index) => (
                <SortableCurriculum
                  key={curriculum.id}
                  curriculum={curriculum}
                  index={index}
                />
              ))}
            </div>
          </SortableContext>
        )}

        {/* Drag Overlay for visual feedback */}
        <DragOverlay>
          {activeId && draggedItem ? (
            <Card className="glass-panel bg-stone-50 border-gray-200 rotate-3 scale-105 shadow-lg">
              <CardContent className="p-4">
                <div className="flex items-center space-x-2">
                  <GripVertical className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium">
                    {draggedItem.title}
                  </span>
                  <Badge variant="outline" className="text-xs">
                    {draggedItem.type}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Dialogs */}
      <AddCurriculumDialog
        open={showAddCurriculum}
        onOpenChange={setShowAddCurriculum}
        courseId={course.id}
        onCurriculumCreated={handleCurriculumCreated}
      />

      {showAddSection && (
        <AddSectionDialog
          open={true}
          onOpenChange={() => setShowAddSection(null)}
          curriculumId={showAddSection}
          onSectionCreated={(section) => handleSectionCreated(section, showAddSection)}
        />
      )}

      {showAddMaterial && (
        <AddMaterialDialog
          open={true}
          onOpenChange={() => setShowAddMaterial(null)}
          sectionId={showAddMaterial}
          onMaterialCreated={(material) => handleMaterialCreated(material, showAddMaterial)}
        />
      )}

      {editingCurriculum && (
        <EditCurriculumDialog
          open={true}
          onOpenChange={() => setEditingCurriculum(null)}
          curriculum={editingCurriculum}
          onCurriculumUpdated={handleCurriculumUpdated}
        />
      )}

      {editingSection && (
        <EditSectionDialog
          open={true}
          onOpenChange={() => setEditingSection(null)}
          section={editingSection}
          onSectionUpdated={handleSectionUpdated}
        />
      )}

      {deletingItem && (
        <DeleteConfirmationDialog
          open={true}
          onOpenChange={() => setDeletingItem(null)}
          title={`Delete ${deletingItem.type.charAt(0).toUpperCase() + deletingItem.type.slice(1)}`}
          description={`Are you sure you want to delete this ${deletingItem.type}?`}
          itemName={deletingItem.title}
          onConfirm={async () => {
            await handleDelete()
          }}
        />
      )}
    </div>
  )
}