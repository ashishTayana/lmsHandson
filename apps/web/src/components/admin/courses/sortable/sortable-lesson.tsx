'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  GripVertical, 
  Edit, 
  Trash2, 
  Clock,
  Video,
  FileText,
  ExternalLink,
  PlayCircle,
  CheckCircle,
  AlertTriangle
} from 'lucide-react';
import { Lesson, LessonType } from '@/lib/api-client';

interface SortableLessonProps {
  lesson: Lesson;
  lessonIndex: number;
  onEdit: () => void;
  onDelete: () => void;
  isReordering?: boolean;
}

const lessonTypeIcons = {
  [LessonType.VIDEO]: <Video className="h-4 w-4" />,
  [LessonType.PDF]: <FileText className="h-4 w-4" />,
  [LessonType.DOC]: <FileText className="h-4 w-4" />,
  [LessonType.LINK]: <ExternalLink className="h-4 w-4" />,
  [LessonType.QUIZ]: <FileText className="h-4 w-4" />,
  [LessonType.LIVE]: <PlayCircle className="h-4 w-4" />
};

const lessonTypeColors = {
  [LessonType.VIDEO]: 'bg-primary/10 text-primary border-primary/20',
  [LessonType.PDF]: 'bg-destructive/10 text-destructive border-destructive/20',
  [LessonType.DOC]: 'bg-accent/10 text-accent border-accent/20',
  [LessonType.LINK]: 'bg-success/10 text-success border-success/20',
  [LessonType.QUIZ]: 'bg-warning/10 text-warning border-warning/20',
  [LessonType.LIVE]: 'bg-purple-500/10 text-purple-500 border-purple-500/20'
};

export function SortableLesson({
  lesson,
  lessonIndex,
  onEdit,
  onDelete,
  isReordering = false,
}: SortableLessonProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: lesson.id,
    disabled: isReordering,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const formatDuration = (minutes: number | undefined): string => {
    if (!minutes) return '0m';
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  // Weight validation (if weight system is implemented)
  const weight = (lesson as any).weight || 0;
  const hasWeight = weight > 0;
  const isMandatory = (lesson as any).isMandatory || false;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`${isDragging ? 'opacity-50 z-50' : ''} ${isReordering ? 'cursor-grabbing' : ''}`}
    >
      <div className="flex items-center justify-between p-3 rounded-lg border border-border/30 hover:border-border/50 transition-colors bg-background/50 hover:bg-surface-100/30">
        <div className="flex items-center space-x-3">
          {/* Drag Handle */}
          <div
            {...attributes}
            {...listeners}
            className="cursor-grab hover:cursor-grabbing p-1 rounded hover:bg-surface-100/50 transition-colors"
          >
            <GripVertical className="h-3 w-3 text-muted-foreground" />
          </div>
          
          {/* Lesson Type Icon */}
          <div className="flex items-center space-x-2">
            {lessonTypeIcons[lesson.type as LessonType] || <FileText className="h-4 w-4" />}
            <Badge variant="outline" className="bg-muted/50 text-muted-foreground px-2 py-1 text-xs">
              {lessonIndex + 1}
            </Badge>
          </div>
          
          {/* Lesson Information */}
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <span className="font-medium text-sm">{lesson.title}</span>
              
              {/* Lesson Type Badge */}
              <Badge
                variant="outline"
                className={`text-xs ${lessonTypeColors[lesson.type as LessonType] || 'bg-muted/10 text-muted-foreground'}`}
              >
                {lesson.type.charAt(0).toUpperCase() + lesson.type.slice(1)}
              </Badge>
              
              {/* Mandatory Badge */}
              {isMandatory && (
                <Badge variant="outline" className="text-xs bg-warning/10 text-warning border-warning/20">
                  Required
                </Badge>
              )}
              
              {/* Weight Badge */}
              {hasWeight && (
                <Badge 
                  variant="outline" 
                  className={`text-xs ${
                    weight > 0 && weight <= 100 
                      ? 'bg-success/10 text-success border-success/20' 
                      : 'bg-destructive/10 text-destructive border-destructive/20'
                  }`}
                >
                  {weight > 0 && weight <= 100 ? (
                    <CheckCircle className="h-3 w-3 mr-1" />
                  ) : (
                    <AlertTriangle className="h-3 w-3 mr-1" />
                  )}
                  {weight}%
                </Badge>
              )}
            </div>
            
            {lesson.description && (
              <p className="text-xs text-muted-foreground line-clamp-1 max-w-md">
                {lesson.description}
              </p>
            )}
          </div>
        </div>
        
        {/* Actions and Metadata */}
        <div className="flex items-center space-x-3">
          {/* Duration */}
          {lesson.duration && (
            <span className="text-xs text-muted-foreground flex items-center space-x-1">
              <Clock className="h-3 w-3" />
              <span>{formatDuration(lesson.duration)}</span>
            </span>
          )}
          
          {/* Content URL Indicator */}
          {lesson.contentUrl && (
            <span className="text-xs text-success flex items-center space-x-1">
              <ExternalLink className="h-3 w-3" />
              <span>Link</span>
            </span>
          )}
          
          {/* Action Buttons */}
          <div className="flex items-center space-x-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={onEdit}
              className="h-7 w-7 p-0 hover:bg-accent/10"
            >
              <Edit className="h-3 w-3" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onDelete}
              className="h-7 w-7 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}