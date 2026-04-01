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
import { apiClient, Course, Curriculum, User, CreateBatchDto, UpdateBatchDto, Batch, UserJoinedBy, UserJoiningStatus } from '@/lib/api-client';
import { toast } from 'sonner';
import { 
  Loader2, 
  Calendar,
  Users,
  GraduationCap,
  MapPin
} from 'lucide-react';

const fieldSurfaceClass =
  'bg-muted/10 dark:bg-muted/25 border-border/60 text-foreground placeholder:text-muted-foreground focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-primary/20';
const selectContentClass = 'bg-background text-foreground border border-border/60';

const batchSchema = z.object({
  name: z.string().min(3, 'Name must be at least 3 characters').max(100, 'Name must be less than 100 characters'),
  description: z.string().optional(),
  courseId: z.string().min(1, 'Course is required'),
  curriculumIds: z.array(z.string()).min(1, 'At least one curriculum must be selected'),
  instructorId: z.string().min(1, 'Instructor is required'),
  maxEnrollments: z.number().min(1, 'Maximum enrollments must be at least 1').max(500, 'Maximum enrollments cannot exceed 500'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  schedule: z.string().optional(),
  location: z.string().optional(),
  isOnline: z.boolean().default(false),
}).refine(
  (data) => {
    if (data.startDate && data.endDate) {
      return new Date(data.startDate) <= new Date(data.endDate);
    }
    return true;
  },
  {
    message: 'End date must be on or after start date',
    path: ['endDate'],
  }
);

type BatchFormData = z.infer<typeof batchSchema>;

interface BatchDrawerProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  batch?: Batch | null; // For editing - if null/undefined, it's create mode
}

export function BatchDrawer({ open, onClose, onSuccess, batch }: BatchDrawerProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [courses, setCourses] = useState<Course[]>([]);
  const [curricula, setCurricula] = useState<Curriculum[]>([]);
  const [instructors, setInstructors] = useState<User[]>([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(false);
  const [isLoadingCurricula, setIsLoadingCurricula] = useState(false);
  const [isLoadingInstructors, setIsLoadingInstructors] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState('');

  const isEditMode = !!batch;

  const form = useForm<BatchFormData>({
    resolver: zodResolver(batchSchema) as any,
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
      
      // If editing, populate form with batch data
      if (batch) {
        // Get instructor ID from either direct field or instructor object
        const instructorId = batch.instructorId || batch.instructor?.id || '';
        
        console.log('Populating form with batch data:', {
          name: batch.name,
          description: batch.description,
          instructorId,
          maxEnrollments: batch.maxEnrollments,
          courseId: batch.courseId
        });
        
        form.reset({
          name: batch.name || '',
          description: batch.description || '',
          courseId: batch.courseId || '',
          curriculumIds: batch.curriculumIds || [], // Use actual curriculum IDs from batch data
          instructorId: instructorId,
          maxEnrollments: batch.maxEnrollments || 25,
          startDate: batch.startDate ? new Date(batch.startDate).toISOString().split('T')[0] : '',
          endDate: batch.endDate ? new Date(batch.endDate).toISOString().split('T')[0] : '',
          schedule: batch.schedule || '',
          location: batch.location || '',
          isOnline: batch.isOnline || false,
        });
        setSelectedCourseId(batch.courseId);
        
        // Force load curricula for the course to ensure proper display
        // We need to load the full curriculum objects even in edit mode
        if (batch.courseId) {
          loadCurricula(batch.courseId);
        }
      }
    } else {
      // Reset form when closing
      form.reset();
      setCourses([]);
      setCurricula([]);
      setInstructors([]);
      setSelectedCourseId('');
    }
  }, [open, batch, form]);

  // Load curricula when course is selected
  useEffect(() => {
    if (selectedCourseId) {
      // Always load curricula when course is selected to get full objects
      // Batch data only contains curriculum IDs, not full objects
      loadCurricula(selectedCourseId);
    } else {
      setCurricula([]);
      form.setValue('curriculumIds', []);
    }
  }, [selectedCourseId, form]);

  const loadCourses = async () => {
    try {
      setIsLoadingCourses(true);
      const response = await apiClient.getCourses({ 
        limit: 100,
        status: 'published' // Only show published courses for batches
      });
      setCourses(response.courses || []);
    } catch (error) {
      console.error('Failed to load courses:', error);
      toast.error('Failed to load courses');
      setCourses([]);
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
      // Get all users and filter by instructor role on frontend
      const response = await apiClient.getUsers({ 
        limit: 100 // Get all users, filter client-side
      });
      
      // Filter users to only include instructors
      // API returns users as direct array, not in response.users
      const allUsers = Array.isArray(response) ? response : (response.users || []);
      const instructorUsers = allUsers.filter(user => user.role !== 'learner');
      
      console.log('All users:', allUsers.length);
      console.log('Instructor users found:', instructorUsers.length, instructorUsers.map(u => u.name));
      
      setInstructors(instructorUsers);
      
      if (instructorUsers.length === 0) {
        console.warn('No instructor users found in response');
        toast.warning('No instructors found. Please contact an admin to create instructor accounts.');
      }
    } catch (error) {
      console.error('Failed to load instructors:', error);
      // Fallback: try to get current user if they're an instructor
      try {
        const currentUser = await apiClient.getCurrentUser();
        if (currentUser && currentUser.role === 'instructor') {
          // Convert AuthUser to User format for compatibility
          const userInstructor: User = {
            ...currentUser,
            phone: currentUser.phone || undefined,
            avatarUrl: currentUser.avatarUrl || undefined,
            isActive: true, // Add missing property for User type
            createdAt: new Date(currentUser.createdAt), // Convert string to Date
            updatedAt: new Date(currentUser.updatedAt),  // Convert string to Date
            joinedBy: UserJoinedBy.SELF_SIGNUP,
            joiningStatus: UserJoiningStatus.INVITATION_ACCEPTED,
          };
          setInstructors([userInstructor]);
        } else {
          setInstructors([]);
          toast.error('Failed to load instructors. Please ensure instructor accounts exist.');
        }
      } catch (fallbackError) {
        console.error('Fallback instructor loading also failed:', fallbackError);
        setInstructors([]);
        toast.error('Failed to load instructors. Please refresh the page.');
      }
    } finally {
      setIsLoadingInstructors(false);
    }
  };

  const handleCourseChange = (courseId: string) => {
    setSelectedCourseId(courseId);
    form.setValue('courseId', courseId);
    form.setValue('curriculumIds', []); // Reset curriculum selection
  };

  const handleCurriculumToggle = (curriculumId: string) => {
    const current = form.getValues('curriculumIds');
    const isSelected = current.includes(curriculumId);
    if (isSelected) {
      form.setValue('curriculumIds', current.filter(id => id !== curriculumId));
    } else {
      form.setValue('curriculumIds', [...current, curriculumId]);
    }
  };

  const handleSelectAllCurricula = () => {
    const allCurriculumIds = curricula.map(c => c.id);
    const current = form.getValues('curriculumIds');
    const isAllSelected = allCurriculumIds.every(id => current.includes(id));
    
    if (isAllSelected) {
      form.setValue('curriculumIds', []); // Deselect all
    } else {
      form.setValue('curriculumIds', allCurriculumIds); // Select all
    }
  };

  const handleSubmit = async (data: BatchFormData) => {
    try {
      setIsSubmitting(true);

      if (isEditMode && batch) {
        // Update existing batch
        const updateDto: UpdateBatchDto = {
          name: data.name,
          description: data.description,
          instructorId: data.instructorId,
          maxEnrollments: data.maxEnrollments,
          startDate: new Date(data.startDate).toISOString(),
          endDate: new Date(data.endDate).toISOString(),
          schedule: data.schedule,
          location: data.location,
          isOnline: data.isOnline,
        };

        await apiClient.updateBatch(batch.id, updateDto);
        toast.success('Batch updated successfully!');
      } else {
        // Create new batch
        const createDto: CreateBatchDto = {
          name: data.name,
          description: data.description,
          courseId: data.courseId,
          curriculumIds: data.curriculumIds,
          instructorId: data.instructorId, // Required field, no fallback to undefined
          maxEnrollments: data.maxEnrollments,
          startDate: new Date(data.startDate).toISOString(),
          endDate: new Date(data.endDate).toISOString(),
          schedule: data.schedule,
          location: data.location,
          isOnline: data.isOnline,
        };

        await apiClient.createBatch(createDto);
        toast.success('Batch created successfully!');
      }

      form.reset();
      onSuccess();
    } catch (error) {
      console.error('Failed to save batch:', error);
      toast.error(
        isEditMode 
          ? 'Failed to update batch. Please try again.'
          : 'Failed to create batch. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      form.reset();
      onClose();
    }
  };

  const selectedCourse = courses.find(c => c.id === selectedCourseId);
  const currentCurriculumIds = form.watch('curriculumIds');
  const isAllCurriculaSelected = curricula.length > 0 && curricula.every(c => currentCurriculumIds.includes(c.id));

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="bg-background text-foreground border border-border/50 max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            {isEditMode ? 'Edit Batch' : 'Create New Batch'}
          </DialogTitle>
          <DialogDescription>
            {isEditMode ? 'Update batch details and settings' : 'Set up a new learning batch for learners. Fill in the details below.'}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
            {/* Basic Information */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Basic Information</h3>
              
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Batch Name *</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., Advanced React Development - Batch 1"
                        className={fieldSurfaceClass}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Choose a descriptive name that helps identify this batch
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Describe the batch objectives, target audience, and any special notes..."
                        className={`${fieldSurfaceClass} min-h-[100px]`}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Optional description to provide context about this batch
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="maxEnrollments"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Maximum Learners *</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="25"
                          min="1"
                          max="500"
                        className={fieldSurfaceClass}
                          {...field}
                          onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : 25)}
                        />
                      </FormControl>
                      <FormDescription>
                        Maximum number of learners that can enroll
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="startDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Start Date *</FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          className={fieldSurfaceClass}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        When the batch begins
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="endDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>End Date *</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        className={fieldSurfaceClass}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      When the batch ends
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Course and Instructor */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Course & Instructor</h3>
              
              <FormField
                control={form.control}
                name="courseId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Course *</FormLabel>
                    <Select 
                      onValueChange={handleCourseChange} 
                      value={field.value}
                      disabled={isLoadingCourses}
                    >
                      <FormControl>
                        <SelectTrigger className={fieldSurfaceClass}>
                          <SelectValue placeholder="Select a course" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className={`glass-panel ${selectContentClass}`}>
                        {isLoadingCourses ? (
                          <SelectItem value="loading" disabled>
                            <div className="flex items-center space-x-2">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>Loading courses...</span>
                            </div>
                          </SelectItem>
                        ) : courses.length === 0 ? (
                          <SelectItem value="empty" disabled>No published courses available</SelectItem>
                        ) : (
                          courses.map((course) => (
                            <SelectItem key={course.id} value={course.id}>
                              <div className="flex items-center space-x-2">
                                <GraduationCap className="h-4 w-4" />
                                <span>{course.title}</span>
                                {course.level && (
                                  <Badge variant="outline" className="text-xs">
                                    {course.level}
                                  </Badge>
                                )}
                              </div>
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      Choose the course this batch will be based on
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="instructorId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Instructor *</FormLabel>
                    <Select 
                      onValueChange={field.onChange} 
                      value={field.value}
                      disabled={isLoadingInstructors}
                    >
                      <FormControl>
                        <SelectTrigger className={fieldSurfaceClass}>
                          <SelectValue placeholder="Select an instructor" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className={`glass-panel ${selectContentClass}`}>
                        {isLoadingInstructors ? (
                          <SelectItem value="loading" disabled>
                            <div className="flex items-center space-x-2">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>Loading instructors...</span>
                            </div>
                          </SelectItem>
                        ) : instructors.length === 0 ? (
                          <SelectItem value="empty" disabled>No instructors available</SelectItem>
                        ) : (
                          instructors.map((instructor) => (
                            <SelectItem key={instructor.id} value={instructor.id}>
                              <div className="flex items-center space-x-2">
                                <Users className="h-4 w-4" />
                                <span>{instructor.name || instructor.email}</span>
                              </div>
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      Choose the instructor who will lead this batch
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Curriculum Selection */}
              {selectedCourseId && (
                <FormField
                  control={form.control}
                  name="curriculumIds"
                  render={() => (
                    <FormItem>
                      <div className="flex items-center justify-between">
                        <FormLabel>Curricula *</FormLabel>
                        {curricula.length > 0 && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleSelectAllCurricula}
                            className="text-xs"
                          >
                            {isAllCurriculaSelected ? 'Deselect All' : 'Select All'}
                          </Button>
                        )}
                      </div>
                      
                      {isLoadingCurricula ? (
                        <div className="flex items-center space-x-2 p-4 border border-border/60 rounded-lg bg-muted/10 dark:bg-muted/25">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span className="text-sm text-muted-foreground">Loading curricula...</span>
                        </div>
                      ) : curricula.length === 0 ? (
                        <div className="p-4 border border-border/60 rounded-lg text-center text-muted-foreground bg-muted/10 dark:bg-muted/25">
                          <p className="text-sm">No curricula available for this course</p>
                          <p className="text-xs mt-1">The course needs to have curricula before creating batches</p>
                        </div>
                      ) : (
                        <div className="space-y-2 border border-border/60 rounded-lg p-4 max-h-48 overflow-y-auto bg-muted/10 dark:bg-muted/25">
                          {curricula.map((curriculum) => {
                            const isSelected = currentCurriculumIds.includes(curriculum.id);
                            return (
                              <div 
                                key={curriculum.id} 
                                className={`flex items-start space-x-3 p-2 rounded-lg border cursor-pointer transition-colors ${
                                  isSelected 
                                    ? 'border-primary bg-primary/5 dark:bg-primary/15 shadow-sm' 
                                    : 'border-border/60 hover:border-border hover:bg-muted/20'
                                }`}
                                onClick={() => handleCurriculumToggle(curriculum.id)}
                              >
                                <div className={`w-4 h-4 rounded border-2 mt-1 flex items-center justify-center ${
                                  isSelected 
                                    ? 'border-primary bg-primary' 
                                    : 'border-border/50'
                                }`}>
                                  {isSelected && (
                                    <div className="w-2 h-2 bg-white rounded-sm" />
                                  )}
                                </div>
                                <div className="space-y-1 flex-1">
                                  <div className="font-medium text-foreground text-sm">{curriculum.title}</div>
                                  {curriculum.description && (
                                    <div className="text-xs text-muted-foreground">
                                      {curriculum.description}
                                    </div>
                                  )}
                                  <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                                    <span>Day {curriculum.day}</span>
                                    <span>•</span>
                                    <span>{curriculum.duration} minutes</span>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                      
                      <FormDescription>
                        Select which curricula should be included in this batch
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>

            {/* Additional Settings */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Additional Settings</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="schedule"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Schedule</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., Mon-Fri 9AM-5PM"
                            className={fieldSurfaceClass}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Optional schedule information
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
                          placeholder="e.g., Conference Room A"
                            className={fieldSurfaceClass}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Optional location details
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="isOnline"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                    <div className="space-y-1 leading-none">
                      <FormLabel>
                        Online Delivery
                      </FormLabel>
                      <FormDescription>
                        Enable for virtual/remote batches
                      </FormDescription>
                    </div>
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
                className="border-primary"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {isEditMode ? 'Updating Batch...' : 'Creating Batch...'}
                  </>
                ) : (
                  <>
                    <Users className="mr-2 h-4 w-4" />
                    {isEditMode ? 'Update Batch' : 'Create Batch'}
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
