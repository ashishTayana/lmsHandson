'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { 
  User, 
  Calendar, 
  Clock, 
  Trophy, 
  AlertCircle, 
  TrendingUp, 
  Eye,
  Search,
  Filter,
  MoreHorizontal,
  ArrowRight,
  Users,
  BookOpen,
  ChevronLeft,
  Video,
  FileText,
  Link,
  CheckCircle,
  Circle
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/msal-auth-provider';
import { apiClient, Batch, UserRole } from '@/lib/api-client';
import { toast } from 'sonner';

// Types for the three-level navigation
interface BatchData {
  id: string;
  name: string;
  courseId: string;
  courseName: string;
  startDate: Date;
  endDate: Date;
  enrolledLearners: number;
  instructorName?: string;
  status: 'active' | 'upcoming' | 'completed';
}

interface LearnerProgressData {
  userId: string;
  userName: string;
  userEmail: string;
  avatar?: string;
  enrollmentId: string;
  enrollmentStatus: string;
  enrolledAt: Date;
  overallProgress: number;
  materialsCompleted: number;
  totalMaterials: number;
  lastActivity: Date;
  needsAttention: boolean;
  isActive: boolean;
}

interface MaterialProgressData {
  id: string;
  title: string;
  type: string;
  itemType: string;
  sourceKind: string;
  isCompleted: boolean;
  completedAt?: Date;
  lessonId: string;
  lessonTitle: string;
  curriculumId: string;
  curriculumTitle: string;
  completionPercent: number;
  orderIndex: number;
}

interface CurriculumProgressData {
  id: string;
  title: string;
  orderIndex: number;
  sections: SectionProgressData[];
}

interface SectionProgressData {
  id: string;
  title: string;
  orderIndex: number;
  materials: MaterialProgressData[];
}

type ViewLevel = 'batches' | 'learners' | 'materials';

interface NavigationState {
  level: ViewLevel;
  selectedBatch?: BatchData;
  selectedLearner?: LearnerProgressData;
  breadcrumbs: { label: string; level: ViewLevel; data?: any }[];
}

interface LearnerProgressTableProps {
  isLoading?: boolean;
}

interface BatchFilters {
  search: string;
  status: string;
  instructor?: string;
}

interface LearnerFilters {
  search: string;
  progress: 'all' | 'low' | 'medium' | 'high';
  sortBy: 'name' | 'progress';
  sortDirection: 'asc' | 'desc';
}

// Helper functions
function formatLastActivity(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  return date.toLocaleDateString();
}

function getStatusBadgeVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (status.toLowerCase()) {
    case 'completed': return 'default'; // Blue color
    case 'in progress': return 'secondary'; // Yellow color 
    case 'not started': return 'destructive'; // Red color
    case 'active': return 'default';
    case 'suspended': return 'outline';
    case 'withdrawn': return 'destructive';
    default: return 'outline';
  }
}

function formatStatus(status: string): string {
  switch (status.toLowerCase()) {
    case 'in progress': return 'In Progress';
    case 'not started': return 'Not Started';
    case 'completed': return 'Completed';
    default: return status.charAt(0).toUpperCase() + status.slice(1);
  }
}

export function LearnerProgressTable({ 
  isLoading = false
}: LearnerProgressTableProps) {
  const { user } = useAuth();
  const [navigation, setNavigation] = useState<NavigationState>({
    level: 'batches',
    breadcrumbs: [{ label: 'Batches', level: 'batches' }]
  });
  const [batchFilters, setBatchFilters] = useState<BatchFilters>({
    search: '',
    status: '',
    instructor: user?.role === UserRole.ADMIN ? undefined : user?.id
  });
  const [learnerFilters, setLearnerFilters] = useState<LearnerFilters>({
    search: '',
    progress: 'all',
    sortBy: 'name',
    sortDirection: 'asc'
  });
  
  // Real data state
  const [batches, setBatches] = useState<BatchData[]>([]);
  const [instructors, setInstructors] = useState<{ id: string; name: string }[]>([]);
  const [learners, setLearners] = useState<LearnerProgressData[]>([]);
  const [materials, setMaterials] = useState<MaterialProgressData[]>([]);
  const [curriculumProgress, setCurriculumProgress] = useState<CurriculumProgressData[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  // API functions
  const fetchBatches = async () => {
    if (!user) return;
    
    setDataLoading(true);
    try {
      const batchesResponse = await apiClient.getBatches({
        search: batchFilters.search,
        status: batchFilters.status,
        page: 1,
        limit: 100
      });
      
      // Transform batch data
      const transformedBatches: BatchData[] = batchesResponse.data.map((batch: Batch) => ({
        id: batch.id,
        name: batch.name,
        courseId: batch.course?.id || '',
        courseName: batch.course?.title || 'Unknown Course',
        startDate: new Date(batch.startDate),
        endDate: new Date(batch.endDate),
        enrolledLearners: batch.enrollmentCount || 0,
        instructorName: batch.instructor?.name || 'Unknown Instructor',
        status: batch.status === 'active' ? 'active' : batch.status === 'completed' ? 'completed' : 'upcoming'
      }));
      
      setBatches(transformedBatches);
    } catch (error) {
      console.error('Error fetching batches:', error);
      toast.error('Failed to load batches');
    } finally {
      setDataLoading(false);
    }
  };
  
  const fetchInstructors = async () => {
    if (user?.role !== UserRole.ADMIN) return;
    
    try {
      const instructorsResponse = await apiClient.getAdminUsers({ role: 'instructor' });
      const transformedInstructors = instructorsResponse.map(instructor => ({
        id: instructor.id,
        name: instructor.name
      }));
      setInstructors(transformedInstructors);
    } catch (error) {
      console.error('Error fetching instructors:', error);
    }
  };
  
  const fetchBatchLearners = async (batchId: string) => {
    console.log('🔍 fetchBatchLearners called with batchId:', batchId);
    setDataLoading(true);
    try {
      console.log('📡 Calling apiClient.getBatchEnrollments...');
      const enrollmentsResponse = await apiClient.getBatchEnrollments(batchId);
      
      // Transform enrollment data to learner progress data
      const transformedLearners: LearnerProgressData[] = enrollmentsResponse.map((enrollment: any) => {
        // Parse progress percentage from string
        const progressPct = parseFloat(enrollment.progressPct) || 0;
        
        // Determine status based on progress percentage
        let displayStatus = 'in progress';
        if (progressPct === 0) {
          displayStatus = 'not started';
        } else if (progressPct >= 100) {
          displayStatus = 'completed';
        }
        
        return {
          userId: enrollment.user.id,
          userName: enrollment.user.name,
          userEmail: enrollment.user.email,
          avatar: enrollment.user.avatar,
          enrollmentId: enrollment.id,
          enrollmentStatus: displayStatus,
          enrolledAt: new Date(enrollment.createdAt),
          overallProgress: progressPct,
          materialsCompleted: enrollment.completedMaterials || 0,
          totalMaterials: enrollment.totalMaterials || 0,
          lastActivity: enrollment.updatedAt ? new Date(enrollment.updatedAt) : new Date(enrollment.createdAt),
          needsAttention: progressPct < 30,
          isActive: enrollment.user.isActive !== false
        };
      });
      
      setLearners(transformedLearners);
    } catch (error) {
      console.error('Error fetching batch learners:', error);
      toast.error('Failed to load learners');
    } finally {
      setDataLoading(false);
    }
  };
  
  const fetchLearnerMaterials = async (courseId: string, learnerId: string) => {
    console.log('🔍 fetchLearnerMaterials called with courseId:', courseId, 'learnerId:', learnerId);
    setDataLoading(true);
    try {
      // Fetch curriculum structure with materials
      console.log('📡 Fetching curriculum structure...');
      const curriculaResponse = await apiClient.getCurricula(courseId, true);
      
      // Fetch learner's curriculum progress using the correct progress endpoint
      console.log('📡 Fetching learner progress data...');
      const learnerProgress = await apiClient.getUserCourseProgress(learnerId, courseId);
      
      // Transform curriculum data with completion status
      const transformedCurricula: CurriculumProgressData[] = [];
      
      for (const curriculum of curriculaResponse) {
        const sections: SectionProgressData[] = [];
        
        for (const section of (curriculum.sections || [])) {
          const materials: MaterialProgressData[] = [];
          
          // Collect all material IDs from this section
          const sectionMaterialIds = (section.materials || []).map(m => m.id);
          
          for (const material of (section.materials || [])) {
            const materialData = {
              id: material.id,
              title: material.title,
              type: material.type,
              itemType: material.itemType,
              sourceKind: material.sourceKind,
              isCompleted: false, // Will be updated below
              completedAt: undefined as Date | undefined,
              lessonId: section.id,
              lessonTitle: section.title,
              curriculumId: curriculum.id,
              curriculumTitle: curriculum.title,
              completionPercent: material.completionPercent || 0,
              orderIndex: material.orderIndex
            };
            
            materials.push(materialData);
          }
          
          materials.sort((a, b) => a.orderIndex - b.orderIndex);
          
          const sectionData = {
            id: section.id,
            title: section.title,
            orderIndex: section.orderIndex,
            materials
          };
          
          sections.push(sectionData);
        }
        
        sections.sort((a, b) => a.orderIndex - b.orderIndex);
        
        const curriculumData = {
          id: curriculum.id,
          title: curriculum.title,
          orderIndex: curriculum.orderIndex,
          sections
        };
        
        transformedCurricula.push(curriculumData);
      }
      
      transformedCurricula.sort((a, b) => a.orderIndex - b.orderIndex);
      
      // Collect all material IDs for bulk completion status check
      const allMaterialIds: string[] = [];
      transformedCurricula.forEach(curriculum => {
        curriculum.sections.forEach(section => {
          section.materials.forEach(material => {
            allMaterialIds.push(material.id);
          });
        });
      });
      
      // Fetch bulk completion status for all materials for this learner
      if (allMaterialIds.length > 0) {
        try {
          console.log(`📡 Fetching bulk completion status for ${allMaterialIds.length} materials for learner: ${learnerId}`);
          const completionStatuses = await apiClient.bulkGetMaterialCompletionStatus(allMaterialIds, learnerId);
          
          // Create a map for quick lookup
          const completionMap = new Map<string, { isCompleted: boolean; completedAt?: Date }>();
          completionStatuses.forEach(status => {
            completionMap.set(status.id, {
              isCompleted: status.isComplete,
              completedAt: status.completedAt ? new Date(status.completedAt) : undefined
            });
          });
          
          // Update completion status for all materials
          transformedCurricula.forEach(curriculum => {
            curriculum.sections.forEach(section => {
              section.materials.forEach(material => {
                const completion = completionMap.get(material.id);
                if (completion) {
                  material.isCompleted = completion.isCompleted;
                  material.completedAt = completion.completedAt;
                }
              });
            });
          });
          
          console.log(`✅ Updated completion status for ${allMaterialIds.length} materials. Completed: ${Array.from(completionMap.values()).filter(c => c.isCompleted).length}`);
        } catch (error) {
          console.error('Failed to fetch bulk material completion status:', error);
          // Keep default values (all materials as pending)
        }
      }
      
      setCurriculumProgress(transformedCurricula);
      
      // Also create flat materials list for backward compatibility
      const flatMaterials: MaterialProgressData[] = [];
      transformedCurricula.forEach(curriculum => {
        curriculum.sections.forEach(section => {
          flatMaterials.push(...section.materials);
        });
      });
      setMaterials(flatMaterials);
      
    } catch (error) {
      console.error('Error fetching learner materials:', error);
      toast.error('Failed to load learner material progress');
    } finally {
      setDataLoading(false);
    }
  };
  
  // useEffect hooks
  useEffect(() => {
    if (user) {
      fetchBatches();
      fetchInstructors();
    }
  }, [user, batchFilters]);
  
  useEffect(() => {
    if (navigation.selectedBatch) {
      fetchBatchLearners(navigation.selectedBatch.id);
    }
  }, [navigation.selectedBatch]);
  
  useEffect(() => {
    if (navigation.level === 'materials' && navigation.selectedBatch && navigation.selectedLearner) {
      fetchLearnerMaterials(navigation.selectedBatch.courseId, navigation.selectedLearner.userId);
    }
  }, [navigation.level, navigation.selectedBatch, navigation.selectedLearner]);

  // Navigation handlers
  const navigateToBatch = (batch: BatchData) => {
    setNavigation({
      level: 'learners',
      selectedBatch: batch,
      breadcrumbs: [
        { label: 'Batches', level: 'batches' },
        { label: batch.name, level: 'learners', data: batch }
      ]
    });
  };
  
  const navigateToLearner = (learner: LearnerProgressData) => {
    setNavigation({
      level: 'materials',
      selectedBatch: navigation.selectedBatch,
      selectedLearner: learner,
      breadcrumbs: [
        { label: 'Batches', level: 'batches' },
        { label: navigation.selectedBatch?.name || 'Batch', level: 'learners', data: navigation.selectedBatch },
        { label: learner.userName, level: 'materials', data: learner }
      ]
    });
  };
  
  const navigateBack = (level: ViewLevel, data?: any) => {
    if (level === 'batches') {
      setNavigation({
        level: 'batches',
        breadcrumbs: [{ label: 'Batches', level: 'batches' }]
      });
    } else if (level === 'learners') {
      setNavigation({
        level: 'learners',
        selectedBatch: data,
        breadcrumbs: [
          { label: 'Batches', level: 'batches' },
          { label: data?.name || 'Batch', level: 'learners', data }
        ]
      });
    }
  };
  
  // Filtered data processing
  const filteredBatches = useMemo(() => {
    let filtered = [...batches];
    
    if (batchFilters.search) {
      const searchLower = batchFilters.search.toLowerCase();
      filtered = filtered.filter(batch => 
        batch.name.toLowerCase().includes(searchLower) ||
        batch.courseName.toLowerCase().includes(searchLower)
      );
    }
    
    if (batchFilters.status) {
      filtered = filtered.filter(batch => batch.status === batchFilters.status);
    }
    
    return filtered;
  }, [batches, batchFilters, user]);
  
  const filteredLearners = useMemo(() => {
    let filtered = [...learners];
    
    if (learnerFilters.search) {
      const searchLower = learnerFilters.search.toLowerCase();
      filtered = filtered.filter(learner => 
        learner.userName.toLowerCase().includes(searchLower) ||
        learner.userEmail.toLowerCase().includes(searchLower)
      );
    }
    
    if (learnerFilters.progress !== 'all') {
      filtered = filtered.filter(learner => {
        if (learnerFilters.progress === 'low') return learner.overallProgress < 40;
        if (learnerFilters.progress === 'medium') return learner.overallProgress >= 40 && learner.overallProgress < 80;
        if (learnerFilters.progress === 'high') return learner.overallProgress >= 80;
        return true;
      });
    }
    
    // Sort learners
    filtered.sort((a, b) => {
      let comparison = 0;
      if (learnerFilters.sortBy === 'name') {
        comparison = a.userName.localeCompare(b.userName);
      } else if (learnerFilters.sortBy === 'progress') {
        comparison = a.overallProgress - b.overallProgress;
      }
      return learnerFilters.sortDirection === 'desc' ? -comparison : comparison;
    });
    
    return filtered;
  }, [learners, learnerFilters]);

  // Main render based on navigation level
  if (navigation.level === 'batches') {
    return (
      <div className="space-y-6">
        {/* Header with title */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-black">Learner Progress</h1>
            <p className="text-gray-400">Track and analyze learner progress across batches</p>
          </div>
        </div>

        {/* Batch Filters */}
        <Card className="bg-stone-50 border-gray-200">
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-slate-500" />
                  <Input
                    placeholder="Search batches by name or course..."
                    value={batchFilters.search}
                    onChange={(e) => setBatchFilters(prev => ({ ...prev, search: e.target.value }))}
                    className="pl-8 bg-white border-gray-200 focus:border-primary/40 text-slate-900"
                  />
                </div>
              </div>
              <Select value={batchFilters.status || "all"} onValueChange={(value) => setBatchFilters(prev => ({ ...prev, status: value === "all" ? "" : value }))}>
                <SelectTrigger className="w-[140px] bg-white border-gray-200 text-slate-900">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="upcoming">Upcoming</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
              {user?.role === UserRole.ADMIN && (
                <Select value={batchFilters.instructor || "all"} onValueChange={(value) => setBatchFilters(prev => ({ ...prev, instructor: value === "all" ? undefined : value }))}>
                  <SelectTrigger className="w-[160px] bg-white border-gray-200 text-slate-900">
                    <SelectValue placeholder="All Instructors" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Instructors</SelectItem>
                    {instructors.map((instructor) => (
                      <SelectItem key={instructor.id} value={instructor.id}>
                        {instructor.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </CardContent>
        </Card>
        
        {/* Batches Table */}
        <Card className="bg-stone-50 border-gray-200">
          <CardHeader>
            <CardTitle className="text-slate-900">Active Batches</CardTitle>
            <CardDescription className="text-slate-600">
              Select a batch to view learner progress details
            </CardDescription>
          </CardHeader>
          <CardContent>
            {(isLoading || dataLoading) ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Batch Name</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Enrolled Learners</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBatches.map((batch) => (
                    <TableRow 
                      key={batch.id}
                      className="cursor-pointer hover:bg-gray-50"
                      onClick={() => navigateToBatch(batch)}
                    >
                      <TableCell>
                        <div className="font-medium text-slate-900">{batch.name}</div>
                        {batch.instructorName && (
                          <div className="text-sm text-slate-500">Instructor: {batch.instructorName}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <BookOpen className="h-4 w-4 text-primary" />
                          <span className="text-slate-900">{batch.courseName}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm text-slate-600">
                          {batch.startDate.toLocaleDateString()} - {batch.endDate.toLocaleDateString()}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Users className="h-4 w-4 text-primary" />
                          <span className="font-medium text-slate-900">{batch.enrolledLearners}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={batch.status === 'active' ? 'default' : batch.status === 'upcoming' ? 'secondary' : 'outline'}>
                          {batch.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); navigateToBatch(batch); }}>
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (navigation.level === 'learners') {
    return (
      <div className="space-y-6">
        {/* Breadcrumb Navigation */}
        <div className="flex items-center gap-2 text-sm">
          {navigation.breadcrumbs.map((crumb, index) => (
            <React.Fragment key={index}>
              <button
                onClick={() => navigateBack(crumb.level, crumb.data)}
                className="text-primary hover:text-primary/80"
              >
                {crumb.label}
              </button>
              {index < navigation.breadcrumbs.length - 1 && (
                <ArrowRight className="h-4 w-4 text-slate-400" />
              )}
            </React.Fragment>
          ))}
        </div>

        {/* Learner Filters */}
        <Card className="bg-stone-50 border-gray-200">
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-slate-500" />
                  <Input
                    placeholder="Search learners by name or email..."
                    value={learnerFilters.search}
                    onChange={(e) => setLearnerFilters(prev => ({ ...prev, search: e.target.value }))}
                    className="pl-8 bg-white border-gray-200 focus:border-primary/40 text-slate-900"
                  />
                </div>
              </div>
              <Select value={learnerFilters.progress} onValueChange={(value: any) => setLearnerFilters(prev => ({ ...prev, progress: value }))}>
                <SelectTrigger className="w-[140px] bg-white border-gray-200 text-slate-900">
                  <SelectValue placeholder="Progress" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Progress</SelectItem>
                  <SelectItem value="low">Low (0-39%)</SelectItem>
                  <SelectItem value="medium">Medium (40-79%)</SelectItem>
                  <SelectItem value="high">High (80-100%)</SelectItem>
                </SelectContent>
              </Select>
              <Select value={learnerFilters.sortBy} onValueChange={(value: any) => setLearnerFilters(prev => ({ ...prev, sortBy: value }))}>
                <SelectTrigger className="w-[120px] bg-white border-gray-200 text-slate-900">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="name">Name</SelectItem>
                  <SelectItem value="progress">Progress</SelectItem>
                </SelectContent>
              </Select>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setLearnerFilters(prev => ({ ...prev, sortDirection: prev.sortDirection === 'asc' ? 'desc' : 'asc' }))}
                className="text-slate-900 border-gray-200"
              >
                {learnerFilters.sortDirection === 'asc' ? '↑' : '↓'}
              </Button>
            </div>
          </CardContent>
        </Card>
        
        {/* Learners Table */}
        <Card className="bg-stone-50 border-gray-200">
          <CardHeader>
            <CardTitle className="text-slate-900">Learners in {navigation.selectedBatch?.name}</CardTitle>
            <CardDescription className="text-slate-600">
              Click on a learner to view detailed material progress
            </CardDescription>
          </CardHeader>
          <CardContent>
            {(isLoading || dataLoading) ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Learner</TableHead>
                    <TableHead className="pr-8">Progress</TableHead>
                    <TableHead>Materials Completed</TableHead>
                    <TableHead>Last Activity</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLearners.map((learner) => (
                    <TableRow 
                      key={learner.userId}
                      className="cursor-pointer hover:bg-gray-50"
                      onClick={() => navigateToLearner(learner)}
                    >
                      <TableCell>
                        <div className="flex items-center space-x-3">
                          <Avatar className="h-9 w-9">
                            <AvatarImage src={learner.avatar} alt={learner.userName} />
                            <AvatarFallback>
                              {learner.userName.split(' ').map(n => n[0]).join('').slice(0, 2)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="flex items-center gap-2">
                              <div className="font-medium text-slate-900">{learner.userName}</div>
                              {learner.needsAttention && (
                                <AlertCircle className="h-4 w-4 text-destructive" />
                              )}
                            </div>
                            <div className="text-sm text-slate-500">{learner.userEmail}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="pr-8">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <Progress value={learner.overallProgress} className="flex-1" />
                            <span className="text-sm font-medium text-slate-900">{Math.round(learner.overallProgress)}%</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-slate-900">
                          {learner.materialsCompleted}/{learner.totalMaterials}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm text-slate-600">
                          {formatLastActivity(learner.lastActivity)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge 
                          variant={getStatusBadgeVariant(learner.enrollmentStatus)}
                          className={cn(
                            learner.enrollmentStatus.toLowerCase() === 'in progress' && "bg-yellow-100 text-yellow-800 hover:bg-yellow-200"
                          )}
                        >
                          {formatStatus(learner.enrollmentStatus)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); navigateToLearner(learner); }}>
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (navigation.level === 'materials') {
    return (
      <div className="space-y-6">
        {/* Breadcrumb Navigation */}
        <div className="flex items-center gap-2 text-sm">
          {navigation.breadcrumbs.map((crumb, index) => (
            <React.Fragment key={index}>
              <button
                onClick={() => navigateBack(crumb.level, crumb.data)}
                className="text-primary hover:text-primary/80"
              >
                {crumb.label}
              </button>
              {index < navigation.breadcrumbs.length - 1 && (
                <ArrowRight className="h-4 w-4 text-slate-400" />
              )}
            </React.Fragment>
          ))}
        </div>

        {/* Materials Table */}
        <Card className="bg-stone-50 border-gray-200">
          <CardHeader>
            <CardTitle className="text-slate-900">Material Progress for {navigation.selectedLearner?.userName}</CardTitle>
            <CardDescription className="text-slate-600">
              Detailed material completion status
            </CardDescription>
          </CardHeader>
          <CardContent>
            {(isLoading || dataLoading) ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="space-y-2">
                    <Skeleton className="h-6 w-1/3" />
                    <div className="pl-4 space-y-1">
                      <Skeleton className="h-4 w-1/2" />
                      <div className="pl-4 space-y-1">
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-4 w-3/4" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : curriculumProgress.length === 0 ? (
              <div className="text-center py-8">
                <BookOpen className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-600">No curriculum materials found for this course.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {curriculumProgress.map((curriculum) => (
                  <div key={curriculum.id} className="space-y-4">
                    {/* Topic Header */}
                    <div className="border-l-4 border-primary pl-4">
                      <h3 className="text-lg font-semibold text-slate-900">
                        {curriculum.title}
                      </h3>
                      <div className="flex items-center gap-2 mt-1">
                        <BookOpen className="h-4 w-4 text-primary" />
                        <span className="text-sm text-slate-600">
                          {curriculum.sections.length} lesson{curriculum.sections.length !== 1 ? 's' : ''}
                        </span>
                      </div>
                    </div>
                    
                    {/* Lessons */}
                    <div className="space-y-4 ml-4">
                      {curriculum.sections.map((section) => {
                        const completedMaterials = section.materials.filter(m => m.isCompleted).length;
                        const totalMaterials = section.materials.length;
                        const lessonProgress = totalMaterials > 0 ? (completedMaterials / totalMaterials) * 100 : 0;
                        
                        return (
                          <div key={section.id} className="bg-white rounded-lg border border-gray-200 p-4">
                            {/* Lesson Header */}
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-3">
                                <Calendar className="h-5 w-5 text-blue-600" />
                                <div>
                                  <h4 className="font-medium text-slate-900">
                                    {section.title}
                                  </h4>
                                  <div className="flex items-center gap-4 mt-1">
                                    <span className="text-sm text-slate-600">
                                      {completedMaterials}/{totalMaterials} materials completed
                                    </span>
                                    <Badge 
                                      variant={lessonProgress === 100 ? 'default' : lessonProgress > 0 ? 'secondary' : 'destructive'}
                                      className={cn(
                                        lessonProgress === 100 && "bg-green-100 text-green-800 hover:bg-green-200",
                                        lessonProgress > 0 && lessonProgress < 100 && "bg-yellow-100 text-yellow-800 hover:bg-yellow-200",
                                        lessonProgress === 0 && "bg-red-100 text-red-800 hover:bg-red-200"
                                      )}
                                    >
                                      {lessonProgress === 100 ? 'Completed' : lessonProgress > 0 ? 'In Progress' : 'Not Started'}
                                    </Badge>
                                  </div>
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="text-sm font-medium text-slate-900">{Math.round(lessonProgress)}%</div>
                                <Progress value={lessonProgress} className="w-24 mt-1" />
                              </div>
                            </div>
                            
                            {/* Materials */}
                            <div className="space-y-2 ml-6">
                              {section.materials.map((material) => {
                                const getTypeIcon = (type: string, itemType: string) => {
                                  switch (type.toLowerCase()) {
                                    case 'video': return <Video className="h-4 w-4 text-red-600" />;
                                    case 'pdf': case 'doc': return <FileText className="h-4 w-4 text-blue-600" />;
                                    case 'youtube': return <Video className="h-4 w-4 text-red-600" />;
                                    case 'link': return <Eye className="h-4 w-4 text-green-600" />;
                                    case 'html': return <FileText className="h-4 w-4 text-orange-600" />;
                                    default: return <FileText className="h-4 w-4 text-gray-600" />;
                                  }
                                };
                                
                                const getItemTypeLabel = (itemType: string) => {
                                  switch (itemType) {
                                    case 'study_material': return 'Study Material';
                                    case 'assessment': return 'Assessment';
                                    case 'live_class': return 'Live Class';
                                    case 'youtube_embed': return 'Video';
                                    default: return itemType;
                                  }
                                };
                                
                                return (
                                  <div 
                                    key={material.id} 
                                    className={cn(
                                      "flex items-center justify-between p-3 rounded-md border",
                                      material.isCompleted 
                                        ? "bg-green-50 border-green-200" 
                                        : "bg-gray-50 border-gray-200"
                                    )}
                                  >
                                    <div className="flex items-center gap-3 flex-1">
                                      {getTypeIcon(material.type, material.itemType)}
                                      <div className="flex-1">
                                        <div className="flex items-center gap-2">
                                          <span className="font-medium text-slate-900">
                                            {material.title}
                                          </span>
                                          <Badge variant="outline" className="text-xs">
                                            {getItemTypeLabel(material.itemType)}
                                          </Badge>
                                        </div>
                                        <div className="flex items-center gap-4 mt-1 text-sm text-slate-600">
                                          <span>Type: {material.type.toUpperCase()}</span>
                                        </div>
                                      </div>
                                    </div>
                                    
                                    <div className="flex items-center gap-3">
                                      {material.isCompleted ? (
                                        <div className="flex items-center gap-2">
                                          <Trophy className="h-4 w-4 text-green-600" />
                                          <div className="text-right">
                                            <div className="text-sm font-medium text-green-800">Completed</div>
                                            {material.completedAt && (
                                              <div className="text-xs text-green-600">
                                                {material.completedAt.toLocaleDateString()}
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                      ) : (
                                        <div className="flex items-center gap-2">
                                          <Clock className="h-4 w-4 text-orange-600" />
                                          <div className="text-right">
                                            <div className="text-sm font-medium text-orange-800">Pending</div>
                                            <div className="text-xs text-orange-600">Not started</div>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return null;
}