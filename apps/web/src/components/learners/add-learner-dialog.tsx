'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { apiClient } from '@/lib/api-client';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const addLearnerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters long')
      .max(100, 'Name must be fewer than 100 characters'),
    email: z
      .string()
      .trim()
      .email('Enter a valid email address')
      .max(100, 'Email must be fewer than 100 characters'),
    phone: z
      .string()
      .trim()
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.phone && !/^[0-9+]{8,15}$/.test(data.phone)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['phone'],
        message: 'Phone must be 8-15 digits and can include +',
      });
    }
  });

type AddLearnerFormData = z.infer<typeof addLearnerSchema>;

interface AddLearnerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => Promise<void> | void;
}

const defaultValues = {
  name: '',
  email: '',
  phone: undefined,
} satisfies Partial<AddLearnerFormData>;

export function AddLearnerDialog({ open, onOpenChange, onSuccess }: AddLearnerDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const form = useForm<AddLearnerFormData>({
    resolver: zodResolver(addLearnerSchema),
    defaultValues,
  });

  useEffect(() => {
    if (!open) {
      form.reset(defaultValues);
    }
  }, [open, form]);

  const handleSubmit = async (values: AddLearnerFormData) => {
    try {
      setIsSubmitting(true);
      const phone = values.phone?.trim();
      await apiClient.inviteLearnerAdmin({
        name: values.name.trim(),
        email: values.email.trim(),
        phone: phone ? phone : undefined,
      });
      toast.success('Invitation sent successfully.');
      await onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error('[AddLearnerDialog] Failed to invite learner', error);
      const status = (error as any)?.status as number | undefined;
      if (status === 409) {
        toast.error('This learner has already been invited or registered.');
      } else {
        const message = (error as Error)?.message || 'Unable to send invitation. Please try again.';
        toast.error(message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">Add Learner</DialogTitle>
          <DialogDescription>Enter the learner’s details to send an invitation email.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Learner name" {...field} disabled={isSubmitting} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="learner@example.com" {...field} disabled={isSubmitting} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone <span className="text-xs text-muted-foreground">(optional)</span></FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. +15551234567"
                      {...field}
                      value={field.value ?? ''}
                      onChange={(event) => field.onChange(event.target.value)}
                      disabled={isSubmitting}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter className="gap-2 sm:justify-end">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending…
                  </>
                ) : (
                  'Send Invitation'
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export default AddLearnerDialog;
