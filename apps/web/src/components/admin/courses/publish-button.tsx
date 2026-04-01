'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { 
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { 
  Play, 
  Pause, 
  Loader2, 
  AlertTriangle, 
  CheckCircle, 
  Info,
  Eye,
  X
} from 'lucide-react';
import { apiClient, Course } from '@/lib/api-client';
import { toast } from 'sonner';

interface PublishButtonProps {
  course: Course;
  onCourseUpdate: (updatedCourse: Course) => void;
  className?: string;
}

interface ValidationStatus {
  canPublish: boolean;
  issues: string[];
  recommendations: string[];
  curriculumValidations: Array<{
    curriculumId: string;
    curriculumTitle: string;
    isValid: boolean;
    sectionCount: number;
    sectionsWithMaterial: number;
    missingSections: number;
  }>;
}

export function PublishButton({ course, onCourseUpdate, className = '' }: PublishButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [validationStatus, setValidationStatus] = useState<ValidationStatus | null>(null);
  const [isValidationLoading, setIsValidationLoading] = useState(false);
  const [showValidationPopover, setShowValidationPopover] = useState(false);

  const isPublished = course.isPublished || false;

  // Fetch validation status on component mount and when course changes
  useEffect(() => {
    if (!isPublished) {
      fetchValidationStatus();
    }
  }, [course.id, isPublished]);

  const fetchValidationStatus = async () => {
    try {
      setIsValidationLoading(true);
      const status = await apiClient.getPublishValidation(course.id);
      setValidationStatus(status);
    } catch (error) {
      console.error('Failed to fetch validation status:', error);
      // Don't show toast error for validation fetch failures
    } finally {
      setIsValidationLoading(false);
    }
  };

  const handlePublish = async () => {
    try {
      setIsLoading(true);
      const result = await apiClient.publishCourse(course.id);
      onCourseUpdate(result.course);
      toast.success(result.message || 'Course published successfully');
      setValidationStatus(null); // Clear validation status after publishing
    } catch (error) {
      console.error('Failed to publish course:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to publish course';
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUnpublish = async () => {
    try {
      setIsLoading(true);
      const result = await apiClient.unpublishCourse(course.id);
      onCourseUpdate(result.course);
      toast.success(result.message || 'Course unpublished successfully');
      // Fetch validation status after unpublishing
      await fetchValidationStatus();
    } catch (error) {
      console.error('Failed to unpublish course:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to unpublish course';
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusBadge = () => {
    if (isPublished) {
      return (
        <Badge variant="default" className="bg-success/10 text-success border-success/20">
          <CheckCircle className="w-3 h-3 mr-1" />
          Published
        </Badge>
      );
    }
    
    return (
      <Badge variant="outline" className="bg-warning/10 text-warning border-warning/20">
        <Pause className="w-3 h-3 mr-1" />
        Draft
      </Badge>
    );
  };

  const getValidationIcon = () => {
    if (isValidationLoading) {
      return <Loader2 className="w-4 h-4 animate-spin" />;
    }
    
    if (validationStatus?.canPublish) {
      return <CheckCircle className="w-4 h-4 text-success" />;
    }
    
    return <AlertTriangle className="w-4 h-4 text-destructive" />;
  };

  const renderValidationContent = () => {
    if (!validationStatus) return null;

    const { canPublish, issues, recommendations, curriculumValidations } = validationStatus;

    return (
      <div className="space-y-4 max-w-sm">
        <div className="flex items-center space-x-2">
          {getValidationIcon()}
          <span className="font-medium">
            {canPublish ? 'Ready to Publish' : 'Cannot Publish'}
          </span>
        </div>

        {issues.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium text-destructive">Issues:</h4>
            <ul className="text-sm space-y-1">
              {issues.map((issue, index) => (
                <li key={index} className="flex items-start space-x-2">
                  <X className="w-3 h-3 text-destructive mt-0.5 flex-shrink-0" />
                  <span>{issue}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {recommendations.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium text-muted-foreground">Recommendations:</h4>
            <ul className="text-sm space-y-1">
              {recommendations.map((rec, index) => (
                <li key={index} className="flex items-start space-x-2">
                  <Info className="w-3 h-3 text-primary mt-0.5 flex-shrink-0" />
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {curriculumValidations.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium">Curriculum Status:</h4>
            <div className="space-y-1">
              {curriculumValidations.map((curriculum) => (
                <div key={curriculum.curriculumId} className="flex items-center justify-between text-sm">
                  <span className="truncate">{curriculum.curriculumTitle}</span>
                  <div className="flex items-center space-x-2">
                    <span className={`font-mono text-xs ${
                      curriculum.isValid ? 'text-success' : 'text-destructive'
                    }`}>
                      {curriculum.sectionsWithMaterial}/{curriculum.sectionCount} sections
                    </span>
                    {curriculum.isValid ? (
                      <CheckCircle className="w-3 h-3 text-success" />
                    ) : (
                      <AlertTriangle className="w-3 h-3 text-destructive" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  if (isPublished) {
    return (
      <div className={`flex items-center space-x-3 ${className}`}>
        {getStatusBadge()}
        <Dialog>
          <DialogTrigger asChild>
            <Button 
              variant="outline" 
              size="sm" 
              disabled={isLoading}
              className="border-warning text-warning hover:bg-warning/10"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Pause className="w-4 h-4 mr-2" />
              )}
              Unpublish
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Unpublish Course</DialogTitle>
              <DialogDescription>
                Are you sure you want to unpublish "{course.title}"? 
                This will make the course unavailable to learners and move it back to draft status.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline">Cancel</Button>
              <Button 
                onClick={handleUnpublish}
                className="bg-warning text-warning-foreground hover:bg-warning/90"
              >
                Unpublish Course
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className={`flex items-center space-x-3 ${className}`}>
      {getStatusBadge()}
      
      <div className="flex items-center space-x-2">
        {/* Validation Status Popover */}
        <Popover open={showValidationPopover} onOpenChange={setShowValidationPopover}>
          <PopoverTrigger asChild>
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-8 w-8 p-0"
              disabled={isValidationLoading}
            >
              {getValidationIcon()}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto">
            {renderValidationContent()}
          </PopoverContent>
        </Popover>

        {/* Publish Button */}
        <Button 
          onClick={handlePublish}
          disabled={isLoading || !validationStatus?.canPublish || isValidationLoading}
          size="sm"
          className="bg-success text-success-foreground hover:bg-success/90"
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Play className="w-4 h-4 mr-2" />
          )}
          Publish Course
        </Button>
      </div>
    </div>
  );
}