'use client';

import { useState, useEffect } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { 
  GripVertical, 
  ChevronDown,
  ChevronRight,
  Edit, 
  Trash2, 
  Plus,
  FileText,
  Clock,
  AlertTriangle,
  CheckCircle
} from 'lucide-react';
import { Module, Lesson, apiClient } from '@/lib/api-client';
import { toast } from 'sonner';
import { SortableLesson } from './sortable-lesson';
import { 
  DndContext, 
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';

interface SortableModuleProps {
  module: Module & { lessons?: Lesson[] };
  moduleIndex: number;
  isExpanded: boolean;
  onToggleExpanded: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onAddLesson: () => void;
  onUpdate: () => void;
  onEditLesson: (lesson: Lesson) => void;
  onDeleteLesson: (lesson: Lesson) => void;
  isReordering?: boolean;
}

export function SortableModule({
  module,
  moduleIndex,
  isExpanded,
  onToggleExpanded,
  onEdit,
  onDelete,
  onAddLesson,
  onUpdate,
  onEditLesson,
  onDeleteLesson,
  isReordering = false,
}: SortableModuleProps) {
  const [localLessons, setLocalLessons] = useState(module.lessons || []);
  const [isReorderingLessons, setIsReorderingLessons] = useState(false);

  // Sync localLessons with module.lessons changes
  useEffect(() => {
    setLocalLessons(module.lessons || []);
  }, [module.lessons, module.id]);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: module.id,
    disabled: isReordering,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  // Drag and drop sensors for lessons
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleLessonDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = localLessons.findIndex(lesson => lesson.id === active.id);
    const newIndex = localLessons.findIndex(lesson => lesson.id === over.id);

    if (oldIndex === -1 || newIndex === -1) {
      return;
    }

    // Optimistic update
    const newLessons = arrayMove(localLessons, oldIndex, newIndex);
    setLocalLessons(newLessons);

    try {
      setIsReorderingLessons(true);
      // Update order indices for all affected lessons
      const idsInOrder = newLessons.map(lesson => lesson.id);
      await apiClient.reorderLessons(module.id, idsInOrder);
      
      toast.success('Lesson order updated');
      onUpdate();
    } catch (error) {
      console.error('Failed to reorder lesson:', error);
      // Rollback on error
      setLocalLessons(localLessons);
      toast.error('Failed to reorder lesson');
    } finally {
      setIsReorderingLessons(false);
    }
  };


  // Calculate module statistics
  const lessonCount = localLessons.length;
  const totalDuration = localLessons.reduce((sum, lesson) => sum + (lesson.duration || 0), 0);
  
  // Calculate weight validation (if weight system is implemented)
  const totalWeight = localLessons.reduce((sum, lesson) => sum + ((lesson as any).weight || 0), 0);
  const isWeightValid = Math.abs(totalWeight - 100) < 0.01 && lessonCount > 0;

  const formatDuration = (minutes: number): string => {
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`${isDragging ? 'opacity-50' : ''} ${isReordering ? 'cursor-grabbing' : ''}`}
    >
      <Card className="glass-panel border-accent/10">
        <Collapsible open={isExpanded} onOpenChange={onToggleExpanded}>
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-surface-100/30 transition-colors">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="flex items-center space-x-2">
                    {/* Drag Handle */}
                    <div
                      {...attributes}
                      {...listeners}
                      className="cursor-grab hover:cursor-grabbing p-1 rounded hover:bg-surface-100/50 transition-colors"
                    >
                      <GripVertical className="h-4 w-4 text-muted-foreground" />
                    </div>
                    
                    {/* Expand/Collapse Icon */}
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                  
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <Badge variant="outline" className="bg-primary/10 text-primary px-2 py-1">
                        Module {moduleIndex + 1}
                      </Badge>
                      <h3 className="font-semibold">{module.title}</h3>
                      
                      {/* Weight Validation Badge */}
                      {lessonCount > 0 && (
                        <Badge 
                          variant={isWeightValid ? "default" : "destructive"}
                          className={`text-xs ${
                            isWeightValid 
                              ? 'bg-success/10 text-success border-success/20' 
                              : 'bg-destructive/10 text-destructive border-destructive/20'
                          }`}
                        >
                          {isWeightValid ? (
                            <CheckCircle className="h-3 w-3 mr-1" />
                          ) : (
                            <AlertTriangle className="h-3 w-3 mr-1" />
                          )}
                          {totalWeight.toFixed(1)}%
                        </Badge>
                      )}
                    </div>
                    
                    {module.description && (
                      <p className="text-sm text-muted-foreground line-clamp-1">
                        {module.description}
                      </p>
                    )}
                  </div>
                </div>
                
                <div className="flex items-center space-x-4">
                  {/* Module Statistics */}
                  <div className="text-right space-y-1">
                    <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                      <span className="flex items-center space-x-1">
                        <FileText className="h-3 w-3" />
                        <span>{lessonCount} lessons</span>
                      </span>
                      <span className="flex items-center space-x-1">
                        <Clock className="h-3 w-3" />
                        <span>{formatDuration(totalDuration)}</span>
                      </span>
                    </div>
                  </div>
                  
                  {/* Action Buttons */}
                  <div className="flex items-center space-x-1" onClick={(e) => e.stopPropagation()}>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={onEdit}
                      className="hover:bg-accent/10"
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={onDelete}
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </CardHeader>
          </CollapsibleTrigger>

          {/* Module Content - Lessons */}
          <CollapsibleContent>
            <CardContent className="pt-0">
              <div className="space-y-3">
                {localLessons.length > 0 ? (
                  <div className="ml-8">
                    <DndContext 
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      onDragEnd={handleLessonDragEnd}
                    >
                      <SortableContext 
                        items={localLessons.map(lesson => lesson.id)}
                        strategy={verticalListSortingStrategy}
                      >
                        <div className="space-y-2">
                          {localLessons
                            .sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0))
                            .map((lesson, lessonIndex) => (
                              <SortableLesson
                                key={lesson.id}
                                lesson={lesson}
                                lessonIndex={lessonIndex}
                                onEdit={() => onEditLesson(lesson)}
                                onDelete={() => onDeleteLesson(lesson)}
                                isReordering={isReorderingLessons}
                              />
                            ))}
                        </div>
                      </SortableContext>
                    </DndContext>
                  </div>
                ) : (
                  <div className="ml-8 p-6 text-center border border-dashed border-muted/50 rounded-lg">
                    <div className="space-y-2">
                      <FileText className="h-8 w-8 text-muted-foreground mx-auto" />
                      <p className="text-sm text-muted-foreground">No lessons in this module</p>
                      <p className="text-xs text-muted-foreground">Add your first lesson to get started</p>
                    </div>
                  </div>
                )}
                
                {/* Add Lesson Button */}
                <div className="ml-8">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onAddLesson}
                    className="border-dashed border-primary/30 hover:border-primary/50 text-primary hover:text-primary"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Lesson
                  </Button>
                </div>
              </div>
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    </div>
  );
}