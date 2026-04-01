'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  Users, 
  GraduationCap, 
  Search, 
  UserPlus, 
  FileText, 
  Filter,
  MoreHorizontal,
  Edit,
  Trash2,
  Calendar,
  Clock
} from 'lucide-react';
import { 
  Sheet,
  SheetContent, 
  SheetDescription, 
  SheetHeader, 
  SheetTitle, 
  SheetFooter
} from '@/components/ui/sheet';
import { Label } from '@/components/ui/label';
import { apiClient, Enrollment } from '@/lib/api-client';
import { toast } from 'sonner';
import { formatDate } from '@/lib/utils';

interface AssignmentWithDetails extends Enrollment {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
  course: {
    id: string;
    title: string;
    description: string;
    level?: string;
  };
}

// Type guard to ensure assignments have required user and course data
function isValidAssignment(enrollment: Enrollment): enrollment is AssignmentWithDetails {
  return !!(enrollment.user && enrollment.course);
}

export default function AssignmentsPage() {
  const [assignments, setAssignments] = useState<AssignmentWithDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [stats, setStats] = useState({ total: 0, active: 0, completed: 0, avgProgress: 0 });
  const [courses, setCourses] = useState<any[]>([]);
  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: '',
    type: 'assessment',
    courseId: '',
    batchId: '',
    curriculumId: '',
    dueAt: '',
    assignees: [] as string[],
    maxScore: 100
  });
  
  // Load assignments data
  useEffect(() => {
    const loadAssignments = async () => {
      try {
        setIsLoading(true);
        const data = await apiClient.getAllAssignments();
        // Filter to only include assignments with required user and course data
        const validAssignments = data.filter(isValidAssignment);
        setAssignments(validAssignments);
      } catch (error) {
        console.error('Failed to load assignments:', error);
        toast.error('Failed to load assignments');
        setAssignments([]);
      } finally {
        setIsLoading(false);
      }
    };

    loadAssignments();
  }, []);

  // Filter assignments based on search and filters
  const filteredAssignments = assignments.filter((assignment) => {
    const matchesSearch = 
      assignment.user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      assignment.user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      assignment.course.title.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || assignment.status === statusFilter;
    const matchesCourse = courseFilter === 'all' || assignment.courseId === courseFilter;
    
    return matchesSearch && matchesStatus && matchesCourse;
  });

  // Group assignments by candidate for the first tab
  const assignmentsByCandidate = filteredAssignments.reduce((acc, assignment) => {
    const userId = assignment.userId;
    if (!acc[userId]) {
      acc[userId] = {
        user: assignment.user,
        assignments: []
      };
    }
    acc[userId].assignments.push(assignment);
    return acc;
  }, {} as Record<string, { user: any; assignments: AssignmentWithDetails[] }>);

  // Group assignments by course for the second tab
  const assignmentsByCourse = filteredAssignments.reduce((acc, assignment) => {
    const courseId = assignment.courseId;
    if (!acc[courseId]) {
      acc[courseId] = {
        course: assignment.course,
        assignments: []
      };
    }
    acc[courseId].assignments.push(assignment);
    return acc;
  }, {} as Record<string, { course: any; assignments: AssignmentWithDetails[] }>);

  // Get unique courses for filter dropdown
  const uniqueCourses = Array.from(
    new Set(assignments.map(a => a.courseId))
  ).map(courseId => {
    const assignment = assignments.find(a => a.courseId === courseId);
    return assignment ? { id: courseId, title: assignment.course.title } : null;
  }).filter(Boolean);

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      active: { label: 'Active', variant: 'default' as const },
      completed: { label: 'Completed', variant: 'default' as const },
      cancelled: { label: 'Cancelled', variant: 'destructive' as const }
    };
    
    const config = statusConfig[status as keyof typeof statusConfig] || { label: status, variant: 'secondary' as const };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const getProgressColor = (progress: number) => {
    if (progress >= 80) return 'text-green-600';
    if (progress >= 60) return 'text-blue-600';
    if (progress >= 40) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Assignments</h1>
          <p className="text-muted-foreground mt-1">
            Manage course assignments and track learner progress
          </p>
        </div>
        <Button onClick={() => setIsCreateDrawerOpen(true)}>
          <UserPlus className="w-4 h-4 mr-2" />
          New Assignment
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Assignments</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{assignments.length}</div>
            <p className="text-xs text-muted-foreground">
              Across all courses and batches
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Assignments</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {assignments.filter(a => a.status === 'active').length}
            </div>
            <p className="text-xs text-muted-foreground">
              Currently in progress
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <GraduationCap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {assignments.filter(a => a.status === 'completed').length}
            </div>
            <p className="text-xs text-muted-foreground">
              Successfully finished
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Progress</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {assignments.length > 0 
                ? Math.round(assignments.reduce((sum, a) => sum + a.progress, 0) / assignments.length)
                : 0}%
            </div>
            <p className="text-xs text-muted-foreground">
              Overall completion rate
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by learner name, email, or course..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 bg-surface-100 border-border/50 focus:border-primary/50"
                />
              </div>
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[160px] bg-surface-100 border-border/50">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            <Select value={courseFilter} onValueChange={setCourseFilter}>
              <SelectTrigger className="w-[180px] bg-surface-100 border-border/50">
                <SelectValue placeholder="All Courses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Courses</SelectItem>
                {uniqueCourses.map((course) => (
                  <SelectItem key={course!.id} value={course!.id}>
                    {course!.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Main Content Tabs */}
      <Tabs defaultValue="by-candidate" className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 lg:w-[400px] bg-surface-100/50">
          <TabsTrigger value="by-candidate" className="flex items-center space-x-2">
            <Users className="h-4 w-4" />
            <span>By Candidate</span>
          </TabsTrigger>
          <TabsTrigger value="by-course" className="flex items-center space-x-2">
            <GraduationCap className="h-4 w-4" />
            <span>By Course/Batch</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="by-candidate" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Assignments by Candidate</CardTitle>
              <CardDescription>
                View all course assignments grouped by learner
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex items-center space-x-4">
                      <Skeleton className="h-10 w-10 rounded-full" />
                      <div className="space-y-2 flex-1">
                        <Skeleton className="h-4 w-48" />
                        <Skeleton className="h-3 w-32" />
                      </div>
                      <Skeleton className="h-8 w-16" />
                    </div>
                  ))}
                </div>
              ) : Object.keys(assignmentsByCandidate).length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-medium mb-2">No assignments found</p>
                  <p className="text-sm">Try adjusting your search or filters</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Candidate</TableHead>
                      <TableHead>Assignments</TableHead>
                      <TableHead>Progress</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Object.values(assignmentsByCandidate).map(({ user, assignments: userAssignments }) => {
                      const avgProgress = Math.round(
                        userAssignments.reduce((sum, a) => sum + a.progress, 0) / userAssignments.length
                      );
                      const activeCount = userAssignments.filter(a => a.status === 'active').length;
                      const completedCount = userAssignments.filter(a => a.status === 'completed').length;
                      
                      return (
                        <TableRow key={user.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{user.name}</p>
                              <p className="text-sm text-muted-foreground">{user.email}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <p className="text-sm font-medium">{userAssignments.length} total</p>
                              <div className="text-xs text-muted-foreground">
                                {activeCount} active • {completedCount} completed
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center space-x-2">
                              <div className={`text-sm font-medium ${getProgressColor(avgProgress)}`}>
                                {avgProgress}%
                              </div>
                              <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-primary transition-all duration-300"
                                  style={{ width: `${avgProgress}%` }}
                                />
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={activeCount > 0 ? 'default' : 'secondary'}>
                              {activeCount > 0 ? 'In Progress' : 'Completed'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="sm">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="by-course" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Assignments by Course/Batch</CardTitle>
              <CardDescription>
                View all assignments grouped by course and training batch
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex items-center space-x-4">
                      <Skeleton className="h-10 w-10" />
                      <div className="space-y-2 flex-1">
                        <Skeleton className="h-4 w-48" />
                        <Skeleton className="h-3 w-32" />
                      </div>
                      <Skeleton className="h-8 w-16" />
                    </div>
                  ))}
                </div>
              ) : Object.keys(assignmentsByCourse).length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <GraduationCap className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-medium mb-2">No assignments found</p>
                  <p className="text-sm">Try adjusting your search or filters</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Course</TableHead>
                      <TableHead>Enrolled</TableHead>
                      <TableHead>Progress</TableHead>
                      <TableHead>Completion</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Object.values(assignmentsByCourse).map(({ course, assignments: courseAssignments }) => {
                      const avgProgress = Math.round(
                        courseAssignments.reduce((sum, a) => sum + a.progress, 0) / courseAssignments.length
                      );
                      const activeCount = courseAssignments.filter(a => a.status === 'active').length;
                      const completedCount = courseAssignments.filter(a => a.status === 'completed').length;
                      
                      return (
                        <TableRow key={course.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{course.title}</p>
                              <p className="text-sm text-muted-foreground line-clamp-1">
                                {course.description}
                              </p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <p className="text-sm font-medium">{courseAssignments.length} learners</p>
                              <div className="text-xs text-muted-foreground">
                                {activeCount} active • {completedCount} completed
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center space-x-2">
                              <div className={`text-sm font-medium ${getProgressColor(avgProgress)}`}>
                                {avgProgress}%
                              </div>
                              <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-primary transition-all duration-300"
                                  style={{ width: `${avgProgress}%` }}
                                />
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={completedCount === courseAssignments.length ? 'default' : 'secondary'}>
                              {Math.round((completedCount / courseAssignments.length) * 100)}% Complete
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="sm">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}