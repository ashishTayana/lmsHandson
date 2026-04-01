'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ArrowLeft, Users, Calendar, MapPin, GraduationCap, UserPlus, UserMinus, Search, Trash2, Edit } from 'lucide-react';
import { apiClient, Batch, PersonDto, Curriculum } from '@/lib/api-client';
import { toast } from 'sonner';
import { formatDate, formatDateTime } from '@/lib/utils';
import { LearnerDrawer } from '@/components/admin/batches/learner-drawer';
import { BatchDrawer } from '@/components/admin/batches/batch-drawer';

interface BatchEnrollment {
  id: string;
  userId: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
  status: string;
  progressPct: number;
  createdAt: string;
  // Legacy support
  personId?: string;
  person?: PersonDto;
  enrolledAt?: string;
}

export default function BatchDetailPage() {
  const params = useParams();
  const router = useRouter();
  const batchId = params.id as string;

  const [batch, setBatch] = useState<Batch | null>(null);
  const [enrollments, setEnrollments] = useState<BatchEnrollment[]>([]);
  const [curricula, setCurricula] = useState<Curriculum[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingEnrollments, setIsLoadingEnrollments] = useState(true);
  const [isLoadingCurricula, setIsLoadingCurricula] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Learner drawer state
  const [isLearnerDrawerOpen, setIsLearnerDrawerOpen] = useState(false);

  // Remove learner state
  const [isRemoving, setIsRemoving] = useState<string | null>(null);
  const [isEditDrawerOpen, setIsEditDrawerOpen] = useState(false);

  // Load batch details
  useEffect(() => {
    const loadBatch = async () => {
      try {
        setIsLoading(true);
        const batchData = await apiClient.getBatch(batchId);
        setBatch(batchData);
        
        // Load curriculum data if batch has a course
        if (batchData.courseId) {
          loadCurricula(batchData.courseId);
        }
      } catch (err) {
        console.error('Error loading batch:', err);
        setError('Failed to load batch details');
        toast.error('Failed to load batch details');
      } finally {
        setIsLoading(false);
      }
    };

    if (batchId) {
      loadBatch();
    }
  }, [batchId]);

  // Load curriculum data for the course
  const loadCurricula = async (courseId: string) => {
    try {
      setIsLoadingCurricula(true);
      const curriculaData = await apiClient.getCurriculaByCourse(courseId);
      setCurricula(curriculaData || []);
    } catch (err) {
      console.error('Error loading curricula:', err);
      toast.error('Failed to load curriculum data');
      setCurricula([]);
    } finally {
      setIsLoadingCurricula(false);
    }
  };

  // Load batch enrollments
  useEffect(() => {
    const loadEnrollments = async () => {
      try {
        setIsLoadingEnrollments(true);
        const enrollmentData = await apiClient.getBatchEnrollments(batchId);
        setEnrollments(enrollmentData);
      } catch (err) {
        console.error('Error loading enrollments:', err);
        toast.error('Failed to load batch enrollments');
      } finally {
        setIsLoadingEnrollments(false);
      }
    };

    if (batchId) {
      loadEnrollments();
    }
  }, [batchId]);


  // Remove learner from batch
  const handleRemoveLearner = async (enrollmentId: string, learnerName: string) => {
    if (!batch) return;

    try {
      setIsRemoving(enrollmentId);
      
      await apiClient.removeBatchLearner(batchId, enrollmentId);
      
      // Update local state optimistically
      setEnrollments(prev => prev.filter(e => e.id !== enrollmentId));
      setBatch(prev => prev ? { 
        ...prev, 
        currentEnrollments: (prev.currentEnrollments || 0) - 1 
      } : null);
      
      toast.success(`Successfully removed ${learnerName} from the batch`);
    } catch (err) {
      console.error('Error removing learner:', err);
      toast.error('Failed to remove learner from batch');
      
      // Reload data on error to ensure consistency
      const enrollmentData = await apiClient.getBatchEnrollments(batchId);
      setEnrollments(enrollmentData);
      const batchData = await apiClient.getBatch(batchId);
      setBatch(batchData);
    } finally {
      setIsRemoving(null);
    }
  };

  // Refresh enrollments after learners are added through LearnerDrawer
  const handleLearnerDrawerSuccess = async () => {
    try {
      // Reload enrollments to get fresh data
      const enrollmentData = await apiClient.getBatchEnrollments(batchId);
      setEnrollments(enrollmentData);
      
      // Reload batch to get updated current enrollment count
      const batchData = await apiClient.getBatch(batchId);
      setBatch(batchData);
    } catch (err) {
      console.error('Error refreshing batch data:', err);
      toast.error('Failed to refresh batch data');
    }
  };


  const getStatusBadge = (status: string) => {
    const statusConfig = {
      ACTIVE: { label: 'Active', variant: 'default' as const },
      DRAFT: { label: 'Draft', variant: 'secondary' as const },
      COMPLETED: { label: 'Completed', variant: 'outline' as const },
      CANCELLED: { label: 'Cancelled', variant: 'destructive' as const }
    };
    
    const config = statusConfig[status as keyof typeof statusConfig] || { label: status, variant: 'secondary' as const };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  if (isLoading) {
    return (
      <div className="space-y-6 p-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-10 w-10" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-96" />
          </div>
        </div>
        
        <div className="grid gap-4 md:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-4" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-12" />
                <Skeleton className="h-3 w-24 mt-1" />
              </CardContent>
            </Card>
          ))}
        </div>
        
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-32" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-64 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !batch) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <div className="text-center">
          <h2 className="text-2xl font-semibold text-foreground mb-2">
            {error || 'Batch not found'}
          </h2>
          <p className="text-muted-foreground mb-4">
            The batch you're looking for doesn't exist or couldn't be loaded.
          </p>
          <Button onClick={() => router.push('/admin/batches')} variant="default">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Batches
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push('/admin/batches')}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Batches
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-foreground">{batch.name}</h1>
            {batch.description && (
              <p className="text-muted-foreground mt-1">{batch.description}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {getStatusBadge(batch.status)}
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => setIsEditDrawerOpen(true)}
          >
            <Edit className="w-4 h-4 mr-2" />
            Edit Batch
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Enrolled Learners</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {batch.enrollmentCount || batch.currentEnrollments || 0}/{batch.maxEnrollments || 25}
            </div>
            <p className="text-xs text-muted-foreground">
              {Math.round(((batch.enrollmentCount || batch.currentEnrollments || 0) / (batch.maxEnrollments || 1)) * 100)}% capacity
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Start Date</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatDate(batch.startDate)}</div>
            <p className="text-xs text-muted-foreground">
              {new Date(batch.startDate) > new Date() ? 'Upcoming' : 'Started'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">End Date</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatDate(batch.endDate)}</div>
            <p className="text-xs text-muted-foreground">
              {new Date(batch.endDate) < new Date() ? 'Completed' : 'Ongoing'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Location</CardTitle>
            <MapPin className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {batch.isOnline ? 'Online' : (batch.location || 'TBD')}
            </div>
            <p className="text-xs text-muted-foreground">
              {batch.isOnline ? 'Virtual classroom' : 'Physical location'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4 lg:w-[500px] bg-surface-100/50">
          <TabsTrigger value="overview" className="flex items-center space-x-2">
            <GraduationCap className="h-4 w-4" />
            <span>Overview</span>
          </TabsTrigger>
          <TabsTrigger value="learners" className="flex items-center space-x-2">
            <Users className="h-4 w-4" />
            <span>Learners</span>
          </TabsTrigger>
          <TabsTrigger value="curriculum" className="flex items-center space-x-2">
            <Calendar className="h-4 w-4" />
            <span>Curriculum</span>
          </TabsTrigger>
          <TabsTrigger value="analytics" className="flex items-center space-x-2">
            <MapPin className="h-4 w-4" />
            <span>Analytics</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Batch Overview</CardTitle>
              <CardDescription>
                General information and settings for this batch
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Basic Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <h4 className="font-medium text-foreground mb-2">Batch Details</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Name:</span>
                        <span className="font-medium">{batch.name}</span>
                      </div>
                      {batch.description && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Description:</span>
                          <span className="font-medium text-right max-w-xs">{batch.description}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Course:</span>
                        <span className="font-medium">{batch.course?.title || 'Unknown'}</span>
                      </div>
                      {batch.instructor && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Instructor:</span>
                          <span className="font-medium">{batch.instructor.name}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div>
                    <h4 className="font-medium text-foreground mb-2">Schedule & Location</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Start Date:</span>
                        <span className="font-medium">{formatDate(batch.startDate)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">End Date:</span>
                        <span className="font-medium">{formatDate(batch.endDate)}</span>
                      </div>
                      {batch.schedule && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Schedule:</span>
                          <span className="font-medium text-right max-w-xs">{batch.schedule}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Mode:</span>
                        <span className="font-medium">
                          {batch.isOnline ? 'Online' : (batch.location || 'Physical')}
                        </span>
                      </div>
                      {!batch.isOnline && batch.location && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Location:</span>
                          <span className="font-medium text-right max-w-xs">{batch.location}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Curricula */}
              {batch.curricula && batch.curricula.length > 0 && (
                <div>
                  <h4 className="font-medium text-foreground mb-4">Included Curricula</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {batch.curricula.map((curriculum) => (
                      <div key={curriculum.id} className="border border-border/50 rounded-lg p-4">
                        <div className="font-medium text-foreground">{curriculum.title}</div>
                        {curriculum.description && (
                          <div className="text-sm text-muted-foreground mt-1">{curriculum.description}</div>
                        )}
                        <div className="flex items-center space-x-2 text-xs text-muted-foreground mt-2">
                          <span>Day {curriculum.day}</span>
                          <span>•</span>
                          <span>{curriculum.duration} minutes</span>
                          {curriculum.sections && (
                            <>
                              <span>•</span>
                              <span>{curriculum.sections.length} sections</span>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="learners" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Enrolled Learners</CardTitle>
                  <CardDescription>
                    Manage learners enrolled in this batch
                  </CardDescription>
                </div>
                <Button onClick={() => setIsLearnerDrawerOpen(true)}>
                  <UserPlus className="w-4 h-4 mr-2" />
                  Add Learners
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingEnrollments ? (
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
              ) : enrollments.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-medium mb-2">No learners enrolled yet</p>
                  <p className="text-sm">Add learners to get started with this batch</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Learner</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Enrolled</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {enrollments.map((enrollment) => (
                      <TableRow key={enrollment.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{enrollment.user.name}</p>
                            <p className="text-sm text-muted-foreground">{enrollment.user.email}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={enrollment.status === 'active' ? 'default' : 'secondary'}>
                            {enrollment.status === 'active' ? 'Active' : 'Inactive'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDateTime(enrollment.createdAt || enrollment.enrolledAt || new Date())}
                        </TableCell>
                        <TableCell className="text-right">
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={isRemoving === enrollment.id}
                              >
                                {isRemoving === enrollment.id ? (
                                  'Removing...'
                                ) : (
                                  <>
                                    <UserMinus className="w-4 h-4" />
                                  </>
                                )}
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Remove Learner</DialogTitle>
                                <DialogDescription>
                                  Are you sure you want to remove {enrollment.user?.name || enrollment.person?.name} from this batch?
                                  This action cannot be undone.
                                </DialogDescription>
                              </DialogHeader>
                              <DialogFooter>
                                <Button variant="outline">Cancel</Button>
                                <Button variant="destructive"
                                  onClick={() => handleRemoveLearner(enrollment.id, enrollment.user?.name || enrollment.person?.name || '')}
                                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                >
                                  Remove Learner
                                </Button>
                              </DialogFooter>
                            </DialogContent>
                          </Dialog>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="curriculum" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Curriculum Topics</CardTitle>
              <CardDescription>
                Topics and curriculum content for this batch
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingCurricula ? (
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="flex items-center space-x-4">
                      <Skeleton className="h-10 w-16" />
                      <Skeleton className="h-10 w-20" />
                      <Skeleton className="h-10 w-24" />
                      <Skeleton className="h-10 flex-1" />
                      <Skeleton className="h-10 w-32" />
                    </div>
                  ))}
                </div>
              ) : curricula.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-20">Day</TableHead>
                      <TableHead className="w-28">Duration</TableHead>
                      <TableHead className="w-32">Topic ID</TableHead>
                      <TableHead>Topic</TableHead>
                      <TableHead>Description</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {curricula
                      .filter((curriculum) => 
                        // Filter to only show curricula assigned to this batch
                        batch?.curriculumIds?.includes(curriculum.id) || 
                        batch?.curricula?.some(c => c.id === curriculum.id)
                      )
                      .sort((a, b) => (a.day || 0) - (b.day || 0)) // Sort by day
                      .map((curriculum) => (
                        <TableRow key={curriculum.id}>
                          <TableCell className="font-medium">
                            {curriculum.day || '-'}
                          </TableCell>
                          <TableCell>
                            {curriculum.duration ? `${curriculum.duration} min` : '-'}
                          </TableCell>
                          <TableCell className="font-mono text-sm text-muted-foreground">
                            {curriculum.id.substring(0, 8)}...
                          </TableCell>
                          <TableCell className="font-medium">
                            {curriculum.title}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground max-w-md">
                            {curriculum.description || 'No description available'}
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-medium mb-2">No curriculum assigned</p>
                  <p className="text-sm">This batch doesn't have any curriculum content yet</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Batch Analytics</CardTitle>
              <CardDescription>
                Performance metrics and insights for this batch
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Enrollment Metrics */}
              <div>
                <h4 className="font-medium text-foreground mb-4">Enrollment Metrics</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="border border-border/50 rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-primary mb-1">
                      {Math.round(((batch.enrollmentCount || batch.currentEnrollments || 0) / (batch.maxEnrollments || 1)) * 100)}%
                    </div>
                    <div className="text-sm text-muted-foreground">Capacity Utilized</div>
                  </div>
                  <div className="border border-border/50 rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-accent mb-1">
                      {(batch.maxEnrollments || 0) - (batch.enrollmentCount || batch.currentEnrollments || 0)}
                    </div>
                    <div className="text-sm text-muted-foreground">Available Spots</div>
                  </div>
                  <div className="border border-border/50 rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-success mb-1">
                      {enrollments.filter(e => (e.user?.role || e.person?.status) === 'CANDIDATE_PAID').length}
                    </div>
                    <div className="text-sm text-muted-foreground">Paid Learners</div>
                  </div>
                </div>
              </div>

              {/* Batch Timeline */}
              <div>
                <h4 className="font-medium text-foreground mb-4">Batch Timeline</h4>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 border border-border/50 rounded-lg">
                    <div className="flex items-center space-x-3">
                      <div className={`w-3 h-3 rounded-full ${
                        new Date(batch.startDate) > new Date() ? 'bg-warning' : 'bg-success'
                      }`} />
                      <div>
                        <div className="font-medium">Batch Start</div>
                        <div className="text-sm text-muted-foreground">{formatDate(batch.startDate)}</div>
                      </div>
                    </div>
                    <Badge variant={new Date(batch.startDate) > new Date() ? 'secondary' : 'default'}>
                      {new Date(batch.startDate) > new Date() ? 'Upcoming' : 'Started'}
                    </Badge>
                  </div>
                  
                  <div className="flex items-center justify-between p-3 border border-border/50 rounded-lg">
                    <div className="flex items-center space-x-3">
                      <div className={`w-3 h-3 rounded-full ${
                        new Date(batch.endDate) < new Date() ? 'bg-success' : 
                        new Date(batch.endDate) > new Date() ? 'bg-warning' : 'bg-primary'
                      }`} />
                      <div>
                        <div className="font-medium">Batch End</div>
                        <div className="text-sm text-muted-foreground">{formatDate(batch.endDate)}</div>
                      </div>
                    </div>
                    <Badge variant={
                      new Date(batch.endDate) < new Date() ? 'outline' : 
                      new Date(batch.endDate) > new Date() ? 'secondary' : 'default'
                    }>
                      {new Date(batch.endDate) < new Date() ? 'Completed' : 
                       new Date(batch.endDate) > new Date() ? 'Ongoing' : 'Ending'}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Curriculum Progress */}
              {batch.curricula && batch.curricula.length > 0 && (
                <div>
                  <h4 className="font-medium text-foreground mb-4">Curriculum Coverage</h4>
                  <div className="space-y-3">
                    {batch.curricula.map((curriculum) => (
                      <div key={curriculum.id} className="flex items-center justify-between p-3 border border-border/50 rounded-lg">
                        <div>
                          <div className="font-medium">{curriculum.title}</div>
                          <div className="text-sm text-muted-foreground">
                            {curriculum.sections?.length || 0} sections • Day {curriculum.day}
                          </div>
                        </div>
                        <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
                          {curriculum.duration} min
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Actions */}
              <div>
                <h4 className="font-medium text-foreground mb-4">Quick Actions</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Button variant="outline" className="h-auto py-4">
                    <div className="text-center">
                      <Users className="h-6 w-6 mx-auto mb-2" />
                      <div className="font-medium">Export Learner List</div>
                      <div className="text-xs text-muted-foreground">Download CSV of enrolled learners</div>
                    </div>
                  </Button>
                  <Button variant="outline" className="h-auto py-4">
                    <div className="text-center">
                      <Calendar className="h-6 w-6 mx-auto mb-2" />
                      <div className="font-medium">Generate Reports</div>
                      <div className="text-xs text-muted-foreground">Create progress and attendance reports</div>
                    </div>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Learner Drawer */}
      <LearnerDrawer
        open={isLearnerDrawerOpen}
        onClose={() => setIsLearnerDrawerOpen(false)}
        onSuccess={handleLearnerDrawerSuccess}
        batch={batch}
      />

      {/* Edit Batch Drawer */}
      <BatchDrawer
        batch={batch}
        open={isEditDrawerOpen}
        onClose={() => setIsEditDrawerOpen(false)}
        onSuccess={() => {
          // Refresh batch data after update
          const refreshBatch = async () => {
            try {
              const batchData = await apiClient.getBatch(batchId);
              setBatch(batchData);
            } catch (error) {
              console.error('Error refreshing batch:', error);
            }
          };
          refreshBatch();
          setIsEditDrawerOpen(false);
        }}
      />
    </div>
  );
}