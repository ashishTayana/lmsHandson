'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { apiClient } from '@/lib/api-client';
import { toast } from 'sonner';
import { Loader2, AlertTriangle, Users, BookOpen } from 'lucide-react';
import { Course } from '@/lib/api-client';

interface DeleteCourseDialogProps {
  open: boolean;
  course: Course | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function DeleteCourseDialog({ open, course, onClose, onSuccess }: DeleteCourseDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!course) return;

    try {
      setIsDeleting(true);
      
      // Use real API call
      console.log('Deleting course:', course.id);
      await apiClient.deleteCourse(course.id);
      
      toast.success(`Course "${course.title}" has been deleted successfully.`);
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Failed to delete course:', error);
      toast.error((error as Error)?.message || 'Failed to delete course. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  if (!course) return null;

  const hasEnrollments = course.enrollmentCount > 0;
  const isPublished = course.status === 'published';

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-stone-50 border-gray-200 max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            <span>Delete Course</span>
          </DialogTitle>
          <DialogDescription>
            This action cannot be undone. This will permanently delete the course and all associated data.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Course info */}
          <div className="p-4 rounded-lg bg-surface-100 border border-border/50">
            <h4 className="font-medium text-foreground mb-2">{course.title}</h4>
            <div className="space-y-2 text-sm text-muted-foreground">
              <div className="flex items-center justify-between">
                <span>Instructor:</span>
                <span className="text-foreground">{course.instructor?.name || course.instructorName || 'Unknown'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Status:</span>
                <Badge 
                  variant={course.status === 'published' ? 'default' : 'secondary'}
                  className="text-xs"
                >
                  {course.status}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>Enrollments:</span>
                <div className="flex items-center space-x-1">
                  <Users className="h-3 w-3" />
                  <span className="text-foreground">{course.enrollmentCount}</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span>Lessons:</span>
                <div className="flex items-center space-x-1">
                  <BookOpen className="h-3 w-3" />
                  <span className="text-foreground">{course.lessonCount || course.modules?.reduce((total, module) => total + (module.lessons?.length || 0), 0) || 0}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Warning messages */}
          {hasEnrollments && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
              <div className="flex items-start space-x-2">
                <AlertTriangle className="h-4 w-4 text-destructive mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-destructive">Warning: Active Enrollments</p>
                  <p className="text-destructive/80 mt-1">
                    This course has {course.enrollmentCount} active learner{course.enrollmentCount !== 1 ? 's' : ''}. 
                    Deleting it will affect their learning progress.
                  </p>
                </div>
              </div>
            </div>
          )}

          {isPublished && (
            <div className="p-3 rounded-lg bg-warning/10 border border-warning/20">
              <div className="flex items-start space-x-2">
                <AlertTriangle className="h-4 w-4 text-warning mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-warning">Published Course</p>
                  <p className="text-warning/80 mt-1">
                    This course is currently published and visible to learners.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="text-sm text-muted-foreground">
            <p>The following will be permanently deleted:</p>
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li>Course content and materials</li>
              <li>Learner progress and grades</li>
              <li>Course discussions and comments</li>
              <li>Associated assessments and assignments</li>
            </ul>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            disabled={isDeleting}
            className="bg-destructive hover:bg-destructive/90"
          >
            {isDeleting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Deleting...
              </>
            ) : (
              'Delete Course'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}