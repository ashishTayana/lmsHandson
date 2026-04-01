'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { apiClient, Course, Curriculum, User, CreateBatchDto } from '@/lib/api-client';
import { toast } from 'sonner';
import { Loader2, Calendar } from 'lucide-react';

const fieldSurfaceClass =
  'bg-muted/10 dark:bg-muted/30 border-border/60 text-foreground placeholder:text-muted-foreground focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-primary/20';
const selectContentClass = 'bg-background text-foreground border border-border/60';

const createBatchSchema = z.object({
  name: z.string().min(3, 'Name must be at least 3 characters'),
  description: z.string().optional(),
  courseId: z.string().min(1, 'Course is required'),
  curriculumIds: z.array(z.string()).min(1, 'At least one curriculum must be selected'),
  instructorId: z.string().optional(),
  maxEnrollments: z.number().min(1, 'Maximum enrollments must be at least 1').max(200, 'Maximum enrollments cannot exceed 200'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  schedule: z.string().optional(),
  location: z.string().optional(),
  isOnline: z.boolean().optional(),
}).refine(
  (data) => {
    if (data.startDate && data.endDate) {
      return new Date(data.startDate) < new Date(data.endDate);
    }
    return true;
  },
  {
    message: 'End date must be after start date',
    path: ['endDate'],
  }
);

type CreateBatchFormData = z.infer<typeof createBatchSchema>;

interface CreateBatchDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

// No mock data - using real API data

export function CreateBatchDialog({ open, onClose, onSuccess }: CreateBatchDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [courses, setCourses] = useState<Course[]>([]);
  const [curricula, setCurricula] = useState<Curriculum[]>([]);
  const [instructors, setInstructors] = useState<User[]>([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(false);
  const [isLoadingCurricula, setIsLoadingCurricula] = useState(false);
  const [isLoadingInstructors, setIsLoadingInstructors] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState('');

  const form = useForm<CreateBatchFormData>({
    resolver: zodResolver(createBatchSchema),
    defaultValues: {
      name: '',
      description: '',
      courseId: '',
      curriculumIds: [],
      instructorId: '',
      maxEnrollments: 25,
      startDate: '',
      endDate: '',
      schedule: '',
      location: '',
      isOnline: false,
    },
  });

  // Load data on dialog open
  useEffect(() => {
    if (open) {
      loadCourses();
      loadInstructors();
    }
  }, [open]);

  // Load curricula when course is selected
  useEffect(() => {
    if (selectedCourseId) {
      loadCurricula(selectedCourseId);
    } else {
      setCurricula([]);
      form.setValue('curriculumIds', []);
    }
  }, [selectedCourseId, form]);

  const loadCourses = async () => {
    try {
      setIsLoadingCourses(true);
      const response = await apiClient.getCourses({ limit: 100 });
      setCourses(response.courses || []);
    } catch (error) {
      console.error('Failed to load courses:', error);
      toast.error('Failed to load courses');
    } finally {
      setIsLoadingCourses(false);
    }
  };

  const loadCurricula = async (courseId: string) => {
    try {
      setIsLoadingCurricula(true);
      const curricula = await apiClient.getCurriculaByCourse(courseId);
      setCurricula(curricula || []);
    } catch (error) {
      console.error('Failed to load curricula:', error);
      toast.error('Failed to load curricula');
      setCurricula([]);
    } finally {
      setIsLoadingCurricula(false);
    }
  };

  const loadInstructors = async () => {
    try {
      setIsLoadingInstructors(true);
      const instructors = await apiClient.getInstructors();
      setInstructors(instructors || []);
    } catch (error) {
      console.error('Failed to load instructors:', error);
      toast.error('Failed to load instructors');
    } finally {
      setIsLoadingInstructors(false);
    }
  };

  const handleSubmit = async (data: CreateBatchFormData) => {
    try {
      setIsSubmitting(true);
      
      const createDto: CreateBatchDto = {
        name: data.name,
        description: data.description,
        courseId: data.courseId,
        curriculumIds: data.curriculumIds,
        instructorId: data.instructorId,
        maxEnrollments: data.maxEnrollments,
        startDate: new Date(data.startDate).toISOString(),
        endDate: new Date(data.endDate).toISOString(),
        schedule: data.schedule,
        location: data.location,
        isOnline: data.isOnline,
      };
      
      await apiClient.createBatch(createDto);
      
      toast.success('Batch created successfully!');
      form.reset();
      setSelectedCourseId('');
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Failed to create batch:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to create batch. Please try again.';
      toast.error(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    form.reset();
    setSelectedCourseId('');
    setCurricula([]);
    onClose();
  };

  const handleCourseChange = (courseId: string) => {
    setSelectedCourseId(courseId);
    form.setValue('courseId', courseId);
    form.setValue('curriculumIds', []); // Reset curricula selection
  };

  const handleSelectAllCurricula = () => {
    const allCurriculaIds = curricula.map(c => c.id);
    const currentIds = form.getValues('curriculumIds');
    
    if (currentIds.length === curricula.length) {
      // All selected, deselect all
      form.setValue('curriculumIds', []);
    } else {
      // Not all selected, select all
      form.setValue('curriculumIds', allCurriculaIds);
    }
  };

  // Get tomorrow's date as minimum start date
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minDate = tomorrow.toISOString().split('T')[0];

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="bg-background text-foreground border border-border/50 max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">Create New Batch</DialogTitle>
          <DialogDescription>
            Set up a new learner batch for course delivery. Configure the details below.
          </DialogDescription>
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
                      <Input
                        placeholder="e.g., React Fundamentals - Morning Batch"
                        className={fieldSurfaceClass}
                        {...field}
                      />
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
                      <Textarea
                        placeholder="Describe the batch schedule, target audience, and objectives..."
                        className={`${fieldSurfaceClass} min-h-[80px]`}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Provide details about the batch for learners and instructors.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="courseId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Course</FormLabel>
                    <Select onValueChange={handleCourseChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className={fieldSurfaceClass}>
                          <SelectValue placeholder={isLoadingCourses ? "Loading courses..." : "Select a course"} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className={selectContentClass}>
                        {isLoadingCourses ? (
                          <SelectItem value="loading" disabled>Loading courses...</SelectItem>
                        ) : courses.length === 0 ? (
                          <SelectItem value="empty" disabled>No courses available</SelectItem>
                        ) : (
                          courses.map((course) => (
                            <SelectItem key={course.id} value={course.id}>
                              <div className="flex flex-col">
                                <span>{course.title}</span>
                                <span className="text-xs text-muted-foreground">
                                  {course.level && `${course.level} • `}
                                  {course.isPublished ? 'Published' : 'Draft'}
                                </span>
                              </div>
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Curricula Multi-Select */}
              {selectedCourseId && (
                <FormField
                  control={form.control}
                  name="curriculumIds"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <div className="flex items-center justify-between">
                        <FormLabel>Curricula</FormLabel>
                        {curricula.length > 0 && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleSelectAllCurricula}
                            className="text-xs"
                          >
                            {field.value.length === curricula.length ? 'Deselect All' : 'Select All'}
                          </Button>
                        )}
                      </div>
                      <FormControl>
                        <div className="space-y-2 max-h-32 overflow-y-auto border rounded-md p-3 bg-muted/10 dark:bg-muted/30 border-border/60">
                          {isLoadingCurricula ? (
                            <div className="text-sm text-muted-foreground">Loading curricula...</div>
                          ) : curricula.length === 0 ? (
                            <div className="text-sm text-muted-foreground">
                              No curricula available for this course
                            </div>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              {curricula.map((curriculum) => {
                                const isSelected = field.value.includes(curriculum.id);
                                return (
                                  <button
                                    key={curriculum.id}
                                    type="button"
                                    onClick={() => {
                                      const currentValue = field.value || [];
                                      if (isSelected) {
                                        field.onChange(currentValue.filter((id: string) => id !== curriculum.id));
                                      } else {
                                        field.onChange([...currentValue, curriculum.id]);
                                      }
                                    }}
                                    className={`text-left p-2 rounded-md border transition-colors ${
                                      isSelected 
                                        ? 'bg-primary/10 dark:bg-primary/25 border-primary/50 text-primary dark:text-primary-foreground' 
                                        : 'bg-background dark:bg-muted/40 border-border hover:bg-muted/20'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between">
                                      <div className="flex-1">
                                        <div className="font-medium text-sm">{curriculum.title}</div>
                                        {curriculum.description && (
                                          <div className="text-xs text-muted-foreground truncate mt-1">
                                            {curriculum.description}
                                          </div>
                                        )}
                                      </div>
                                      {isSelected && (
                                        <Badge variant="secondary" className="ml-2 text-xs">
                                          Selected
                                        </Badge>
                                      )}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </FormControl>
                      <FormDescription>
                        Select which curricula will be included in this batch
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              <FormField
                control={form.control}
                name="instructorId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Instructor (Optional)</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className={fieldSurfaceClass}>
                          <SelectValue placeholder={isLoadingInstructors ? "Loading instructors..." : "Select an instructor"} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className={selectContentClass}>
                        <SelectItem value="none">No Instructor</SelectItem>
                        {isLoadingInstructors ? (
                          <SelectItem value="loading" disabled>Loading instructors...</SelectItem>
                        ) : instructors.length === 0 ? (
                          <SelectItem value="empty" disabled>No instructors available</SelectItem>
                        ) : (
                          instructors.map((instructor) => (
                            <SelectItem key={instructor.id} value={instructor.id}>
                              <div className="flex flex-col">
                                <span>{instructor.name}</span>
                                <span className="text-xs text-muted-foreground">{instructor.email}</span>
                              </div>
                            </SelectItem>
                          ))
                        )}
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
                    <FormLabel>Maximum Enrollments</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        placeholder="25"
                        min="1"
                        max="200"
                        className={fieldSurfaceClass}
                        {...field}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                      />
                    </FormControl>
                    <FormDescription>
                      Maximum number of learners that can enroll in this batch
                    </FormDescription>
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
                      <Input
                        placeholder="e.g., Room 101 or Online"
                        className={fieldSurfaceClass}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="isOnline"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 bg-muted/10 dark:bg-muted/30 border-border/60">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Online Batch</FormLabel>
                      <FormDescription>
                        Enable if this batch will be delivered online
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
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
                      <Input
                        type="date"
                        min={minDate}
                        className={fieldSurfaceClass}
                        {...field}
                      />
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
                      <Input
                        type="date"
                        min={form.watch('startDate') || minDate}
                        className={fieldSurfaceClass}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="schedule"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Schedule</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., Mon, Wed, Fri - 9:00 AM to 12:00 PM"
                        className={fieldSurfaceClass}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Specify when classes will be held (days and times)
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  'Create Batch'
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}