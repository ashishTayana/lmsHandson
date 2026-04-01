'use client';

import { useState, useEffect, useRef } from 'react';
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
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  apiClient, 
  Course, 
  UpdateCourseDto, 
  CourseLevel, 
  CourseStatus 
} from '@/lib/api-client';
import { toast } from 'sonner';
import { 
  Loader2, 
  Upload, 
  Save, 
  X, 
  FileImage,
  AlertCircle,
  RefreshCw
} from 'lucide-react';

const fieldSurfaceClass =
  'bg-muted/10 dark:bg-muted/30 border-border/60 text-foreground placeholder:text-muted-foreground focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-primary/20';
const selectContentClass = 'bg-background text-foreground border border-border/60';

const COURSE_CATEGORIES = [
  "Webinar",
  "Workshop",
  "AI Automation",
  "HR",
  "Acumatica",
] as const;

const editCourseSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(200, 'Title must be less than 200 characters'),
  description: z.string().max(1000, 'Description must be less than 1000 characters').optional(),
  level: z.nativeEnum(CourseLevel, { message: 'Please select a course level' }),
  priceINR: z.number().min(0, 'Price must be non-negative').optional(),
  category: z.string().optional(),
  status: z.nativeEnum(CourseStatus, { message: 'Please select a course status' }),
  isPublished: z.boolean(),
});

type EditCourseFormData = z.infer<typeof editCourseSchema>;

interface EditCourseDialogProps {
  open: boolean;
  course: Course | null;
  onClose: () => void;
  onSuccess: () => void;
}

interface FileUploadState {
  file: File | null;
  preview: string | null;
  uploading: boolean;
  progress: number;
  error: string | null;
  uploaded: boolean;
  url: string | null;
}

interface CourseDataState {
  loading: boolean;
  error: string | null;
  course: Course | null;
}

export function EditCourseDialog({ open, course, onClose, onSuccess }: EditCourseDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fileState, setFileState] = useState<FileUploadState>({
    file: null,
    preview: null,
    uploading: false,
    progress: 0,
    error: null,
    uploaded: false,
    url: null,
  });
  const [courseData, setCourseData] = useState<CourseDataState>({
    loading: false,
    error: null,
    course: null,
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<EditCourseFormData>({
    resolver: zodResolver(editCourseSchema),
    defaultValues: {
      title: '',
      description: '',
      level: CourseLevel.BEGINNER,
      priceINR: 0,
      category: undefined,
      status: CourseStatus.DRAFT,
      isPublished: false,
    },
  });

  // Watch for changes to isPublished and sync with status
  const watchIsPublished = form.watch('isPublished');
  const watchStatus = form.watch('status');
  
  useEffect(() => {
    if (watchIsPublished) {
      form.setValue('status', CourseStatus.PUBLISHED);
    } else {
      form.setValue('status', CourseStatus.DRAFT);
    }
  }, [watchIsPublished, form]);

  // Watch for changes to status and sync with isPublished
  useEffect(() => {
    if (watchStatus === CourseStatus.PUBLISHED) {
      form.setValue('isPublished', true);
    } else {
      form.setValue('isPublished', false);
    }
  }, [watchStatus, form]);

  // Fetch course data when dialog opens
  useEffect(() => {
    const fetchCourseData = async () => {
      if (!course?.id || !open) return;

      try {
        setCourseData({ loading: true, error: null, course: null });
        
        // Fetch fresh course data with all details
        const freshCourse = await apiClient.getCourse(course.id, true);
        
        setCourseData({ loading: false, error: null, course: freshCourse });

        // Pre-populate form with fresh course data
        form.reset({
          title: freshCourse.title || '',
          description: freshCourse.description || '',
          level: (freshCourse.level as CourseLevel) || CourseLevel.BEGINNER,
          priceINR: freshCourse.priceINR || 0,
          category: (freshCourse as any).category || undefined,
          status: (freshCourse.status as CourseStatus) || CourseStatus.DRAFT,
          isPublished: freshCourse.isPublished || false,
        });

        // If course has cover image, show it
        if (freshCourse.coverUrl) {
          setFileState(prev => ({
            ...prev,
            preview: freshCourse.coverUrl!,
            uploaded: true,
            url: freshCourse.coverUrl!,
            file: null,
          }));
        }
      } catch (error) {
        console.error('Failed to fetch course data:', error);
        setCourseData({ 
          loading: false, 
          error: error instanceof Error ? error.message : 'Failed to load course data',
          course: null 
        });
      }
    };

    fetchCourseData();
  }, [course?.id, open, form]);

  const handleFileSelect = (file: File) => {
    // Validate file type
    if (!file.type.startsWith('image/')) {
      setFileState(prev => ({
        ...prev,
        error: 'Please select a valid image file (JPG, PNG, GIF, etc.)',
      }));
      return;
    }

    // Validate file size (5MB limit)
    if (file.size > 5 * 1024 * 1024) {
      setFileState(prev => ({
        ...prev,
        error: 'File size must be less than 5MB',
      }));
      return;
    }

    // Create preview
    const reader = new FileReader();
    reader.onload = () => {
      setFileState(prev => ({
        ...prev,
        file,
        preview: reader.result as string,
        error: null,
        uploaded: false,
        url: null,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault();
  };

  const removeFile = () => {
    setFileState({
      file: null,
      preview: null,
      uploading: false,
      progress: 0,
      error: null,
      uploaded: false,
      url: null,
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const uploadFile = async (courseId: string): Promise<string | null> => {
    if (!fileState.file) return null;

    try {
      setFileState(prev => ({ ...prev, uploading: true, progress: 0, error: null }));

      // Get presigned URL
      const uploadData = await apiClient.getCourseCoverUploadUrl({
        courseId,
        fileName: fileState.file.name,
        contentType: fileState.file.type,
      });

      setFileState(prev => ({ ...prev, progress: 30 }));

      // Upload directly to S3 with presigned POST
      const formData = new FormData();
      
      // Add all fields from presigned URL (order matters for S3)
      Object.entries(uploadData.fields).forEach(([key, value]) => {
        formData.append(key, String(value));
      });
      
      // Add the file last (required for S3 presigned POST)
      formData.append('file', fileState.file!);

      const response = await fetch(uploadData.url, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const responseText = await response.text();
        console.error('Upload failed:', response.status, response.statusText, responseText);
        throw new Error(`Upload failed: ${response.statusText}`);
      }

      const publicUrl = uploadData.publicUrl;

      setFileState(prev => ({
        ...prev,
        uploading: false,
        uploaded: true,
        url: publicUrl,
        progress: 100,
      }));

      return publicUrl;
    } catch (error) {
      console.error('File upload failed:', error);
      setFileState(prev => ({
        ...prev,
        uploading: false,
        error: error instanceof Error ? error.message : 'Upload failed',
        progress: 0,
      }));
      return null;
    }
  };

  const handleSubmit = async (data: EditCourseFormData) => {
    if (!courseData.course?.id) return;

    try {
      setIsSubmitting(true);

      // Create update data using the correct field names expected by backend
      const updateData: UpdateCourseDto = {
        title: data.title,
        summary: data.description || '',
        level: data.level,
        priceINR: data.priceINR,
        category: data.category,
        status: data.status,
        isPublished: data.isPublished,
      };

      // Upload new cover image if selected
      let coverUrl = null;
      if (fileState.file) {
        coverUrl = await uploadFile(courseData.course.id);
        if (coverUrl) {
          updateData.coverUrl = coverUrl;
        }
      } else if (fileState.url) {
        // Keep existing cover URL if no new file
        updateData.coverUrl = fileState.url;
      }

      // Update course
      const updatedCourse = await apiClient.updateCourse(courseData.course.id, updateData);

      toast.success(
        <div>
          <div className="font-medium">Course updated successfully!</div>
          <div className="text-sm text-muted-foreground">
            {updatedCourse.title} has been updated.
          </div>
        </div>
      );

      onSuccess();
    } catch (error) {
      console.error('Failed to update course:', error);
      toast.error(
        <div>
          <div className="font-medium">Failed to update course</div>
          <div className="text-sm text-muted-foreground">
            {error instanceof Error ? error.message : 'Please try again.'}
          </div>
        </div>
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting) {
      form.reset();
      setFileState({
        file: null,
        preview: null,
        uploading: false,
        progress: 0,
        error: null,
        uploaded: false,
        url: null,
      });
      setCourseData({ loading: false, error: null, course: null });
      onClose();
    }
  };

  const retryLoadCourse = () => {
    if (course?.id) {
      // Trigger refetch by updating the effect dependency
      setCourseData({ loading: false, error: null, course: null });
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="bg-background text-foreground border border-border/50 max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">Edit Course</DialogTitle>
          <DialogDescription>
            Update the course information. Changes will be reflected immediately.
          </DialogDescription>
        </DialogHeader>

        {courseData.loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="text-center space-y-4">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
              <p className="text-sm text-muted-foreground">Loading course data...</p>
            </div>
          </div>
        ) : courseData.error ? (
          <div className="text-center space-y-4 py-8">
            <AlertCircle className="w-12 h-12 text-destructive mx-auto" />
            <div>
              <h3 className="text-lg font-medium">Failed to load course data</h3>
              <p className="text-sm text-muted-foreground mt-1">{courseData.error}</p>
            </div>
            <Button onClick={retryLoadCourse} variant="outline" size="sm">
              <RefreshCw className="w-4 h-4 mr-2" />
              Try Again
            </Button>
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
              {/* Basic Information */}
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Basic Information</h3>
                
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Course Title *</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., Introduction to React Development"
                          className={fieldSurfaceClass}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        A clear, descriptive title for your course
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
                      <FormLabel>Course Description</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Describe what learners will learn in this course..."
                          className={`${fieldSurfaceClass} min-h-[100px]`}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Provide a clear and engaging description of the course content (optional)
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="level"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Course Level *</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className={fieldSurfaceClass}>
                              <SelectValue placeholder="Select difficulty level" />
                            </SelectTrigger>
                          </FormControl>
                        <SelectContent className={selectContentClass}>
                            <SelectItem value={CourseLevel.BEGINNER}>
                              <div className="flex items-center space-x-2">
                                <Badge variant="secondary" className="bg-green-100 text-green-800">Beginner</Badge>
                              </div>
                            </SelectItem>
                            <SelectItem value={CourseLevel.INTERMEDIATE}>
                              <div className="flex items-center space-x-2">
                                <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">Intermediate</Badge>
                              </div>
                            </SelectItem>
                            <SelectItem value={CourseLevel.ADVANCED}>
                              <div className="flex items-center space-x-2">
                                <Badge variant="secondary" className="bg-red-100 text-red-800">Advanced</Badge>
                              </div>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Status *</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className={fieldSurfaceClass}>
                              <SelectValue placeholder="Select status" />
                            </SelectTrigger>
                          </FormControl>
                        <SelectContent className={selectContentClass}>
                            <SelectItem value={CourseStatus.DRAFT}>
                              <div className="flex items-center space-x-2">
                                <Badge variant="secondary" className="bg-gray-100 text-gray-800">Draft</Badge>
                              </div>
                            </SelectItem>
                            <SelectItem value={CourseStatus.PUBLISHED}>
                              <div className="flex items-center space-x-2">
                                <Badge variant="secondary" className="bg-green-100 text-green-800">Published</Badge>
                              </div>
                            </SelectItem>
                            <SelectItem value={CourseStatus.ARCHIVED}>
                              <div className="flex items-center space-x-2">
                                <Badge variant="secondary" className="bg-red-100 text-red-800">Archived</Badge>
                              </div>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="priceINR"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Price (INR)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="0"
                            min="0"
                            step="0.01"
                            className={fieldSurfaceClass}
                            {...field}
                            onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : 0)}
                          />
                        </FormControl>
                        <FormDescription>
                          Set to 0 for free courses
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className={fieldSurfaceClass}>
                            <SelectValue placeholder="Select a category (optional)" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className={`glass-panel ${selectContentClass}`}>
                          {COURSE_CATEGORIES.map((category) => (
                            <SelectItem key={category} value={category}>
                              {category}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        Choose a category for the course (optional)
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="isPublished"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <input
                          type="checkbox"
                          checked={field.value}
                          onChange={field.onChange}
                          className="mt-1"
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>
                          Published
                        </FormLabel>
                        <FormDescription>
                          Make this course visible to learners. You can change this later.
                        </FormDescription>
                      </div>
                    </FormItem>
                  )}
                />
              </div>

              {/* Cover Image Upload */}
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Course Cover Image</h3>
                
                <Card className="border-dashed border-2 border-border/50 hover:border-primary/50 transition-colors bg-muted/5 dark:bg-muted/25">
                  <CardContent className="p-6">
                    {!fileState.preview ? (
                      <div
                        className="text-center space-y-4 cursor-pointer"
                        onDrop={handleDrop}
                        onDragOver={handleDragOver}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                          <Upload className="w-8 h-8 text-primary" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">Upload course cover image</p>
                          <p className="text-xs text-muted-foreground">
                            Drag & drop an image here, or click to browse
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Supports: JPG, PNG, GIF • Max size: 5MB
                          </p>
                        </div>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleFileInputChange}
                          className="hidden"
                        />
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="relative">
                          <img
                            src={fileState.preview}
                            alt="Course cover preview"
                            className="w-full h-48 object-cover rounded-lg"
                          />
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            className="absolute top-2 right-2"
                            onClick={removeFile}
                            disabled={fileState.uploading}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                        
                        {fileState.uploading && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-sm">
                              <span>Uploading...</span>
                              <span>{fileState.progress}%</span>
                            </div>
                            <Progress value={fileState.progress} />
                          </div>
                        )}

                        {fileState.uploaded && !fileState.file && (
                          <div className="flex items-center space-x-2 text-sm text-blue-600">
                            <FileImage className="w-4 h-4" />
                            <span>Current course cover</span>
                          </div>
                        )}

                        {fileState.uploaded && fileState.file && (
                          <div className="flex items-center space-x-2 text-sm text-green-600">
                            <FileImage className="w-4 h-4" />
                            <span>Upload complete!</span>
                          </div>
                        )}
                      </div>
                    )}

                    {fileState.error && (
                      <div className="mt-4 flex items-center space-x-2 text-sm text-destructive">
                        <AlertCircle className="w-4 h-4" />
                        <span>{fileState.error}</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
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
                  disabled={isSubmitting || fileState.uploading || courseData.loading}
                  className="border-primary"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Updating Course...
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Update Course
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}