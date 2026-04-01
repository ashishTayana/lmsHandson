'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Loader2, Calendar } from 'lucide-react';

const editBatchSchema = z.object({
  name: z.string().min(3, 'Name must be at least 3 characters'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  status: z.enum(['active', 'inactive', 'completed', 'cancelled']),
  maxEnrollments: z.number().min(1, 'Maximum enrollments must be at least 1').max(500, 'Maximum enrollments cannot exceed 500'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  schedule: z.string().optional(),
  location: z.string().optional(),
});

type EditBatchFormData = z.infer<typeof editBatchSchema>;

interface Batch {
  id: string;
  name: string;
  description: string;
  status: 'active' | 'inactive' | 'completed' | 'cancelled';
  maxStudents: number;
  startDate: string;
  endDate: string;
  schedule?: string;
  location?: string;
}

interface EditBatchDialogProps {
  open: boolean;
  batch: any | null;
  onClose: () => void;
  onBatchUpdated: (updatedBatch: any) => void;
}

export function EditBatchDialog({ open, batch, onClose, onBatchUpdated }: EditBatchDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<EditBatchFormData>({
    resolver: zodResolver(editBatchSchema),
    defaultValues: {
      name: '',
      description: '',
      status: 'active',
      maxEnrollments: 25,
      startDate: '',
      endDate: '',
      schedule: '',
      location: '',
    },
  });

  useEffect(() => {
    if (batch && open) {
      form.reset({
        name: batch.name,
        description: batch.description,
        status: batch.status,
        maxEnrollments: batch.maxEnrollments || batch.maxStudents || 25,
        startDate: batch.startDate.split('T')[0],
        endDate: batch.endDate.split('T')[0],
        schedule: batch.schedule || '',
        location: batch.location || '',
      });
    }
  }, [batch, open, form]);

  const handleSubmit = async (data: EditBatchFormData) => {
    if (!batch) return;

    try {
      setIsSubmitting(true);
      console.log('Updating batch:', { id: batch.id, ...data });
      const updatedBatch = { ...batch, ...data };
      toast.success('Batch updated successfully!');
      onBatchUpdated(updatedBatch);
    } catch (error) {
      toast.error('Failed to update batch. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-stone-50 border-gray-200 max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">Edit Batch</DialogTitle>
          <DialogDescription>Update the batch information and settings.</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Batch Name</FormLabel>
                    <FormControl>
                      <Input className="bg-surface-100 border-border/50 focus:border-primary/50" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea className="bg-surface-100 border-border/50 focus:border-primary/50 min-h-[80px]" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="bg-surface-100 border-border/50 focus:border-primary/50">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="bg-stone-50 border-gray-200">
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="maxEnrollments"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Maximum Learners</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        className="bg-surface-100 border-border/50 focus:border-primary/50"
                        {...field}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Start Date</FormLabel>
                    <FormControl>
                      <Input type="date" className="bg-surface-100 border-border/50 focus:border-primary/50" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="endDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>End Date</FormLabel>
                    <FormControl>
                      <Input type="date" className="bg-surface-100 border-border/50 focus:border-primary/50" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="location"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Location</FormLabel>
                    <FormControl>
                      <Input className="bg-surface-100 border-border/50 focus:border-primary/50" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="schedule"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Schedule</FormLabel>
                    <FormControl>
                      <Input className="bg-surface-100 border-border/50 focus:border-primary/50" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Updating...</> : 'Update Batch'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}