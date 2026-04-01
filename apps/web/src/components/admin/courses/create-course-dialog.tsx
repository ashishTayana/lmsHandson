'use client';

import { useState, useRef } from 'react';
import { useForm, SubmitHandler } from 'react-hook-form';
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
import { apiClient, Course, CreateCourseDto, CourseLevel } from '@/lib/api-client';
import { useAuth } from '@/contexts/msal-auth-provider';
import { toast } from 'sonner';
import { 
  Loader2, 
  Upload, 
  Image as ImageIcon, 
  X, 
  FileImage,
  AlertCircle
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

const createCourseSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(200, 'Title must be less than 200 characters'),
  description: z.string().max(1000, 'Description must be less than 1000 characters').optional(),
  level: z.nativeEnum(CourseLevel, { message: 'Please select a course level' }),
  priceINR: z.number().min(0, 'Price must be non-negative').optional(),
  category: z.string().optional(),
  isPublished: z.boolean(),
});

type CreateCourseFormData = z.infer<typeof createCourseSchema>;

interface CreateCourseDialogProps {
  open: boolean;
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

export function CreateCourseDialog({ open, onClose, onSuccess }: CreateCourseDialogProps) {
  const { user } = useAuth();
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
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<CreateCourseFormData>({
    resolver: zodResolver(createCourseSchema),
    defaultValues: {
      title: '',
      description: '',
      level: CourseLevel.BEGINNER,
      priceINR: 0,
      category: undefined,
      isPublished: false,
    },
  });

  const handleFileSelect = (file: File) => {
    // Validate file type
    if (!file.type.startsWith('image/')) {
      setFileState(prev => ({
        ...prev,
        error: 'Please select a valid image file (JPG, PNG, GIF, etc.)',
      }));
      return;
    }

    // Validate file size (20MB limit)
    if (file.size > 20 * 1024 * 1024) {
      setFileState(prev => ({
        ...prev,
        error: 'File size must be less than 20MB',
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

  // New workflow: Upload cover image AFTER course creation using courseId
  const uploadCoverImage = async (courseId: string): Promise<string | null> => {
    if (!fileState.file) return null;

    try {
      setFileState(prev => ({ ...prev, uploading: true, progress: 0, error: null }));

      // Step 1: Get presigned URL for course cover with courseId
      const presignedData = await apiClient.getCourseCoverUploadUrl({
        courseId,
        fileName: fileState.file.name,
        contentType: fileState.file.type
      });

      setFileState(prev => ({ ...prev, progress: 30 }));

      // Step 2: Upload directly to S3 with AWS SDK presigned POST
      const formData = new FormData();
      
      // Add all fields from presigned URL (order matters for S3)
      Object.entries(presignedData.fields).forEach(([key, value]) => {
        formData.append(key, String(value));
      });
      
      // Add the file last (required for S3 presigned POST)
      formData.append('file', fileState.file!);

      const response = await fetch(presignedData.url, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const responseText = await response.text();
        console.error('Upload failed:', response.status, response.statusText, responseText);
        throw new Error(`Upload failed: ${response.statusText}`);
      }

      setFileState(prev => ({
        ...prev,
        uploading: false,
        uploaded: true,
        url: presignedData.publicUrl,
        progress: 70,
      }));

      return presignedData.publicUrl;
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

  const handleSubmit = async (data: CreateCourseFormData) => {
    try {
      setIsSubmitting(true);

      // NEW WORKFLOW: Create course first, then upload cover image with courseId
      
      // Step 1: Create course without cover image
      const courseData: CreateCourseDto = {
        title: data.title,
        summary: data.description || '',
        level: data.level,
        priceINR: data.priceINR,
        category: data.category,
        isPublished: data.isPublished,
        instructorId: user?.id, // Auto-populate instructor ID from current user
      };

      toast.info('Creating course...');
      const course = await apiClient.createCourse(courseData);
      
      // Step 2: Upload cover image if provided
      let coverImageUrl = null;
      if (fileState.file) {
        try {
          toast.info('Uploading cover image...');
          setFileState(prev => ({ ...prev, progress: 50 }));
          
          coverImageUrl = await uploadCoverImage(course.id);
          if (!coverImageUrl) {
            throw new Error('Failed to upload cover image');
          }
          
          setFileState(prev => ({ ...prev, progress: 90 }));
          
          // Step 3: PATCH the course with cover image URL
          toast.info('Saving cover image...');
          await apiClient.updateCourse(course.id, { 
            coverUrl: coverImageUrl 
          });
          
          setFileState(prev => ({ ...prev, progress: 100 }));
          toast.success('Cover image uploaded successfully!');
        } catch (uploadError) {
          console.error('Cover image upload failed:', uploadError);
          toast.warning(
            <div>
              <div className="font-medium">Course created, but cover image failed</div>
              <div className="text-sm text-muted-foreground">
                You can add a cover image later by editing the course.
              </div>
            </div>
          );
          // Don't return here - course was created successfully
        }
      }

      toast.success(
        <div>
          <div className="font-medium">Course created successfully!</div>
          <div className="text-sm text-muted-foreground">
            {course.title} has been added to your courses.
            {coverImageUrl ? ' Cover image uploaded successfully!' : ''}
          </div>
        </div>
      );

      form.reset();
      removeFile();
      onSuccess();
    } catch (error) {
      console.error('Failed to create course:', error);
      toast.error(
        <div>
          <div className="font-medium">Failed to create course</div>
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
      removeFile();
      onClose();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="bg-background text-foreground border border-border/50 max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">Create New Course</DialogTitle>
          <DialogDescription>
            Add a new course to your learning management system. Fill in the details below.
          </DialogDescription>
        </DialogHeader>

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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="level"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Course Level *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger className={fieldSurfaceClass}>
                            <SelectValue placeholder="Select difficulty level" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className={`glass-panel ${selectContentClass}`}>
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
                        Publish immediately
                      </FormLabel>
                      <FormDescription>
                        Make this course visible to learners right away. You can change this later.
                      </FormDescription>
                    </div>
                  </FormItem>
                )}
              />
            </div>

            {/* Cover Image Upload */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Course Cover Image</h3>
              
              <Card className="border-dashed border-2 border-border/50 hover:border-primary/50 transition-colors">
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

                      {fileState.uploaded && (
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
                disabled={isSubmitting || fileState.uploading}
                className="border-primary"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating Course...
                  </>
                ) : (
                  <>
                    <ImageIcon className="mr-2 h-4 w-4" />
                    Create Course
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