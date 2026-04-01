'use client'

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  createColumnHelper,
  ColumnDef,
  flexRender,
  Row
} from '@tanstack/react-table'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { 
  Plus, 
  GripVertical,
  ChevronDown,
  ChevronRight,
  Trash2,
  Save,
  X,
  Upload,
  FileText,
  Video,
  Link,
  Calendar,
  Clock,
  User,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Edit,
  Eye,
  Music,
  Image,
  Globe,
  Youtube
} from 'lucide-react'
import { toast } from 'sonner'
import { 
  Course, 
  Curriculum, 
  Section, 
  Material, 
  MaterialType,
  ItemType,
  SourceKind,
  CreateCurriculumDto,
  UpdateCurriculumDto,
  CreateSectionDto,
  UpdateSectionDto,
  CreateMaterialDto,
  UpdateMaterialDto,
  apiClient 
} from '@/lib/api-client'
import {
  DndContext,
  DragEndEvent,
  DragStartEvent,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter
} from '@dnd-kit/core'
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { useDropzone } from 'react-dropzone'
import { EditCurriculumDialog } from './dialogs/edit-curriculum-dialog'
import { EditSectionDialog } from './dialogs/edit-section-dialog'
import { EditMaterialDialog } from './dialogs/edit-material-dialog'
import { ReplaceMaterialDialog } from './dialogs/replace-material-dialog'
import { DeleteConfirmationDialog } from './dialogs/delete-confirmation-dialog'
import { AddMaterialDialog } from './dialogs/add-material-dialog'
import { MaterialPreview } from './components/material-previews'
import { 
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'

interface CurriculumGridProps {
  course: Course
  onUpdate: (course: Course) => void
  onRefresh: () => void
}

interface EditingState {
  type: 'curriculum' | 'section' | 'material'
  id: string | null
  field?: string
}

interface NewRowState {
  type: 'curriculum' | 'section' | 'material'
  parentId?: string
}

interface ValidationErrors {
  [key: string]: string
}

// Generate alphanumeric ID for UI
const generateTopicId = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  let result = ''
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return `T${result}`
}

const generateLessonId = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  let result = ''
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return `L${result}`
}

// ID Validation
const ALPHANUMERIC_ID_REGEX = /^[A-Za-z0-9-_]+$/
const validateAlphanumericId = (id: string): { isValid: boolean; error?: string } => {
  if (!id.trim()) {
    return { isValid: true } // Empty is valid, will auto-generate
  }
  if (id.length < 2 || id.length > 20) {
    return { isValid: false, error: 'ID must be 2-20 characters' }
  }
  if (!ALPHANUMERIC_ID_REGEX.test(id)) {
    return { isValid: false, error: 'ID must contain only letters, numbers, hyphens, and underscores' }
  }
  return { isValid: true }
}

// Utility functions - moved to module level for shared access
const validateCompletionPercentage = (materials: Material[]): { isValid: boolean; total: number } => {
  const total = materials.reduce((sum, m) => sum + (m.completionPercent || 0), 0)
  return { isValid: total <= 100, total }
}

const formatDuration = (minutes: number): string => {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hours > 0) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
  }
  return `${mins}m`
}

// Constants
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

// Sortable Grip Component
interface SortableGripProps {
  id: string
}

function SortableGrip({ id }: SortableGripProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useSortable({ id })
  
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className={`cursor-grab active:cursor-grabbing ${isDragging ? 'opacity-50' : ''}`}
    >
      <GripVertical className="h-4 w-4 text-muted-foreground" />
    </div>
  )
}

export function CurriculumGrid({ course, onUpdate, onRefresh }: CurriculumGridProps) {
  const [curricula, setCurricula] = useState<Curriculum[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null)
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null)
  const [expandedLessons, setExpandedLessons] = useState<Set<string>>(new Set())
  const [editingState, setEditingState] = useState<EditingState>({ type: 'curriculum', id: null })
  const [newRowState, setNewRowState] = useState<NewRowState | null>(null)
  const [draggedId, setDraggedId] = useState<string | null>(null)
  const [isProcessingDrop, setIsProcessingDrop] = useState(false)
  
  // Add AbortController for request cancellation
  const abortControllerRef = useRef<AbortController | null>(null)
  
  // Completion percentage validation utility
  const validateSectionCompletionTotal = (sectionId: string, newMaterials?: Material[], newMaterialData?: { completionPercent: number }): { isValid: boolean; currentTotal: number; error?: string } => {
    const section = curricula.find(c => c.sections?.some(s => s.id === sectionId))?.sections?.find(s => s.id === sectionId)
    if (!section) return { isValid: true, currentTotal: 0 }
    
    const materials = newMaterials || section.materials || []
    const total = materials.reduce((sum, material) => sum + (material.completionPercent || 0), 0) + (newMaterialData?.completionPercent || 0)
    
    if (total > 100) {
      return {
        isValid: false,
        currentTotal: total,
        error: `Lesson completion percentages cannot exceed 100%. Current total would be ${total}%`
      }
    }
    
    return { isValid: true, currentTotal: total }
  }
  
  // Dialog states  
  const [editCurriculumDialog, setEditCurriculumDialog] = useState<{ open: boolean; curriculum: Curriculum | null }>({ open: false, curriculum: null })
  const [editSectionDialog, setEditSectionDialog] = useState<{ open: boolean; section: Section | null }>({ open: false, section: null })
  const [editMaterialDialog, setEditMaterialDialog] = useState<{ open: boolean; material: Material | null }>({ open: false, material: null })
  const [replaceMaterialDialog, setReplaceMaterialDialog] = useState<{ open: boolean; material: Material | null }>({ open: false, material: null })
  const [addMaterialDialog, setAddMaterialDialog] = useState<{ open: boolean; sectionId: string | null }>({ open: false, sectionId: null })
  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; type: string; id: string; name: string; onConfirm: () => Promise<void> }>({ 
    open: false, type: '', id: '', name: '', onConfirm: async () => {} 
  })

  // Sheet states for improved UX (drawer panels instead of modals)
  const [quickAddSheet, setQuickAddSheet] = useState<{ open: boolean; type: 'topic' | 'lesson' | 'material'; parentId?: string }>({ 
    open: false, type: 'topic' 
  })
  const [validationSheet, setValidationSheet] = useState<{ open: boolean; lessonId: string | null }>({ 
    open: false, lessonId: null 
  })

  // Configure drag and drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 }
    }),
    useSensor(KeyboardSensor)
  )

  const topicSortableItems = useMemo(() => {
    const ids = curricula.map(c => `curriculum-${c.id}`)
    if (newRowState?.type === 'curriculum') {
      return ['curriculum-new', ...ids]
    }
    return ids
  }, [curricula, newRowState])

  // Fetch curricula data with AbortController for cancellation
  useEffect(() => {
    const fetchCurricula = async () => {
      // Cancel any previous request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
      
      // Create new AbortController for this request
      abortControllerRef.current = new AbortController()
      const signal = abortControllerRef.current.signal
      
      setIsLoading(true)
      try {
        const data = await apiClient.getCurricula(course.id, true) // Include hierarchy
        // Check if request was aborted
        if (!signal.aborted) {
          setCurricula(data)
        }
      } catch (error) {
        // Only handle non-abort errors
        if (!signal.aborted) {
          console.error('Failed to fetch curricula:', error)
          toast.error('Failed to load curricula')
          setCurricula([])
        }
      } finally {
        // Only update loading state if not aborted
        if (!signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    if (course.id) {
      fetchCurricula()
    }
    
    // Cleanup function to cancel any pending request
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
    }
  }, [course.id])

  // CRITICAL FIX: Clear all expanded state when topic changes to prevent hanging
  useEffect(() => {
    // Clear all expanded lessons when switching topics
    setExpandedLessons(new Set())
    // Clear selected lesson to prevent rendering materials from previous topic
    setSelectedLessonId(null)
    // Clear any editing states to prevent conflicts
    setEditingState({ type: 'curriculum', id: null })
    // Clear new row states
    setNewRowState(null)
  }, [selectedTopicId])

  // Helper functions
  const getSelectedTopic = (): Curriculum | undefined => {
    return curricula.find(c => c.id === selectedTopicId)
  }

  const getSelectedLesson = (): Section | undefined => {
    const topic = getSelectedTopic()
    return topic?.sections?.find(s => s.id === selectedLessonId)
  }

  // Helper to recalculate and update topic duration based on lessons
  const recalculateTopicDuration = async (curriculumId: string, updatedSections?: Section[]) => {
    try {
      // Use provided sections or fetch from current state
      const sections = updatedSections || curricula.find(c => c.id === curriculumId)?.sections || []
      const totalDuration = sections.reduce((sum, section) => sum + (section.duration || 0), 0)
      
      // Update the topic duration in the backend
      await apiClient.updateCurriculum(curriculumId, { duration: totalDuration })
      
      // Update local state
      setCurricula(prev => prev.map(c => 
        c.id === curriculumId ? { ...c, duration: totalDuration } : c
      ))
    } catch (error) {
      console.error('Failed to recalculate topic duration:', error)
    }
  }

  // CRUD Operations
  const handleCreateCurriculum = async (data: Partial<CreateCurriculumDto>) => {
    try {
      const createData: CreateCurriculumDto = {
        title: data.title || 'New Topic',
        description: data.description || '',
        day: data.day || 1,
        duration: 0, // Duration will be auto-calculated from lessons
        isPublished: false,
      }
      
      const newCurriculum = await apiClient.createCurriculum(course.id, createData)
      setCurricula(prev => [...prev, newCurriculum])
      setNewRowState(null)
      toast.success('Topic created successfully')
    } catch (error) {
      console.error('Failed to create curriculum:', error)
      toast.error('Failed to create topic')
    }
  }

  const handleUpdateCurriculum = async (id: string, data: Partial<UpdateCurriculumDto>) => {
    try {
      const updatedCurriculum = await apiClient.updateCurriculum(id, data)
      
      // Calculate duration from sections if available (lesson-first approach)
      if (updatedCurriculum.sections && updatedCurriculum.sections.length > 0) {
        const calculatedDuration = updatedCurriculum.sections.reduce((sum, section) => sum + (section.duration || 0), 0)
        updatedCurriculum.duration = calculatedDuration
      }
      
      setCurricula(prev => prev.map(c => c.id === id ? updatedCurriculum : c))
      setEditingState({ type: 'curriculum', id: null })
      toast.success('Topic updated successfully')
    } catch (error) {
      console.error('Failed to update curriculum:', error)
      toast.error('Failed to update topic')
    }
  }

  const handleDeleteCurriculum = async (id: string) => {
    try {
      await apiClient.deleteCurriculum(id)
      setCurricula(prev => prev.filter(c => c.id !== id))
      if (selectedTopicId === id) {
        setSelectedTopicId(null)
        setSelectedLessonId(null)
      }
      toast.success('Topic deleted successfully')
    } catch (error) {
      console.error('Failed to delete curriculum:', error)
      toast.error('Failed to delete topic')
    }
  }

  const handleCreateSection = useCallback(async (curriculumId: string, data: Partial<CreateSectionDto>) => {
    try {
      const createData: CreateSectionDto = {
        title: data.title || 'New Lesson',
        descriptionRich: data.descriptionRich || '',
        day: data.day || 1,
        duration: data.duration || 30, // Default to 30 minutes
        isPublished: false,
      }
      
      const newSection = await apiClient.createSection(curriculumId, createData)
      
      // Get current sections and add the new one
      const curriculum = curricula.find(c => c.id === curriculumId)
      const updatedSections = [...(curriculum?.sections || []), newSection]
      
      setCurricula(prev => prev.map(c => 
        c.id === curriculumId 
          ? { ...c, sections: updatedSections }
          : c
      ))
      setNewRowState(null)
      
      // Recalculate topic duration with the updated sections
      await recalculateTopicDuration(curriculumId, updatedSections)
      
      toast.success('Lesson created successfully')
    } catch (error) {
      console.error('Failed to create section:', error)
      toast.error('Failed to create lesson')
    }
  }, [curricula, recalculateTopicDuration])

  const handleUpdateSection = useCallback(async (id: string, data: Partial<UpdateSectionDto>) => {
    try {
      const updatedSection = await apiClient.updateSection(id, data)
      
      // Find the curriculum ID for this section
      const curriculum = curricula.find(c => c.sections?.some(s => s.id === id))
      
      // Get updated sections with the modified section
      const updatedSections = curriculum?.sections?.map(s => s.id === id ? updatedSection : s) || []
      
      setCurricula(prev => prev.map(c => ({
        ...c,
        sections: c.sections?.map(s => s.id === id ? updatedSection : s) || []
      })))
      setEditingState({ type: 'section', id: null })
      
      // Recalculate topic duration if duration was updated
      if (curriculum?.id && data.duration !== undefined) {
        await recalculateTopicDuration(curriculum.id, updatedSections)
      }
      
      toast.success('Lesson updated successfully')
    } catch (error) {
      console.error('Failed to update section:', error)
      toast.error('Failed to update lesson')
    }
  }, [curricula, recalculateTopicDuration])

  const handleDeleteSection = useCallback(async (id: string) => {
    try {
      // Find the curriculum ID for this section before deleting
      const curriculum = curricula.find(c => c.sections?.some(s => s.id === id))
      
      // Get updated sections without the deleted one
      const updatedSections = curriculum?.sections?.filter(s => s.id !== id) || []
      
      await apiClient.deleteSection(id)
      setCurricula(prev => prev.map(c => ({
        ...c,
        sections: c.sections?.filter(s => s.id !== id) || []
      })))
      if (selectedLessonId === id) {
        setSelectedLessonId(null)
      }
      
      // Recalculate topic duration with the updated sections (without deleted lesson)
      if (curriculum?.id) {
        await recalculateTopicDuration(curriculum.id, updatedSections)
      }
      
      toast.success('Lesson deleted successfully')
    } catch (error) {
      console.error('Failed to delete section:', error)
      toast.error('Failed to delete lesson')
    }
  }, [curricula, selectedLessonId, recalculateTopicDuration])

  const handleCreateMaterial = useCallback(async (sectionId: string, data: Partial<CreateMaterialDto>) => {
    try {
      const createData: CreateMaterialDto = {
        title: data.title || 'New Material',
        type: data.type || MaterialType.PDF,
        itemType: data.itemType || ItemType.STUDY_MATERIAL,
        sourceKind: data.sourceKind || SourceKind.FILE,
        trainerOrAssessorRequired: data.trainerOrAssessorRequired || false,
        completionPercent: data.completionPercent || 10
      }
      
      // Validate completion percentage total
      const validation = validateSectionCompletionTotal(sectionId, undefined, { completionPercent: createData.completionPercent || 0 })
      if (!validation.isValid) {
        toast.error(validation.error || 'Completion percentage validation failed')
        return
      }
      
      const newMaterial = await apiClient.createMaterial(sectionId, createData)
      setCurricula(prev => prev.map(c => ({
        ...c,
        sections: c.sections?.map(s => 
          s.id === sectionId 
            ? { ...s, materials: [...(s.materials || []), newMaterial] }
            : s
        ) || []
      })))
      toast.success('Material created successfully')
    } catch (error) {
      console.error('Failed to create material:', error)
      toast.error('Failed to create material')
    }
  }, [validateSectionCompletionTotal])

  const handleUpdateMaterial = useCallback(async (id: string, data: Partial<UpdateMaterialDto>) => {
    try {
      // Find the current material and its section for validation
      const currentMaterial = curricula.find(c => c.sections?.some(s => s.materials?.some(m => m.id === id)))?.sections?.find(s => s.materials?.some(m => m.id === id))?.materials?.find(m => m.id === id)
      const sectionId = curricula.find(c => c.sections?.some(s => s.materials?.some(m => m.id === id)))?.sections?.find(s => s.materials?.some(m => m.id === id))?.id
      
      // Validate completion percentage if being updated
      if (data.completionPercent !== undefined && sectionId && currentMaterial) {
        const section = curricula.find(c => c.sections?.some(s => s.id === sectionId))?.sections?.find(s => s.id === sectionId)
        if (section) {
          const otherMaterials = section.materials?.filter(m => m.id !== id) || []
          const totalWithUpdate = otherMaterials.reduce((sum, m) => sum + (m.completionPercent || 0), 0) + data.completionPercent
          
          if (totalWithUpdate > 100) {
            toast.error(`Lesson completion percentages cannot exceed 100%. Current total would be ${totalWithUpdate}%`)
            return
          }
        }
      }
      
      const updatedMaterial = await apiClient.updateMaterial(id, data)
      setCurricula(prev => prev.map(c => ({
        ...c,
        sections: c.sections?.map(s => ({
          ...s,
          materials: s.materials?.map(m => m.id === id ? updatedMaterial : m) || []
        })) || []
      })))
      toast.success('Material updated successfully')
    } catch (error) {
      console.error('Failed to update material:', error)
      toast.error('Failed to update material')
    }
  }, [curricula])

  const handleDeleteMaterial = useCallback(async (id: string) => {
    try {
      await apiClient.deleteMaterial(id)
      setCurricula(prev => prev.map(c => ({
        ...c,
        sections: c.sections?.map(s => ({
          ...s,
          materials: s.materials?.filter(m => m.id !== id) || []
        })) || []
      })))
      toast.success('Material deleted successfully')
    } catch (error) {
      console.error('Failed to delete material:', error)
      toast.error('Failed to delete material')
    }
  }, [])

  // Drag and drop handlers with API persistence
  const handleDragStart = (event: DragStartEvent) => {
    setDraggedId(event.active.id as string)
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    setDraggedId(null)

    if (!over || active.id === over.id || isProcessingDrop) {
      return
    }

    setIsProcessingDrop(true)

    try {
      // Handle curriculum reordering
      if (active.id.toString().startsWith('curriculum-')) {
        const activeIndex = curricula.findIndex(c => `curriculum-${c.id}` === active.id)
        const overIndex = curricula.findIndex(c => `curriculum-${c.id}` === over.id)
        
        if (activeIndex !== -1 && overIndex !== -1) {
          const newCurricula = arrayMove(curricula, activeIndex, overIndex)
          setCurricula(newCurricula)
          
          // Persist reordering via API
          const idsInOrder = newCurricula.map(c => c.id)
          await apiClient.reorderTopics(course.id, idsInOrder)
          toast.success('Topics reordered successfully')
        }
      }
      // Handle section reordering
      else if (active.id.toString().startsWith('section-') && selectedTopicId) {
        const topic = getSelectedTopic()
        if (topic?.sections) {
          const activeIndex = topic.sections.findIndex(s => `section-${s.id}` === active.id)
          const overIndex = topic.sections.findIndex(s => `section-${s.id}` === over.id)
          
          if (activeIndex !== -1 && overIndex !== -1) {
            const newSections = arrayMove(topic.sections, activeIndex, overIndex)
            setCurricula(prev => prev.map(c => 
              c.id === selectedTopicId ? { ...c, sections: newSections } : c
            ))
            
            // Persist reordering via API
            const idsInOrder = newSections.map(s => s.id)
            await apiClient.reorderLessons(selectedTopicId, idsInOrder)
            toast.success('Lessons reordered successfully')
          }
        }
      }
      // Handle material reordering
      else if (active.id.toString().startsWith('material-') && selectedLessonId) {
        const lesson = getSelectedLesson()
        if (lesson?.materials) {
          const activeIndex = lesson.materials.findIndex(m => `material-${m.id}` === active.id)
          const overIndex = lesson.materials.findIndex(m => `material-${m.id}` === over.id)
          
          if (activeIndex !== -1 && overIndex !== -1) {
            const newMaterials = arrayMove(lesson.materials, activeIndex, overIndex)
            setCurricula(prev => prev.map(c => ({
              ...c,
              sections: c.sections?.map(s => 
                s.id === selectedLessonId ? { ...s, materials: newMaterials } : s
              )
            })))
            
            // Persist reordering via API
            const idsInOrder = newMaterials.map(m => m.id)
            await apiClient.reorderMaterials(selectedLessonId, idsInOrder)
            toast.success('Materials reordered successfully')
          }
        }
      }
    } catch (error) {
      console.error('Failed to reorder items:', error)
      toast.error('Failed to reorder items')
      // Revert optimistic update
      onRefresh()
    } finally {
      setIsProcessingDrop(false)
    }
  }

  // Column definitions for Topics Grid
  const topicsColumns = useMemo<ColumnDef<Curriculum>[]>(() => [
    {
      id: 'drag',
      header: '',
      size: 40,
      cell: ({ row }) => {
        return <SortableGrip id={`curriculum-${row.original.id}`} />
      }
    },
    {
      accessorKey: 'day',
      header: 'Day',
      size: 80,
      cell: ({ row, getValue }) => {
        const isEditing = editingState.type === 'curriculum' && editingState.id === row.original.id && editingState.field === 'day'
        const value = getValue() as number
        
        if (isEditing) {
          return (
            <Input
              type="number"
              min="1"
              max="365"
              defaultValue={value}
              className="w-full"
              onBlur={(e) => {
                handleUpdateCurriculum(row.original.id, { day: parseInt(e.target.value) || 1 })
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleUpdateCurriculum(row.original.id, { day: parseInt((e.target as HTMLInputElement).value) || 1 })
                } else if (e.key === 'Escape') {
                  setEditingState({ type: 'curriculum', id: null })
                }
              }}
              autoFocus
            />
          )
        }
        
        return (
          <div
            className="cursor-pointer hover:bg-muted/20 p-1 rounded"
            onClick={() => setEditingState({ type: 'curriculum', id: row.original.id, field: 'day' })}
          >
            {value}
          </div>
        )
      }
    },
    {
      accessorKey: 'duration',
      header: 'Duration',
      size: 100,
      cell: ({ row, getValue }) => {
        // Auto-calculate duration from sum of all lesson durations
        const sections = row.original.sections || []
        const totalDuration = sections.reduce((sum, section) => sum + (section.duration || 0), 0)
        
        return (
          <div className="text-sm text-muted-foreground" title="Auto-calculated from lesson durations">
            {formatDuration(totalDuration)}
          </div>
        )
      }
    },
    {
      id: 'topicId',
      header: 'Topic ID',
      size: 120,
      cell: ({ row }) => (
        <Badge variant="outline" className="font-mono text-xs">
          {row.original.id.substring(0, 8).toUpperCase() || 'AUTO'}
        </Badge>
      )
    },
    {
      accessorKey: 'title',
      header: 'Topic',
      cell: ({ row, getValue }) => {
        const isEditing = editingState.type === 'curriculum' && editingState.id === row.original.id && editingState.field === 'title'
        const value = getValue() as string
        
        if (isEditing) {
          return (
            <Input
              defaultValue={value}
              className="w-full"
              onBlur={(e) => {
                handleUpdateCurriculum(row.original.id, { title: e.target.value })
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleUpdateCurriculum(row.original.id, { title: (e.target as HTMLInputElement).value })
                } else if (e.key === 'Escape') {
                  setEditingState({ type: 'curriculum', id: null })
                }
              }}
              autoFocus
            />
          )
        }
        
        return (
          <div
            className="cursor-pointer hover:bg-muted/20 p-1 rounded font-medium"
            onClick={() => setEditingState({ type: 'curriculum', id: row.original.id, field: 'title' })}
          >
            {value}
          </div>
        )
      }
    },
    {
      accessorKey: 'description',
      header: 'Description',
      cell: ({ row, getValue }) => {
        const isEditing = editingState.type === 'curriculum' && editingState.id === row.original.id && editingState.field === 'description'
        const value = getValue() as string
        
        if (isEditing) {
          return (
            <Textarea
              defaultValue={value}
              className="w-full min-h-[80px]"
              onBlur={(e) => {
                handleUpdateCurriculum(row.original.id, { description: e.target.value })
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && e.ctrlKey) {
                  handleUpdateCurriculum(row.original.id, { description: (e.target as HTMLTextAreaElement).value })
                } else if (e.key === 'Escape') {
                  setEditingState({ type: 'curriculum', id: null })
                }
              }}
              autoFocus
            />
          )
        }
        
        return (
          <div
            className="cursor-pointer hover:bg-muted/20 p-1 rounded text-sm text-muted-foreground max-w-xs truncate"
            onClick={() => setEditingState({ type: 'curriculum', id: row.original.id, field: 'description' })}
          >
            {value || 'Click to add description...'}
          </div>
        )
      }
    },
    {
      id: 'actions',
      header: 'Actions',
      size: 200,
      cell: ({ row }) => {
        const isSelected = selectedTopicId === row.original.id
        const hasLessons = row.original.sections && row.original.sections.length > 0
        
        return (
          <div className="flex items-center space-x-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (isSelected) {
                  setSelectedTopicId(null)
                  setSelectedLessonId(null)
                } else {
                  setSelectedTopicId(row.original.id)
                  setSelectedLessonId(null)
                }
              }}
              title={isSelected ? "Close lessons" : "Open lessons"}
            >
              {isSelected ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditCurriculumDialog({ open: true, curriculum: row.original })}
              title="Edit topic"
            >
              <Edit className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDeleteDialog({
                open: true,
                type: 'topic',
                id: row.original.id,
                name: row.original.title,
                onConfirm: async () => handleDeleteCurriculum(row.original.id)
              })}
              className="text-destructive hover:text-destructive"
              title="Delete topic"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        )
      }
    }
  ], [editingState, selectedTopicId])

  const topicsTable = useReactTable({
    data: curricula,
    columns: topicsColumns,
    getCoreRowModel: getCoreRowModel(),
  })

  // Loading skeleton
  if (isLoading) {
    return (
      <Card className="glass-panel">
        <CardHeader>
          <CardTitle>Course Curriculum</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center space-x-4">
                <Skeleton className="h-4 w-8" />
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="h-4 w-32" />
                <div className="flex space-x-1">
                  <Skeleton className="h-8 w-8" />
                  <Skeleton className="h-8 w-8" />
                  <Skeleton className="h-8 w-8" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        {/* Topics Grid (Level 1) */}
        <Card className="glass-panel">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-xl font-semibold">Course Topics</CardTitle>
              <Button
                variant="outline"
                onClick={() => setNewRowState({ type: 'curriculum' })}
                className="flex items-center space-x-2"
              >
                <Plus className="h-4 w-4" />
                <span>New Topic</span>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
        <SortableContext
          items={topicSortableItems}
          strategy={verticalListSortingStrategy}
        >
              <div className="border rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      {topicsTable.getHeaderGroups().map(headerGroup => (
                        <tr key={headerGroup.id} className="border-b bg-muted/20">
                          {headerGroup.headers.map(header => (
                            <th
                              key={header.id}
                              className="px-4 py-3 text-left text-sm font-medium text-muted-foreground"
                              style={{ width: header.getSize() }}
                            >
                              {flexRender(header.column.columnDef.header, header.getContext())}
                            </th>
                          ))}
                        </tr>
                      ))}
                    </thead>
                    <tbody>
                      {/* New topic row */}
                      {newRowState?.type === 'curriculum' && (
                        <NewTopicRow 
                          onSave={handleCreateCurriculum} 
                          onCancel={() => setNewRowState(null)} 
                        />
                      )}
                      {/* Data rows */}
                      {topicsTable.getRowModel().rows.map(row => (
                        <tr
                          key={row.id}
                          className={`border-b hover:bg-muted/10 ${
                            selectedTopicId === row.original.id ? 'bg-primary/5' : ''
                          }`}
                        >
                          {row.getVisibleCells().map(cell => (
                            <td key={cell.id} className="px-4 py-3">
                              {flexRender(cell.column.columnDef.cell, cell.getContext())}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {curricula.length === 0 && newRowState?.type !== 'curriculum' && (
                  <div className="text-center py-12 text-muted-foreground">
                    <p>No topics created yet. Click "New Topic" to get started.</p>
                  </div>
                )}
              </div>
            </SortableContext>
          </CardContent>
        </Card>

        {/* Lessons Grid (Level 2) - CRITICAL: React key forces unmount on topic change */}
        {selectedTopicId && getSelectedTopic() && (
          <LessonsGrid
            key={`lessons-${selectedTopicId}`}
            topic={getSelectedTopic()!}
            selectedLessonId={selectedLessonId}
            setSelectedLessonId={setSelectedLessonId}
            expandedLessons={expandedLessons}
            setExpandedLessons={setExpandedLessons}
            editingState={editingState}
            setEditingState={setEditingState}
            newRowState={newRowState}
            setNewRowState={setNewRowState}
            onCreateSection={handleCreateSection}
            onUpdateSection={handleUpdateSection}
            onDeleteSection={handleDeleteSection}
            onCreateMaterial={handleCreateMaterial}
            onUpdateMaterial={handleUpdateMaterial}
            onDeleteMaterial={handleDeleteMaterial}
            isProcessingDrop={isProcessingDrop}
            setEditSectionDialog={setEditSectionDialog}
            setEditMaterialDialog={setEditMaterialDialog}
            setReplaceMaterialDialog={setReplaceMaterialDialog}
            setAddMaterialDialog={setAddMaterialDialog}
            setDeleteDialog={setDeleteDialog}
          />
        )}

        {/* Materials Grid (Level 3) - CRITICAL: React key forces unmount on topic/lesson change */}
        {selectedTopicId && selectedLessonId && getSelectedLesson() && (
          <MaterialsGrid
            key={`materials-${selectedTopicId}-${selectedLessonId}`}
            lesson={getSelectedLesson()!}
            editingState={editingState}
            setEditingState={setEditingState}
            newRowState={newRowState}
            setNewRowState={setNewRowState}
            onCreateMaterial={handleCreateMaterial}
            onUpdateMaterial={handleUpdateMaterial}
            onDeleteMaterial={handleDeleteMaterial}
            setEditMaterialDialog={setEditMaterialDialog}
            setReplaceMaterialDialog={setReplaceMaterialDialog}
            setAddMaterialDialog={setAddMaterialDialog}
            setDeleteDialog={setDeleteDialog}
          />
        )}
      </DndContext>

      {/* Dialogs */}
      <EditCurriculumDialog
        open={editCurriculumDialog.open}
        onOpenChange={(open) => setEditCurriculumDialog({ open, curriculum: null })}
        curriculum={editCurriculumDialog.curriculum!}
        onCurriculumUpdated={(curriculum) => {
          setCurricula(prev => prev.map(c => c.id === curriculum.id ? curriculum : c))
          setEditCurriculumDialog({ open: false, curriculum: null })
        }}
      />

      <EditSectionDialog
        open={editSectionDialog.open}
        onOpenChange={(open) => setEditSectionDialog({ open, section: null })}
        section={editSectionDialog.section!}
        onSectionUpdated={(section) => {
          setCurricula(prev => prev.map(c => ({
            ...c,
            sections: c.sections?.map(s => s.id === section.id ? section : s) || []
          })))
          setEditSectionDialog({ open: false, section: null })
        }}
      />

      <EditMaterialDialog
        open={editMaterialDialog.open}
        onOpenChange={(open) => setEditMaterialDialog({ open, material: null })}
        material={editMaterialDialog.material!}
        onMaterialUpdated={(material) => {
          setCurricula(prev => prev.map(c => ({
            ...c,
            sections: c.sections?.map(s => ({
              ...s,
              materials: s.materials?.map(m => m.id === material.id ? material : m) || []
            })) || []
          })))
          setEditMaterialDialog({ open: false, material: null })
        }}
      />

      <ReplaceMaterialDialog
        open={replaceMaterialDialog.open}
        onOpenChange={(open) => setReplaceMaterialDialog({ open, material: null })}
        material={replaceMaterialDialog.material!}
        onMaterialUpdated={(material) => {
          setCurricula(prev => prev.map(c => ({
            ...c,
            sections: c.sections?.map(s => ({
              ...s,
              materials: s.materials?.map(m => m.id === material.id ? material : m) || []
            })) || []
          })))
          setReplaceMaterialDialog({ open: false, material: null })
        }}
      />

      <AddMaterialDialog
        open={addMaterialDialog.open}
        onOpenChange={(open) => setAddMaterialDialog({ open, sectionId: null })}
        sectionId={addMaterialDialog.sectionId!}
        onMaterialCreated={(material) => {
          setCurricula(prev => prev.map(c => ({
            ...c,
            sections: c.sections?.map(s => 
              s.id === material.sectionId 
                ? { ...s, materials: [...(s.materials || []), material] }
                : s
            ) || []
          })))
          setAddMaterialDialog({ open: false, sectionId: null })
        }}
      />

      <DeleteConfirmationDialog
        open={deleteDialog.open}
        onOpenChange={(open) => setDeleteDialog(prev => ({ ...prev, open }))}
        title={`Delete ${deleteDialog.type}`}
        description={`Are you sure you want to delete this ${deleteDialog.type.toLowerCase()}?`}
        itemName={deleteDialog.name}
        onConfirm={deleteDialog.onConfirm}
      />
    </div>
  )
}

// New Topic Row Component
interface NewTopicRowProps {
  onSave: (data: Partial<CreateCurriculumDto>) => void
  onCancel: () => void
}

function NewTopicRow({ onSave, onCancel }: NewTopicRowProps) {
  const [formData, setFormData] = useState<Partial<CreateCurriculumDto & { customTopicId: string }>>({
    day: 1,
    duration: 0,
    title: '',
    description: '',
    customTopicId: generateTopicId()
  })
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({})

  const handleSave = () => {
    const errors: ValidationErrors = {}
    
    if (!formData.title?.trim()) {
      errors.title = 'Topic title is required'
    }
    
    if (formData.customTopicId?.trim()) {
      const idValidation = validateAlphanumericId(formData.customTopicId)
      if (!idValidation.isValid) {
        errors.customTopicId = idValidation.error || 'Invalid ID format'
      }
    }
    
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors)
      return
    }
    
    onSave(formData)
  }

  return (
    <tr className="border-b bg-primary/5">
      <td className="px-4 py-3">
        <div className="w-6 h-6 bg-primary/20 rounded flex items-center justify-center">
          <Plus className="h-3 w-3 text-primary" />
        </div>
      </td>
      <td className="px-4 py-3">
        <Input
          type="number"
          min="1"
          max="365"
          value={formData.day || 1}
          onChange={(e) => setFormData(prev => ({ ...prev, day: parseInt(e.target.value) || 1 }))}
          className="w-full"
          placeholder="Day"
        />
      </td>
      <td className="px-4 py-3">
        <div className="text-sm text-muted-foreground" title="Auto-calculated from lesson durations">
          Auto
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="space-y-1">
          <Input
            value={formData.customTopicId || ''}
            onChange={(e) => {
              setFormData(prev => ({ ...prev, customTopicId: e.target.value }))
              if (validationErrors.customTopicId) {
                setValidationErrors(prev => ({ ...prev, customTopicId: '' }))
              }
            }}
            className={`w-full font-mono text-xs ${validationErrors.customTopicId ? 'border-destructive' : ''}`}
            placeholder="T1A, TOP-001A"
          />
          {validationErrors.customTopicId && (
            <p className="text-xs text-destructive">{validationErrors.customTopicId}</p>
          )}
        </div>
      </td>
      <td className="px-4 py-3">
        <Input
          value={formData.title || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
          className="w-full"
          placeholder="Topic title"
          autoFocus
        />
      </td>
      <td className="px-4 py-3">
        <Textarea
          value={formData.description || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
          className="w-full min-h-[60px]"
          placeholder="Description"
        />
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center space-x-2">
          <Button variant="outline" size="sm" onClick={handleSave}>
            <Save className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={onCancel}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </td>
    </tr>
  )
}

// Lessons Grid Component (Level 2)
interface LessonsGridProps {
  topic: Curriculum
  selectedLessonId: string | null
  setSelectedLessonId: (id: string | null) => void
  expandedLessons: Set<string>
  setExpandedLessons: (lessons: Set<string>) => void
  editingState: EditingState
  setEditingState: (state: EditingState) => void
  newRowState: NewRowState | null
  setNewRowState: (state: NewRowState | null) => void
  onCreateSection: (curriculumId: string, data: Partial<CreateSectionDto>) => void
  onUpdateSection: (id: string, data: Partial<UpdateSectionDto>) => void
  onDeleteSection: (id: string) => void
  onCreateMaterial: (sectionId: string, data: Partial<CreateMaterialDto>) => void
  onUpdateMaterial: (id: string, data: Partial<UpdateMaterialDto>) => void
  onDeleteMaterial: (id: string) => void
  isProcessingDrop: boolean
  setEditSectionDialog: (dialog: { open: boolean; section: Section | null }) => void
  setEditMaterialDialog: (dialog: { open: boolean; material: Material | null }) => void
  setReplaceMaterialDialog: (dialog: { open: boolean; material: Material | null }) => void
  setAddMaterialDialog: (dialog: { open: boolean; sectionId: string | null }) => void
  setDeleteDialog: (dialog: { open: boolean; type: string; id: string; name: string; onConfirm: () => Promise<void> }) => void
}

function LessonsGrid({ 
  topic, 
  selectedLessonId, 
  setSelectedLessonId,
  expandedLessons,
  setExpandedLessons,
  editingState,
  setEditingState,
  newRowState,
  setNewRowState,
  onCreateSection,
  onUpdateSection,
  onDeleteSection,
  onCreateMaterial,
  onUpdateMaterial,
  onDeleteMaterial,
  isProcessingDrop,
  setEditSectionDialog,
  setEditMaterialDialog,
  setReplaceMaterialDialog,
  setAddMaterialDialog,
  setDeleteDialog
}: LessonsGridProps) {
  const sections = topic.sections || []
  const lessonSortableItems = useMemo(() => {
    const ids = sections.map(s => `section-${s.id}`)
    if (newRowState?.type === 'section' && newRowState.parentId === topic.id) {
      return ['section-new', ...ids]
    }
    return ids
  }, [sections, newRowState, topic.id])

  // Calculate progress for each lesson
  const calculateLessonProgress = (materials: Material[]): number => {
    if (!materials || materials.length === 0) return 0
    const total = materials.reduce((sum, m) => sum + (m.completionPercent || 0), 0)
    return Math.min(total, 100) // Cap at 100%
  }

  // Lessons columns definition
  const lessonsColumns = useMemo<ColumnDef<Section>[]>(() => [
    {
      id: 'drag',
      header: '',
      size: 40,
      cell: ({ row }) => <SortableGrip id={`section-${row.original.id}`} />
    },
    {
      accessorKey: 'day',
      header: 'Day',
      size: 80,
      cell: ({ row, getValue }) => {
        const isEditing = editingState.type === 'section' && editingState.id === row.original.id && editingState.field === 'day'
        const value = getValue() as number
        
        if (isEditing) {
          return (
            <Input
              type="number"
              min="1"
              max="365"
              defaultValue={value}
              className="w-full"
              onBlur={(e) => {
                onUpdateSection(row.original.id, { day: parseInt(e.target.value) || 1 })
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onUpdateSection(row.original.id, { day: parseInt((e.target as HTMLInputElement).value) || 1 })
                } else if (e.key === 'Escape') {
                  setEditingState({ type: 'section', id: null })
                }
              }}
              autoFocus
            />
          )
        }
        
        return (
          <div
            className="cursor-pointer hover:bg-muted/20 p-1 rounded"
            onClick={() => setEditingState({ type: 'section', id: row.original.id, field: 'day' })}
          >
            {value}
          </div>
        )
      }
    },
    {
      accessorKey: 'duration',
      header: 'Duration',
      size: 100,
      cell: ({ row, getValue }) => {
        // Auto-calculate duration from sum of all material durations
        const materials = row.original.materials || []
        const totalDuration = materials.reduce((sum, material) => sum + (material.duration || 0), 0)
        
        return (
          <div className="flex items-center space-x-1 text-sm text-muted-foreground" title="Auto-calculated from material durations">
            <Clock className="h-3 w-3" />
            <span>{formatDuration(totalDuration)}</span>
          </div>
        )
      }
    },
    {
      id: 'lessonId',
      header: 'Lesson ID',
      size: 120,
      cell: ({ row }) => (
        <Badge variant="outline" className="font-mono text-xs">
          {row.original.id.substring(0, 8).toUpperCase()}
        </Badge>
      )
    },
    {
      accessorKey: 'title',
      header: 'Lesson Name',
      cell: ({ row, getValue }) => {
        const isEditing = editingState.type === 'section' && editingState.id === row.original.id && editingState.field === 'title'
        const value = getValue() as string
        
        if (isEditing) {
          return (
            <Input
              defaultValue={value}
              className="w-full"
              onBlur={(e) => {
                onUpdateSection(row.original.id, { title: e.target.value })
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onUpdateSection(row.original.id, { title: (e.target as HTMLInputElement).value })
                } else if (e.key === 'Escape') {
                  setEditingState({ type: 'section', id: null })
                }
              }}
              autoFocus
            />
          )
        }
        
        return (
          <div
            className="cursor-pointer hover:bg-muted/20 p-1 rounded font-medium"
            onClick={() => setEditingState({ type: 'section', id: row.original.id, field: 'title' })}
          >
            {value}
          </div>
        )
      }
    },
    {
      accessorKey: 'descriptionRich',
      header: 'Description',
      cell: ({ row, getValue }) => {
        const value = getValue() as string
        
        return (
          <div className="text-sm text-muted-foreground max-w-xs truncate">
            {value || 'No description'}
          </div>
        )
      }
    },
    {
      id: 'progress',
      header: 'Progress',
      size: 120,
      cell: ({ row }) => {
        const materials = row.original.materials || []
        const progress = calculateLessonProgress(materials)
        const validation = validateCompletionPercentage(materials)
        
        return (
          <div className="flex items-center space-x-2">
            <Progress value={progress} className="w-16" />
            <span className={`text-xs ${validation.isValid ? 'text-green-600' : 'text-red-600'}`}>
              {progress}%
            </span>
          </div>
        )
      }
    },
    {
      id: 'actions',
      header: 'Actions',
      size: 200,
      cell: ({ row }) => {
        const isSelected = selectedLessonId === row.original.id
        
        return (
          <div className="flex items-center space-x-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (isSelected) {
                  setSelectedLessonId(null)
                } else {
                  setSelectedLessonId(row.original.id)
                }
              }}
              title={isSelected ? "Close materials" : "Open materials"}
            >
              {isSelected ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAddMaterialDialog({ open: true, sectionId: row.original.id })}
              title="Add material"
            >
              <Plus className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditSectionDialog({ open: true, section: row.original })}
              title="Edit lesson"
            >
              <Edit className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDeleteDialog({
                open: true,
                type: 'lesson',
                id: row.original.id,
                name: row.original.title,
                onConfirm: async () => onDeleteSection(row.original.id)
              })}
              className="text-destructive hover:text-destructive"
              title="Delete lesson"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        )
      }
    }
  ], [editingState, selectedLessonId])

  const lessonsTable = useReactTable({
    data: sections,
    columns: lessonsColumns,
    getCoreRowModel: getCoreRowModel(),
  })

  return (
    <Card className="glass-panel">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold">
            Lessons for: {topic.title}
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setNewRowState({ type: 'section', parentId: topic.id })}
            className="flex items-center space-x-2"
          >
            <Plus className="h-4 w-4" />
            <span>New Lesson</span>
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <SortableContext
          items={lessonSortableItems}
          strategy={verticalListSortingStrategy}
        >
          <div className="border rounded-lg">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  {lessonsTable.getHeaderGroups().map(headerGroup => (
                    <tr key={headerGroup.id} className="border-b bg-muted/20">
                      {headerGroup.headers.map(header => (
                        <th
                          key={header.id}
                          className="px-4 py-3 text-left text-sm font-medium text-muted-foreground"
                          style={{ width: header.getSize() }}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody>
                  {/* New lesson row */}
                  {newRowState?.type === 'section' && newRowState.parentId === topic.id && (
                    <NewLessonRow 
                      onSave={(data) => onCreateSection(topic.id, data)} 
                      onCancel={() => setNewRowState(null)} 
                    />
                  )}
                  {/* Data rows */}
                  {lessonsTable.getRowModel().rows.map(row => (
                    <tr
                      key={row.id}
                      className={`border-b hover:bg-muted/10 ${
                        selectedLessonId === row.original.id ? 'bg-primary/5' : ''
                      }`}
                    >
                      {row.getVisibleCells().map(cell => (
                        <td key={cell.id} className="px-4 py-3">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {sections.length === 0 && newRowState?.type !== 'section' && (
              <div className="text-center py-12 text-muted-foreground">
                <p>No lessons created yet. Click "New Lesson" to get started.</p>
              </div>
            )}
          </div>
        </SortableContext>
      </CardContent>
    </Card>
  )
}

// New Lesson Row Component
interface NewLessonRowProps {
  onSave: (data: Partial<CreateSectionDto>) => void
  onCancel: () => void
}

function NewLessonRow({ onSave, onCancel }: NewLessonRowProps) {
  const [formData, setFormData] = useState<Partial<CreateSectionDto & { customLessonId: string }>>({
    day: 1,
    duration: 30,
    title: '',
    descriptionRich: '',
    customLessonId: generateLessonId()
  })
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({})

  const handleSave = () => {
    const errors: ValidationErrors = {}
    
    if (!formData.title?.trim()) {
      errors.title = 'Lesson title is required'
    }
    
    if (formData.customLessonId?.trim()) {
      const idValidation = validateAlphanumericId(formData.customLessonId)
      if (!idValidation.isValid) {
        errors.customLessonId = idValidation.error || 'Invalid ID format'
      }
    }
    
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors)
      return
    }
    
    onSave(formData)
  }

  return (
    <tr className="border-b bg-primary/5">
      <td className="px-4 py-3">
        <div className="w-6 h-6 bg-primary/20 rounded flex items-center justify-center">
          <Plus className="h-3 w-3 text-primary" />
        </div>
      </td>
      <td className="px-4 py-3">
        <Input
          type="number"
          min="1"
          max="365"
          value={formData.day || 1}
          onChange={(e) => setFormData(prev => ({ ...prev, day: parseInt(e.target.value) || 1 }))}
          className="w-full"
          placeholder="Day"
        />
      </td>
      <td className="px-4 py-3">
        <Input
          type="number"
          min="1"
          max="1440"
          value={formData.duration || 30}
          onChange={(e) => setFormData(prev => ({ ...prev, duration: parseInt(e.target.value) || 30 }))}
          className="w-full"
          placeholder="Minutes"
        />
      </td>
      <td className="px-4 py-3">
        <Input
          value={formData.customLessonId || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, customLessonId: e.target.value }))}
          className="w-full font-mono text-xs"
          placeholder="L1A, LESSON-001"
        />
      </td>
      <td className="px-4 py-3">
        <Input
          value={formData.title || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
          className="w-full"
          placeholder="Lesson title"
          autoFocus
        />
      </td>
      <td className="px-4 py-3">
        <Textarea
          value={formData.descriptionRich || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, descriptionRich: e.target.value }))}
          className="w-full min-h-[60px]"
          placeholder="Description"
        />
      </td>
      <td className="px-4 py-3">
        <span className="text-sm text-muted-foreground">0%</span>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center space-x-2">
          <Button variant="outline" size="sm" onClick={handleSave}>
            <Save className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={onCancel}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </td>
    </tr>
  )
}

// Materials Grid Component (Level 3)
interface MaterialsGridProps {
  lesson: Section
  editingState: EditingState
  setEditingState: (state: EditingState) => void
  newRowState: NewRowState | null
  setNewRowState: (state: NewRowState | null) => void
  onCreateMaterial: (sectionId: string, data: Partial<CreateMaterialDto>) => void
  onUpdateMaterial: (id: string, data: Partial<UpdateMaterialDto>) => void
  onDeleteMaterial: (id: string) => void
  setEditMaterialDialog: (state: { open: boolean; material: Material | null }) => void
  setReplaceMaterialDialog: (state: { open: boolean; material: Material | null }) => void
  setAddMaterialDialog: (state: { open: boolean; sectionId: string | null }) => void
  setDeleteDialog: (state: { open: boolean; type: string; id: string; name: string; onConfirm: () => Promise<void> }) => void
}

function MaterialsGrid({
  lesson,
  editingState,
  setEditingState,
  newRowState,
  setNewRowState,
  onCreateMaterial,
  onUpdateMaterial,
  onDeleteMaterial,
  setEditMaterialDialog,
  setReplaceMaterialDialog,
  setAddMaterialDialog,
  setDeleteDialog
}: MaterialsGridProps) {
  const materials = lesson.materials || []
  const validation = validateCompletionPercentage(materials)

  // Material sortable items for drag-and-drop
  const materialSortableItems = useMemo(() => {
    return materials.map(m => `material-${m.id}`)
  }, [materials])

  // Materials columns definition
  const materialsColumns = useMemo<ColumnDef<Material>[]>(() => [
    {
      id: 'drag',
      header: '',
      size: 40,
      cell: ({ row }) => <SortableGrip id={`material-${row.original.id}`} />
    },
    {
      id: 'type',
      header: 'Type',
      size: 120,
      cell: ({ row }) => {
        const itemType = row.original.itemType
        let icon = FileText
        let label = 'Study Material'
        let color = 'text-blue-600'

        switch (itemType) {
          case ItemType.ASSESSMENT:
            icon = AlertTriangle
            label = 'Assessment'
            color = 'text-orange-600'
            break
          case ItemType.LIVE_CLASS:
            icon = Calendar
            label = 'Live Class'
            color = 'text-green-600'
            break
          case ItemType.YOUTUBE_EMBED:
            icon = Video
            label = 'Video'
            color = 'text-red-600'
            break
        }

        const IconComponent = icon

        return (
          <div className={`flex items-center space-x-2 ${color}`}>
            <IconComponent className="h-4 w-4" />
            <span className="text-xs font-medium">{label}</span>
          </div>
        )
      }
    },
    {
      id: 'content',
      header: 'Content',
      size: 250,
      cell: ({ row }) => {
        const material = row.original
        
        return (
          <div className="max-w-[240px]">
            <MaterialPreview 
              material={material}
              compact={true}
              showMetadata={false}
              showInteractiveControls={false}
              className="border-0 shadow-none bg-transparent"
            />
          </div>
        )
      }
    },
    {
      id: 'trainerRequired',
      header: 'Trainer Required',
      size: 120,
      cell: ({ row }) => {
        const required = row.original.trainerOrAssessorRequired
        return (
          <div className="flex items-center space-x-2">
            <Switch 
              checked={required} 
              onCheckedChange={(checked) => onUpdateMaterial(row.original.id, { trainerOrAssessorRequired: checked })}
            />
            <span className="text-xs text-muted-foreground">
              {required ? 'Yes' : 'No'}
            </span>
          </div>
        )
      }
    },
    {
      id: 'deadline',
      header: 'Deadline',
      size: 140,
      cell: ({ row }) => {
        const material = row.original
        const isLiveClass = material.itemType === ItemType.LIVE_CLASS
        const date = isLiveClass ? material.liveAt : material.deadlineAt

        const isEditing = editingState.type === 'material' && editingState.id === material.id && editingState.field === 'deadline'

        if (isEditing) {
          return (
            <Input
              type="datetime-local"
              defaultValue={date ? new Date(date).toISOString().slice(0, 16) : ''}
              className="w-full"
              onBlur={(e) => {
                const dateValue = e.target.value ? new Date(e.target.value) : undefined
                if (isLiveClass) {
                  onUpdateMaterial(material.id, { liveAt: dateValue })
                } else {
                  onUpdateMaterial(material.id, { deadlineAt: dateValue })
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const dateValue = (e.target as HTMLInputElement).value ? new Date((e.target as HTMLInputElement).value) : undefined
                  if (isLiveClass) {
                    onUpdateMaterial(material.id, { liveAt: dateValue })
                  } else {
                    onUpdateMaterial(material.id, { deadlineAt: dateValue })
                  }
                } else if (e.key === 'Escape') {
                  setEditingState({ type: 'material', id: null })
                }
              }}
              autoFocus
            />
          )
        }

        return (
          <div
            className="cursor-pointer hover:bg-muted/20 p-1 rounded text-sm"
            onClick={() => setEditingState({ type: 'material', id: material.id, field: 'deadline' })}
          >
            {date ? (
              <div className="flex items-center space-x-1">
                <Clock className="h-3 w-3" />
                <span>{new Date(date).toLocaleDateString()}</span>
              </div>
            ) : (
              <span className="text-muted-foreground">
                {isLiveClass ? 'Set live date' : 'Set deadline'}
              </span>
            )}
          </div>
        )
      }
    },
    {
      id: 'duration',
      header: 'Duration',
      size: 100,
      cell: ({ row }) => {
        const isEditing = editingState.type === 'material' && editingState.id === row.original.id && editingState.field === 'duration'
        const durationMinutes = row.original.duration || 30

        // Helper to format duration
        const formatDuration = (minutes: number): string => {
          if (minutes < 60) return `${minutes}m`
          const hours = Math.floor(minutes / 60)
          const mins = minutes % 60
          return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
        }

        if (isEditing) {
          return (
            <Input
              type="number"
              min="1"
              max="1440"
              defaultValue={durationMinutes}
              className="w-full"
              onBlur={(e) => {
                const value = parseInt(e.target.value) || 30
                const clampedValue = Math.max(1, Math.min(1440, value))
                onUpdateMaterial(row.original.id, { duration: clampedValue })
                setEditingState({ type: 'material', id: null })
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const value = parseInt((e.target as HTMLInputElement).value) || 30
                  const clampedValue = Math.max(1, Math.min(1440, value))
                  onUpdateMaterial(row.original.id, { duration: clampedValue })
                  setEditingState({ type: 'material', id: null })
                } else if (e.key === 'Escape') {
                  setEditingState({ type: 'material', id: null })
                }
              }}
              autoFocus
            />
          )
        }

        return (
          <div
            className="cursor-pointer hover:bg-muted/20 p-1 rounded text-sm"
            onClick={() => setEditingState({ type: 'material', id: row.original.id, field: 'duration' })}
          >
            <div className="flex items-center space-x-1">
              <Clock className="h-3 w-3 text-muted-foreground" />
              <span>{formatDuration(durationMinutes)}</span>
            </div>
          </div>
        )
      }
    },
    {
      id: 'completion',
      header: 'Completion %',
      size: 120,
      cell: ({ row }) => {
        const isEditing = editingState.type === 'material' && editingState.id === row.original.id && editingState.field === 'completion'
        const value = row.original.completionPercent || 0

        if (isEditing) {
          return (
            <Input
              type="number"
              min="0"
              max="100"
              defaultValue={value}
              className="w-full"
              onBlur={(e) => {
                onUpdateMaterial(row.original.id, { completionPercent: parseInt(e.target.value) || 0 })
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onUpdateMaterial(row.original.id, { completionPercent: parseInt((e.target as HTMLInputElement).value) || 0 })
                } else if (e.key === 'Escape') {
                  setEditingState({ type: 'material', id: null })
                }
              }}
              autoFocus
            />
          )
        }

        return (
          <div
            className="cursor-pointer hover:bg-muted/20 p-1 rounded"
            onClick={() => setEditingState({ type: 'material', id: row.original.id, field: 'completion' })}
          >
            <div className="flex items-center space-x-2">
              <Progress value={value} className="w-16" />
              <span className="text-xs">{value}%</span>
            </div>
          </div>
        )
      }
    },
    {
      id: 'actions',
      header: 'Actions',
      size: 160,
      cell: ({ row }) => (
        <div className="flex items-center space-x-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setEditMaterialDialog({ open: true, material: row.original })}
            title="Edit material"
          >
            <Edit className="h-4 w-4" />
          </Button>
          {row.original.sourceKind === SourceKind.FILE && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setReplaceMaterialDialog({ open: true, material: row.original })}
              title="Replace file"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDeleteDialog({
              open: true,
              type: 'material',
              id: row.original.id,
              name: row.original.title,
              onConfirm: async () => onDeleteMaterial(row.original.id)
            })}
            className="text-destructive hover:text-destructive"
            title="Delete material"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      )
    }
  ], [editingState, onUpdateMaterial])

  const materialsTable = useReactTable({
    data: materials,
    columns: materialsColumns,
    getCoreRowModel: getCoreRowModel(),
  })

  return (
    <Card className="glass-panel">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <CardTitle className="text-lg font-semibold">
              Materials for: {lesson.title}
            </CardTitle>
            <div className="flex items-center space-x-4">
              <span className={`text-sm ${validation.isValid ? 'text-green-600' : 'text-red-600'}`}>
                Total: {validation.total}% {!validation.isValid && '(exceeds 100%)'}
              </span>
              {!validation.isValid && (
                <Badge variant="destructive" className="text-xs">
                  Invalid percentages
                </Badge>
              )}
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAddMaterialDialog({ open: true, sectionId: lesson.id })}
            className="flex items-center space-x-2"
          >
            <Plus className="h-4 w-4" />
            <span>New Material</span>
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <SortableContext
          items={materialSortableItems}
          strategy={verticalListSortingStrategy}
        >
          <div className="border rounded-lg">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  {materialsTable.getHeaderGroups().map(headerGroup => (
                    <tr key={headerGroup.id} className="border-b bg-muted/20">
                      {headerGroup.headers.map(header => (
                        <th
                          key={header.id}
                          className="px-4 py-3 text-left text-sm font-medium text-muted-foreground"
                          style={{ width: header.getSize() }}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody>
                  {materialsTable.getRowModel().rows.map(row => (
                    <tr key={row.id} className="border-b hover:bg-muted/10">
                      {row.getVisibleCells().map(cell => (
                        <td key={cell.id} className="px-4 py-3">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {materials.length === 0 && (
              <div className="text-center py-12 text-muted-foreground">
                <p>No materials created yet. Click "New Material" to get started.</p>
              </div>
            )}
          </div>
        </SortableContext>
      </CardContent>
    </Card>
  )
}

export default CurriculumGrid
