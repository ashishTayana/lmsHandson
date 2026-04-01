'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  ArrowLeft,
  BookOpen,
  Users,
  Clock,
  FileText,
  Settings,
  List,
  RefreshCw,
  AlertTriangle,
  Upload
} from 'lucide-react';
import { apiClient, Course, CourseStatus, CourseLevel } from '@/lib/api-client';
import { toast } from 'sonner';
import { CourseDetailsTab } from '@/components/admin/courses/course-details-tab';
import CurriculumGrid from '@/components/admin/courses/CurriculumGrid';
import { CourseBatchesTab } from '@/components/admin/courses/course-batches-tab';
import { PublishButton } from '@/components/admin/courses/publish-button';

const statusColors = {
  [CourseStatus.DRAFT]: 'bg-warning/10 text-warning border-warning/20',
  [CourseStatus.PUBLISHED]: 'bg-success/10 text-success border-success/20',
  [CourseStatus.ARCHIVED]: 'bg-muted/10 text-muted-foreground border-muted/20'
};

export default function CourseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const courseId = params?.id as string;
  
  const [course, setCourse] = useState<Course | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('curriculum');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchCourseData = async (showRefreshing = false) => {
    if (!courseId) {
      setError('Course ID is required');
      setIsLoading(false);
      return;
    }

    try {
      if (showRefreshing) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      // Fetch course with hierarchy (modules and lessons)
      const courseData = await apiClient.getCourse(courseId, true);
      setCourse(courseData);
    } catch (error) {
      console.error('Failed to fetch course:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to load course details';
      setError(errorMessage);
      
      // Show toast error but don't navigate away - let user retry
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchCourseData();
  }, [courseId]);

  const handleCourseUpdate = (updatedCourse: Course) => {
    setCourse(updatedCourse);
    toast.success('Course updated successfully');
  };

  const handleRefresh = () => {
    fetchCourseData(true);
  };

  const handleBackToList = () => {
    router.push('/admin/courses');
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        {/* Header Skeleton */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="h-9 w-24 bg-surface-100 rounded animate-pulse" />
            <div className="space-y-1">
              <div className="h-8 w-64 bg-surface-100 rounded animate-pulse" />
              <div className="h-4 w-48 bg-surface-100 rounded animate-pulse" />
            </div>
          </div>
          <div className="h-9 w-24 bg-surface-100 rounded animate-pulse" />
        </div>

        {/* Course Info Skeleton */}
        <div className="grid gap-6 md:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="glass-panel">
              <CardContent className="p-6">
                <div className="h-16 bg-surface-100 rounded animate-pulse" />
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tabs Skeleton */}
        <Card className="glass-panel">
          <CardHeader>
            <div className="h-9 w-72 bg-surface-100 rounded animate-pulse" />
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-24 bg-surface-100 rounded animate-pulse" />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error && !course) {
    return (
      <div className="space-y-6">
        <div className="flex items-center space-x-4">
          <Button 
            variant="ghost" 
            onClick={handleBackToList}
            className="text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Courses
          </Button>
        </div>

        <Card className="glass-panel border-destructive/20">
          <CardContent className="p-12 text-center">
            <div className="flex flex-col items-center space-y-4">
              <AlertTriangle className="h-12 w-12 text-destructive" />
              <h3 className="text-xl font-semibold">Unable to Load Course</h3>
              <p className="text-muted-foreground max-w-md">{error}</p>
              <div className="flex items-center space-x-3">
                <Button onClick={handleRefresh} variant="outline">
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Try Again
                </Button>
                <Button onClick={handleBackToList}>
                  Back to Courses
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!course) return null;

  // Calculate curriculum-based stats
  const totalCurricula = course.curricula?.length || 0;
  const totalSections = course.curricula?.reduce(
    (sum, curriculum) => sum + (curriculum.sections?.length || 0), 0
  ) || 0;
  const totalMaterials = course.curricula?.reduce(
    (sum, curriculum) => sum + (curriculum.sections?.reduce(
      (sectionSum, section) => sectionSum + (section.materials?.length || 0), 0
    ) || 0), 0
  ) || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Button 
            variant="ghost" 
            onClick={handleBackToList}
            className="text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <div>
            <div className="flex items-center space-x-3">
              <h1 className="text-3xl font-bold text-foreground">{course.title}</h1>
              <Badge className={statusColors[course.status as keyof typeof statusColors] || 'bg-muted/10 text-muted-foreground border-muted/20'}>
                {course.status ? course.status.charAt(0).toUpperCase() + course.status.slice(1) : 'Unknown'}
              </Badge>
              {course.level && (
                <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
                  {course.level.charAt(0).toUpperCase() + course.level.slice(1)}
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground mt-1 max-w-2xl">
              {course.description || 'No description available'}
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-4">
          <PublishButton 
            course={course} 
            onCourseUpdate={handleCourseUpdate}
            className=""
          />
          {isRefreshing && (
            <RefreshCw className="h-4 w-4 text-muted-foreground animate-spin" />
          )}
          <Button 
            variant="ghost" 
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid gap-6 md:grid-cols-4">
        <Card className="glass-panel border-primary/10">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <BookOpen className="h-8 w-8 text-primary" />
              <div>
                <div className="text-2xl font-bold">{totalCurricula}</div>
                <p className="text-xs text-muted-foreground">Curriculum</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="glass-panel border-accent/10">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <FileText className="h-8 w-8 text-accent" />
              <div>
                <div className="text-2xl font-bold">{totalSections}</div>
                <p className="text-xs text-muted-foreground">Sections</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="glass-panel border-success/10">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <Users className="h-8 w-8 text-success" />
              <div>
                <div className="text-2xl font-bold">{course.enrollmentCount || 0}</div>
                <p className="text-xs text-muted-foreground">Enrolled</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="glass-panel border-warning/10">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <Upload className="h-8 w-8 text-warning" />
              <div>
                <div className="text-2xl font-bold">{totalMaterials}</div>
                <p className="text-xs text-muted-foreground">Materials</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabbed Content */}
      <Card className="glass-panel border-primary/10">
        <CardHeader>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-3 lg:w-[400px] bg-surface-100/50">
              <TabsTrigger value="details" className="flex items-center space-x-2">
                <Settings className="h-4 w-4" />
                <span>Details</span>
              </TabsTrigger>
              <TabsTrigger value="curriculum" className="flex items-center space-x-2">
                <List className="h-4 w-4" />
                <span>Curriculum</span>
              </TabsTrigger>
              <TabsTrigger value="batches" className="flex items-center space-x-2">
                <Users className="h-4 w-4" />
                <span>Batches</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent className="p-6">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsContent value="details" className="mt-0">
              <CourseDetailsTab 
                course={course} 
                onUpdate={handleCourseUpdate}
                onRefresh={handleRefresh}
              />
            </TabsContent>
            
            <TabsContent value="curriculum" className="mt-0">
              <CurriculumGrid 
                course={course} 
                onUpdate={handleCourseUpdate}
                onRefresh={handleRefresh}
              />
            </TabsContent>
            
            <TabsContent value="batches" className="mt-0">
              <CourseBatchesTab 
                courseId={course.id}
                courseName={course.title}
              />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}