'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { 
  Edit, 
  Trash2, 
  Archive, 
  Eye, 
  Globe,
  Lock,
  Calendar,
  Clock,
  Users,
  BookOpen,
  Award,
  Star,
  DollarSign,
  FileText,
  Image,
  AlertCircle,
  CheckCircle,
  XCircle,
  RefreshCw,
  Layers,
  FolderOpen,
  PlayCircle
} from 'lucide-react';
import { 
  apiClient, 
  Course, 
  CourseStatus, 
  CourseLevel,
  UpdateCourseDto 
} from '@/lib/api-client';
import { toast } from 'sonner';
import { EditCourseDialog } from './edit-course-dialog';
import { DeleteCourseDialog } from './delete-course-dialog';

interface CourseDetailsTabProps {
  course: Course;
  onUpdate: (updatedCourse: Course) => void;
  onRefresh: () => void;
}

const statusColors = {
  [CourseStatus.DRAFT]: 'bg-warning/10 text-warning border-warning/20',
  [CourseStatus.PUBLISHED]: 'bg-success/10 text-success border-success/20',
  [CourseStatus.ARCHIVED]: 'bg-muted/10 text-muted-foreground border-muted/20'
};

const levelColors = {
  [CourseLevel.BEGINNER]: 'bg-primary/10 text-primary border-primary/20',
  [CourseLevel.INTERMEDIATE]: 'bg-accent/10 text-accent border-accent/20',
  [CourseLevel.ADVANCED]: 'bg-destructive/10 text-destructive border-destructive/20'
};

export function CourseDetailsTab({ course, onUpdate, onRefresh }: CourseDetailsTabProps) {
  const [isUpdating, setIsUpdating] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  // Calculate curriculum-based statistics
  const totalCurricula = course.curricula?.length || 0;
  
  const totalSections = course.curricula?.reduce(
    (sum, curriculum) => sum + (curriculum.sections?.length || 0), 0
  ) || 0;
  
  const totalMaterials = course.curricula?.reduce(
    (sum, curriculum) => sum + (curriculum.sections?.reduce(
      (sectionSum, section) => sectionSum + (section.materials?.length || 0), 0
    ) || 0), 0
  ) || 0;
  
  // Keep legacy lesson/module calculations for backward compatibility
  const totalLessons = course.modules?.reduce(
    (sum, module) => sum + (module.lessons?.length || 0), 0
  ) || 0;

  const totalDuration = course.modules?.reduce(
    (sum, module) => sum + (module.lessons?.reduce(
      (lessonSum, lesson) => lessonSum + (lesson.duration || 0), 0
    ) || 0), 0
  ) || 0;

  const isPublished = course.status === CourseStatus.PUBLISHED || course.isPublished;
  const isDraft = course.status === CourseStatus.DRAFT;
  const isArchived = course.status === CourseStatus.ARCHIVED;

  const handleStatusChange = async (newStatus: CourseStatus) => {
    try {
      setIsUpdating(true);
      
      const updateData: UpdateCourseDto = {
        status: newStatus,
        isPublished: newStatus === CourseStatus.PUBLISHED
      };

      const updatedCourse = await apiClient.updateCourse(course.id, updateData);
      onUpdate(updatedCourse);
      
      const statusText = newStatus.charAt(0).toUpperCase() + newStatus.slice(1);
      toast.success(`Course ${statusText} successfully`);
    } catch (error) {
      console.error('Failed to update course status:', error);
      toast.error('Failed to update course status. Please try again.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handlePublish = () => handleStatusChange(CourseStatus.PUBLISHED);
  const handleUnpublish = () => handleStatusChange(CourseStatus.DRAFT);
  const handleArchive = () => handleStatusChange(CourseStatus.ARCHIVED);

  const getPublishValidation = () => {
    const issues: string[] = [];
    
    if (!course.title?.trim()) issues.push('Title is required');
    if (!course.description?.trim()) issues.push('Description is required');
    
    // Use curriculum system if available, fall back to module system
    if (course.curricula) {
      if (totalCurricula === 0) issues.push('At least one curriculum is required');
      if (totalSections === 0) issues.push('At least one section is required');
      if (totalMaterials === 0) issues.push('At least one material is required');
    } else {
      // Legacy validation for backward compatibility
      if (!course.modules || course.modules.length === 0) issues.push('At least one module is required');
      if (totalLessons === 0) issues.push('At least one lesson is required');
    }
    
    if (!course.level) issues.push('Course level is required');

    return {
      isValid: issues.length === 0,
      issues
    };
  };

  const validation = getPublishValidation();

  const formatDuration = (minutes: number): string => {
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  const formatPrice = (price: number | undefined): string => {
    if (!price) return 'Free';
    return `₹${price.toLocaleString()}`;
  };

  return (
    <div className="space-y-6">
      {/* Course Overview */}
      <Card className="glass-panel border-primary/10">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center space-x-2">
              <BookOpen className="h-5 w-5 text-primary" />
              <span>Course Overview</span>
            </CardTitle>
            <div className="flex items-center space-x-2">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setShowEditDialog(true)}
              >
                <Edit className="h-4 w-4 mr-2" />
                Edit Course
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Course Image and Basic Info */}
          <div className="flex flex-col md:flex-row gap-6">
            {/* Cover Image */}
            <div className="flex-shrink-0">
              {course.coverUrl ? (
                <div className="relative">
                  <img
                    src={course.coverUrl}
                    alt={course.title}
                    className="w-48 h-32 object-cover rounded-lg border border-border/50"
                  />
                  <div className="absolute top-2 right-2">
                    <Badge className="bg-background/80 text-foreground border border-border/50">
                      <Image className="h-3 w-3 mr-1" />
                      Cover
                    </Badge>
                  </div>
                </div>
              ) : (
                <div className="w-48 h-32 bg-surface-100 rounded-lg border border-border/50 flex items-center justify-center">
                  <div className="text-center text-muted-foreground">
                    <Image className="h-8 w-8 mx-auto mb-2" />
                    <p className="text-sm">No cover image</p>
                  </div>
                </div>
              )}
            </div>

            {/* Basic Info */}
            <div className="flex-1 space-y-4">
              <div>
                <h3 className="text-lg font-semibold mb-2">{course.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {course.description || 'No description available'}
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Status</p>
                  <Badge className={statusColors[course.status as keyof typeof statusColors] || 'bg-muted/10 text-muted-foreground border-muted/20'}>
                    {course.status ? (course.status.charAt(0).toUpperCase() + course.status.slice(1)) : 'Unknown'}
                  </Badge>
                </div>
                
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Level</p>
                  {course.level ? (
                    <Badge variant="outline" className={levelColors[course.level as keyof typeof levelColors]}>
                      {course.level.charAt(0).toUpperCase() + course.level.slice(1)}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-muted-foreground">
                      Not Set
                    </Badge>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Price</p>
                  <div className="flex items-center space-x-1">
                    <DollarSign className="h-3 w-3 text-success" />
                    <span className="text-sm font-medium">{formatPrice(course.priceINR)}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Created</p>
                  <div className="flex items-center space-x-1">
                    <Calendar className="h-3 w-3 text-muted-foreground" />
                    <span className="text-sm">{new Date(course.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Course Statistics */}
      <Card className="glass-panel border-accent/10">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <FileText className="h-5 w-5 text-accent" />
            <span>Course Statistics</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Conditional rendering based on whether course has curriculum or legacy data */}
          {course.curricula && totalCurricula > 0 ? (
            // New curriculum-based statistics
            <div className="grid grid-cols-2 md:grid-cols-5 gap-6">
              <div className="text-center space-y-2">
                <div className="flex items-center justify-center">
                  <BookOpen className="h-8 w-8 text-primary" />
                </div>
                <div className="space-y-1">
                  <p className="text-2xl font-bold">{totalCurricula}</p>
                  <p className="text-xs text-muted-foreground">Curricula</p>
                </div>
              </div>

              <div className="text-center space-y-2">
                <div className="flex items-center justify-center">
                  <Layers className="h-8 w-8 text-accent" />
                </div>
                <div className="space-y-1">
                  <p className="text-2xl font-bold">{totalSections}</p>
                  <p className="text-xs text-muted-foreground">Sections</p>
                </div>
              </div>

              <div className="text-center space-y-2">
                <div className="flex items-center justify-center">
                  <PlayCircle className="h-8 w-8 text-secondary" />
                </div>
                <div className="space-y-1">
                  <p className="text-2xl font-bold">{totalMaterials}</p>
                  <p className="text-xs text-muted-foreground">Materials</p>
                </div>
              </div>

              <div className="text-center space-y-2">
                <div className="flex items-center justify-center">
                  <Users className="h-8 w-8 text-success" />
                </div>
                <div className="space-y-1">
                  <p className="text-2xl font-bold">{course.enrollmentCount || 0}</p>
                  <p className="text-xs text-muted-foreground">Enrolled</p>
                </div>
              </div>

              <div className="text-center space-y-2">
                <div className="flex items-center justify-center">
                  <Clock className="h-8 w-8 text-warning" />
                </div>
                <div className="space-y-1">
                  <p className="text-2xl font-bold">{formatDuration(totalDuration)}</p>
                  <p className="text-xs text-muted-foreground">Total Duration</p>
                </div>
              </div>
            </div>
          ) : (
            // Legacy module/lesson statistics for backward compatibility
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              <div className="text-center space-y-2">
                <div className="flex items-center justify-center">
                  <BookOpen className="h-8 w-8 text-primary" />
                </div>
                <div className="space-y-1">
                  <p className="text-2xl font-bold">{course.modules?.length || 0}</p>
                  <p className="text-xs text-muted-foreground">Modules</p>
                </div>
              </div>

              <div className="text-center space-y-2">
                <div className="flex items-center justify-center">
                  <FileText className="h-8 w-8 text-accent" />
                </div>
                <div className="space-y-1">
                  <p className="text-2xl font-bold">{totalLessons}</p>
                  <p className="text-xs text-muted-foreground">Lessons</p>
                </div>
              </div>

              <div className="text-center space-y-2">
                <div className="flex items-center justify-center">
                  <Users className="h-8 w-8 text-success" />
                </div>
                <div className="space-y-1">
                  <p className="text-2xl font-bold">{course.enrollmentCount || 0}</p>
                  <p className="text-xs text-muted-foreground">Enrolled</p>
                </div>
              </div>

              <div className="text-center space-y-2">
                <div className="flex items-center justify-center">
                  <Clock className="h-8 w-8 text-warning" />
                </div>
                <div className="space-y-1">
                  <p className="text-2xl font-bold">{formatDuration(totalDuration)}</p>
                  <p className="text-xs text-muted-foreground">Total Duration</p>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Publishing Status & Actions */}
      <Card className="glass-panel border-success/10">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Globe className="h-5 w-5 text-success" />
            <span>Publishing & Actions</span>
          </CardTitle>
          <CardDescription>
            Manage course visibility and perform administrative actions
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Publishing Validation */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-medium">Publishing Status</h4>
              <div className="flex items-center space-x-2">
                {isPublished ? (
                  <>
                    <CheckCircle className="h-4 w-4 text-success" />
                    <span className="text-sm text-success">Published</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">Not Published</span>
                  </>
                )}
              </div>
            </div>

            {!validation.isValid && (
              <div className="p-4 rounded-lg bg-warning/10 border border-warning/20">
                <div className="flex items-start space-x-3">
                  <AlertCircle className="h-5 w-5 text-warning flex-shrink-0 mt-0.5" />
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-warning">
                      Course cannot be published yet
                    </p>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      {validation.issues.map((issue, index) => (
                        <li key={index} className="flex items-center space-x-2">
                          <span className="w-1 h-1 bg-current rounded-full" />
                          <span>{issue}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>

          <Separator />

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-3">
            {isDraft && (
              <Button
                onClick={handlePublish}
                disabled={!validation.isValid || isUpdating}
                className="border-success"
              >
                {isUpdating ? (
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Globe className="h-4 w-4 mr-2" />
                )}
                Publish Course
              </Button>
            )}

            {isPublished && (
              <Button
                onClick={handleUnpublish}
                disabled={isUpdating}
                variant="outline"
              >
                {isUpdating ? (
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Lock className="h-4 w-4 mr-2" />
                )}
                Unpublish
              </Button>
            )}

            {!isArchived && (
              <Button
                onClick={handleArchive}
                disabled={isUpdating}
                variant="outline"
              >
                {isUpdating ? (
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Archive className="h-4 w-4 mr-2" />
                )}
                Archive
              </Button>
            )}

            <Button
              onClick={() => setShowDeleteDialog(true)}
              variant="destructive"
              disabled={isUpdating}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete Course
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Dialogs */}
      <EditCourseDialog
        open={showEditDialog}
        course={course}
        onClose={() => setShowEditDialog(false)}
        onSuccess={() => {
          setShowEditDialog(false);
          onRefresh();
        }}
      />

      <DeleteCourseDialog
        open={showDeleteDialog}
        course={course}
        onClose={() => setShowDeleteDialog(false)}
        onSuccess={() => {
          setShowDeleteDialog(false);
          // Navigate back to courses list after deletion
          window.location.href = '/admin/courses';
        }}
      />
    </div>
  );
}