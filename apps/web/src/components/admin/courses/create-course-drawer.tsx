'use client';

import { useState, useRef, useEffect } from 'react';
import { useForm, SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { apiClient, Course, CreateCourseDto, CourseLevel } from '@/lib/api-client';
import { toast } from 'sonner';
import { 
  Loader2, 
  Upload, 
  Image as ImageIcon, 
  X, 
  FileImage,
  AlertCircle,
  Plus,
  Save,
  ArrowLeft,
  DollarSign
} from 'lucide-react';

const createCourseSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(200, 'Title must be less than 200 characters'),
  summary: z.string().max(1000, 'Summary must be less than 1000 characters').optional(),
  level: z.nativeEnum(CourseLevel, { message: 'Please select a course level' }),
  priceINR: z.number().min(0, 'Price must be non-negative').optional(),
  isPublished: z.boolean(),
});

type CreateCourseFormData = z.infer<typeof createCourseSchema>;

interface CreateCourseDrawerProps {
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

export function CreateCourseDrawer({ open, onClose, onSuccess }: CreateCourseDrawerProps) {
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
      summary: '',
      level: CourseLevel.BEGINNER,
      priceINR: 0,
      isPublished: false,
    },
  });

  // Handle ESC key to close drawer
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        handleClose();
      }
    };

    if (open) {
      document.addEventListener('keydown', handleEscape);
      // Prevent body scroll when drawer is open
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [open]);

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

  // Upload-first workflow: Upload file BEFORE creating course
  const uploadFileFirst = async (): Promise<string | null> => {
    if (!fileState.file) return null;

    try {
      setFileState(prev => ({ ...prev, uploading: true, progress: 0, error: null }));

      // Step 1: Get presigned URL for course cover upload (upload-first workflow)
      // Note: Using generic upload since courseId doesn't exist yet
      const presignedData = await apiClient.getGenericUploadUrl(
        fileState.file.name,
        fileState.file.type,
        'course-covers'
      );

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
        progress: 100,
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

      // UPLOAD-FIRST WORKFLOW: Upload image first, then create course with coverUrl
      let coverUrl = null;
      if (fileState.file && !fileState.uploaded) {
        try {
          toast.info('Uploading cover image...');
          coverUrl = await uploadFileFirst();
          if (!coverUrl) {
            throw new Error('Failed to upload cover image');
          }
          toast.success('Cover image uploaded successfully!');
        } catch (uploadError) {
          console.error('Cover image upload failed:', uploadError);
          toast.error('Failed to upload cover image. Please try again.');
          return;
        }
      } else if (fileState.uploaded && fileState.url) {
        // Use previously uploaded image
        coverUrl = fileState.url;
      }

      // Create course data with cover URL included
      const courseData: CreateCourseDto = {
        title: data.title,
        summary: data.summary || '',
        level: data.level,
        priceINR: data.priceINR,
        isPublished: data.isPublished,
        ...(coverUrl && { coverUrl })
      };

      // Create course with cover URL already attached
      const course = await apiClient.createCourse(courseData);

      toast.success(
        <div>
          <div className="font-medium">Course created successfully!</div>
          <div className="text-sm text-muted-foreground">
            {course.title} has been added to your courses.
            {coverUrl && ' Cover image uploaded successfully!'}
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
      // Check if form has unsaved changes
      const hasChanges = form.formState.isDirty || fileState.file;
      
      if (hasChanges) {
        if (!confirm('You have unsaved changes. Are you sure you want to close?')) {
          return;
        }
      }
      
      form.reset();
      removeFile();
      onClose();
    }
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      handleClose();
    }
  };

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div 
        className={`fixed inset-0 bg-black/50 z-50 transition-opacity duration-300 ${
          open ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={handleBackdropClick}
      />

      {/* Modal Container - Centered */}
      <div 
        className={`fixed inset-0 z-[60] flex items-center justify-center p-4 transition-opacity duration-300 ${
          open ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Modal Content */}
        <div 
          className={`bg-background rounded-lg shadow-2xl w-full max-w-4xl max-h-[96vh] transform transition-all duration-300 ease-out flex flex-col ${
            open ? 'scale-100 translate-y-0' : 'scale-95 translate-y-4'
          }`}
        >
          {/* Header */}
          <div className="flex-shrink-0 flex items-center justify-between p-6 border-b border-border/50 rounded-t-lg">
          <div className="flex items-center space-x-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClose}
              disabled={isSubmitting}
              className="p-2"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h2 className="text-2xl font-bold text-foreground">Create New Course</h2>
              <p className="text-sm text-muted-foreground">
                Build engaging content for your learners
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClose}
            disabled={isSubmitting}
            className="p-2"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

          {/* Form Content */}
          <div className="flex-1 overflow-y-auto">
            <div className="p-6">
            <Form {...form}>
              <form id="course-form" onSubmit={form.handleSubmit(handleSubmit)} className="space-y-8">
                {/* Basic Information Section */}
                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-semibold text-foreground mb-2">Basic Information</h3>
                    <p className="text-sm text-muted-foreground">
                      Essential details about your course
                    </p>
                  </div>
                  
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-base font-medium">Course Title *</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., Introduction to React Development"
                            className="h-12 text-base border-border/50 focus:border-primary/50 bg-background"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Choose a clear, descriptive title that accurately represents your course content
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="summary"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-base font-medium">Course Summary</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Describe what learners will learn in this course. Include key learning outcomes, prerequisites, and what makes this course valuable..."
                            className="min-h-[120px] text-base border-border/50 focus:border-primary/50 bg-background resize-none"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          A compelling summary helps learners understand the value and content of your course (optional but recommended)
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="level"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-base font-medium">Course Level *</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger className="h-12 text-base border-border/50 focus:border-primary/50 bg-background">
                                <SelectValue placeholder="Select difficulty level" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className="bg-background border-border/50">
                              <SelectItem value={CourseLevel.BEGINNER}>
                                <div className="flex items-center space-x-2">
                                  <Badge variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                                    Beginner
                                  </Badge>
                                  <span className="text-muted-foreground text-sm">No prior experience needed</span>
                                </div>
                              </SelectItem>
                              <SelectItem value={CourseLevel.INTERMEDIATE}>
                                <div className="flex items-center space-x-2">
                                  <Badge variant="secondary" className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">
                                    Intermediate
                                  </Badge>
                                  <span className="text-muted-foreground text-sm">Some experience required</span>
                                </div>
                              </SelectItem>
                              <SelectItem value={CourseLevel.ADVANCED}>
                                <div className="flex items-center space-x-2">
                                  <Badge variant="secondary" className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
                                    Advanced
                                  </Badge>
                                  <span className="text-muted-foreground text-sm">Expert level content</span>
                                </div>
                              </SelectItem>
                            </SelectContent>
                          </Select>
                          <FormDescription>
                            Choose the appropriate skill level for your target audience
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="priceINR"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-base font-medium">Price (INR)</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₹</span>
                              <Input
                                type="number"
                                placeholder="0"
                                min="0"
                                step="0.01"
                                className="h-12 pl-8 text-base border-border/50 focus:border-primary/50 bg-background"
                                {...field}
                                onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : 0)}
                              />
                            </div>
                          </FormControl>
                          <FormDescription>
                            Set to 0 for free courses. You can change this later.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <Separator className="my-8" />

                {/* Publishing Options Section */}
                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-semibold text-foreground mb-2">Publishing Options</h3>
                    <p className="text-sm text-muted-foreground">
                      Control when your course becomes available to learners
                    </p>
                  </div>

                  <FormField
                    control={form.control}
                    name="isPublished"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border border-border/50 p-4 bg-muted/20">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base font-medium">
                            Publish Immediately
                          </FormLabel>
                          <FormDescription>
                            Make this course visible to learners right away. You can change this later from the course settings.
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            className="data-[state=checked]:bg-primary"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>

                <Separator className="my-8" />

                {/* Cover Image Upload Section */}
                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-semibold text-foreground mb-2">Course Cover Image</h3>
                    <p className="text-sm text-muted-foreground">
                      Add an attractive cover image to make your course stand out
                    </p>
                  </div>
                  
                  <Card className="border-dashed border-2 border-border/50 hover:border-primary/50 transition-colors bg-muted/10">
                    <CardContent className="p-8">
                      {!fileState.preview ? (
                        <div
                          className="text-center space-y-6 cursor-pointer group"
                          onDrop={handleDrop}
                          onDragOver={handleDragOver}
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <div className="mx-auto w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                            <Upload className="w-10 h-10 text-primary" />
                          </div>
                          <div className="space-y-2">
                            <p className="text-lg font-medium">Upload course cover image</p>
                            <p className="text-sm text-muted-foreground">
                              Drag & drop an image here, or click to browse
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Recommended: 1200×600px • Supports: JPG, PNG, GIF • Max size: 5MB
                            </p>
                          </div>
                          <Button type="button" variant="outline" className="pointer-events-none">
                            <Plus className="mr-2 h-4 w-4" />
                            Choose Image
                          </Button>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleFileInputChange}
                            className="hidden"
                          />
                        </div>
                      ) : (
                        <div className="space-y-6">
                          <div className="relative group">
                            <img
                              src={fileState.preview}
                              alt="Course cover preview"
                              className="w-full h-64 object-cover rounded-lg border border-border/20"
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center">
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={removeFile}
                                disabled={fileState.uploading}
                                className="bg-red-600 hover:bg-red-700"
                              >
                                <X className="w-4 h-4 mr-2" />
                                Remove Image
                              </Button>
                            </div>
                          </div>
                          
                          {fileState.uploading && (
                            <div className="space-y-3">
                              <div className="flex items-center justify-between text-sm">
                                <span className="font-medium">Uploading image...</span>
                                <span className="text-muted-foreground">{fileState.progress}%</span>
                              </div>
                              <Progress value={fileState.progress} className="h-2" />
                            </div>
                          )}

                          {fileState.uploaded && (
                            <div className="flex items-center space-x-2 text-sm text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 p-3 rounded-lg">
                              <FileImage className="w-4 h-4" />
                              <span className="font-medium">Upload complete! Image ready for course creation.</span>
                            </div>
                          )}
                        </div>
                      )}

                      {fileState.error && (
                        <div className="mt-4 flex items-center space-x-2 text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
                          <AlertCircle className="w-4 h-4" />
                          <span>{fileState.error}</span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

              </form>
            </Form>
            </div>
          </div>
          
          {/* Action Buttons - Fixed at bottom */}
          <div className="flex-shrink-0 flex items-center justify-between p-6 border-t border-border/50 bg-background rounded-b-lg">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
              className="h-12 px-6"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="course-form"
              disabled={isSubmitting || fileState.uploading}
              className="h-12 px-8 bg-primary hover:bg-primary/90"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating Course...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Create Course
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}