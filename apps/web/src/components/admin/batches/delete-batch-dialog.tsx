'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Loader2, AlertTriangle, Users, Calendar } from 'lucide-react';
import { apiClient } from '@/lib/api-client';

interface Batch {
  id: string;
  name: string;
  status: 'active' | 'inactive' | 'completed' | 'cancelled';
  studentCount: number;
  courseName: string;
  instructorName: string;
}

interface DeleteBatchDialogProps {
  open: boolean;
  batch: Batch | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function DeleteBatchDialog({ open, batch, onClose, onSuccess }: DeleteBatchDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!batch) return;

    try {
      setIsDeleting(true);
      console.log('Deleting batch:', batch.id);
      
      // Actually call the API to delete the batch
      await apiClient.deleteBatch(batch.id);
      
      toast.success(`Batch "${batch.name}" has been deleted successfully.`);
      onSuccess();
    } catch (error) {
      console.error('Failed to delete batch:', error);
      toast.error('Failed to delete batch. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  if (!batch) return null;

  const hasStudents = batch.studentCount > 0;
  const isActive = batch.status === 'active';

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-stone-50 border-gray-200 max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            <span>Delete Batch</span>
          </DialogTitle>
          <DialogDescription>
            This action cannot be undone. This will permanently delete the batch and all associated data.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="p-4 rounded-lg bg-surface-100 border border-border/50">
            <h4 className="font-medium text-foreground mb-2">{batch.name}</h4>
            <div className="space-y-2 text-sm text-muted-foreground">
              <div className="flex items-center justify-between">
                <span>Course:</span>
                <span className="text-foreground">{batch.courseName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Instructor:</span>
                <span className="text-foreground">{batch.instructorName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Status:</span>
                <Badge variant={batch.status === 'active' ? 'default' : 'secondary'} className="text-xs">
                  {batch.status}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>Learners:</span>
                <div className="flex items-center space-x-1">
                  <Users className="h-3 w-3" />
                  <span className="text-foreground">{batch.studentCount}</span>
                </div>
              </div>
            </div>
          </div>

          {hasStudents && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
              <div className="flex items-start space-x-2">
                <AlertTriangle className="h-4 w-4 text-destructive mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-destructive">Warning: Enrolled Learners</p>
                  <p className="text-destructive/80 mt-1">
                    This batch has {batch.studentCount} enrolled learner{batch.studentCount !== 1 ? 's' : ''}. 
                    Deleting it will affect their learning progress.
                  </p>
                </div>
              </div>
            </div>
          )}

          {isActive && (
            <div className="p-3 rounded-lg bg-warning/10 border border-warning/20">
              <div className="flex items-start space-x-2">
                <Calendar className="h-4 w-4 text-warning mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-warning">Active Batch</p>
                  <p className="text-warning/80 mt-1">
                    This batch is currently active and classes may be in progress.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="text-sm text-muted-foreground">
            <p>The following will be permanently deleted:</p>
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li>Learner enrollments and progress</li>
              <li>Attendance records</li>
              <li>Assignment submissions</li>
              <li>Batch discussions and communications</li>
            </ul>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isDeleting}>Cancel</Button>
          <Button type="button" variant="destructive" onClick={handleDelete} disabled={isDeleting} className="bg-destructive hover:bg-destructive/90">
            {isDeleting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Deleting...</> : 'Delete Batch'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}