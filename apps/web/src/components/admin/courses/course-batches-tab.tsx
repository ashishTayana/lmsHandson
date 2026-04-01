'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu';
import { 
  Plus, 
  Search, 
  MoreHorizontal, 
  Edit, 
  Eye, 
  Users,
  Calendar,
  Clock,
  MapPin,
  Video,
  AlertCircle,
  RefreshCw,
  Filter
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { toast } from 'sonner';
import Link from 'next/link';

interface CourseBatchesTabProps {
  courseId: string;
  courseName: string;
}

interface Batch {
  id: string;
  name: string;
  description?: string;
  courseId: string;
  instructorId?: string;
  instructor?: {
    id: string;
    name: string;
    email: string;
  };
  maxEnrollments: number;
  currentEnrollments?: number;
  startDate: string;
  endDate: string;
  status: string;
  isOnline: boolean;
  location?: string;
  meetingLink?: string;
  createdAt: string;
  updatedAt: string;
}

const statusColors = {
  active: 'bg-success/10 text-success border-success/20',
  inactive: 'bg-muted/10 text-muted-foreground border-muted/20',
  completed: 'bg-primary/10 text-primary border-primary/20'
};

export function CourseBatchesTab({ courseId, courseName }: CourseBatchesTabProps) {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const fetchCourseBatches = async () => {
    try {
      setIsLoading(true);
      
      // For now, we'll use the general batches endpoint and filter by courseId
      // In the future, we might have a dedicated /courses/:id/batches endpoint
      const response = await apiClient.getBatches({ 
        page: 1, 
        limit: 100,
        search: searchQuery || undefined
      });
      
      // Filter batches by courseId (assuming the API returns all batches)
      const courseBatches = response.data.filter((batch: any) => 
        batch.courseId === courseId
      );
      
      setBatches(courseBatches || []);
    } catch (error) {
      console.error('Failed to fetch course batches:', error);
      toast.error('Failed to load course batches. Please try again.');
      setBatches([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCourseBatches();
  }, [courseId, searchQuery]);

  const handleCreateBatch = () => {
    // TODO: Implement create batch dialog
    toast.info('Create batch functionality will be implemented');
  };

  const handleViewBatch = (batch: Batch) => {
    // TODO: Navigate to batch detail page
    toast.info(`View batch: ${batch.name}`);
  };

  const handleEditBatch = (batch: Batch) => {
    // TODO: Implement edit batch dialog
    toast.info(`Edit batch: ${batch.name}`);
  };

  const filteredBatches = batches.filter(batch => {
    const matchesSearch = !searchQuery || 
      batch.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (batch.instructor?.name || '').toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || batch.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    return (
      <Badge className={statusColors[status as keyof typeof statusColors] || 'bg-muted/10 text-muted-foreground'}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getEnrollmentProgress = (current: number, max: number): number => {
    return max > 0 ? (current / max) * 100 : 0;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Training Batches</h3>
          <p className="text-sm text-muted-foreground">
            Manage training batches and cohorts for "{courseName}"
          </p>
        </div>
        <Button onClick={handleCreateBatch}>
          <Plus className="h-4 w-4 mr-2" />
          Create Batch
        </Button>
      </div>

      {/* Stats Overview */}
      <div className="grid gap-6 md:grid-cols-4">
        <Card className="bg-stone-50 border-gray-200">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <Users className="h-8 w-8 text-primary" />
              <div>
                <div className="text-2xl font-bold">{batches.length}</div>
                <p className="text-xs text-muted-foreground">Total Batches</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-stone-50 border-gray-200">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <Calendar className="h-8 w-8 text-success" />
              <div>
                <div className="text-2xl font-bold">
                  {batches.filter(b => b.status === 'active').length}
                </div>
                <p className="text-xs text-muted-foreground">Active</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-stone-50 border-gray-200">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <Clock className="h-8 w-8 text-accent" />
              <div>
                <div className="text-2xl font-bold">
                  {batches.filter(b => b.status === 'completed').length}
                </div>
                <p className="text-xs text-muted-foreground">Completed</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-stone-50 border-gray-200">
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <Users className="h-8 w-8 text-warning" />
              <div>
                <div className="text-2xl font-bold">
                  {batches.reduce((sum, b) => sum + (b.currentEnrollments || 0), 0)}
                </div>
                <p className="text-xs text-muted-foreground">Total Learners</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Search */}
      <Card className="bg-stone-50 border-gray-200">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Batch Management</CardTitle>
            <div className="flex items-center space-x-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search batches or instructors..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 w-64 bg-surface-100 border-border/50 focus:border-primary/50"
                />
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Filter className="h-4 w-4 mr-2" />
                    Status: {statusFilter === 'all' ? 'All' : statusFilter}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-stone-50 border-gray-200">
                  <DropdownMenuLabel>Filter by Status</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setStatusFilter('all')}>
                    All Batches
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setStatusFilter('active')}>
                    Active
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setStatusFilter('inactive')}>
                    Inactive
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setStatusFilter('completed')}>
                    Completed
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-16 bg-surface-100 rounded animate-pulse" />
              ))}
            </div>
          ) : filteredBatches.length === 0 ? (
            <div className="text-center py-12">
              <div className="space-y-4">
                <Users className="h-12 w-12 text-muted-foreground mx-auto" />
                <div className="space-y-2">
                  <h4 className="text-lg font-medium">No Batches Yet</h4>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto">
                    {searchQuery || statusFilter !== 'all' 
                      ? 'No batches match your search criteria'
                      : 'Create your first training batch to start organizing learners into cohorts'
                    }
                  </p>
                </div>
                {!searchQuery && statusFilter === 'all' && (
                  <Button onClick={handleCreateBatch}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create First Batch
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Batch</TableHead>
                  <TableHead>Instructor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Schedule</TableHead>
                  <TableHead>Enrollment</TableHead>
                  <TableHead>Format</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBatches.map((batch) => (
                  <TableRow key={batch.id} className="hover:bg-surface-100/50">
                    <TableCell>
                      <div className="space-y-1">
                        <div className="font-medium text-foreground">{batch.name}</div>
                        {batch.description && (
                          <div className="text-xs text-muted-foreground line-clamp-1">
                            {batch.description}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">
                        {batch.instructor?.name || 'Unknown'}
                      </div>
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(batch.status)}
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <div className="text-sm flex items-center space-x-1">
                          <Calendar className="h-3 w-3 text-muted-foreground" />
                          <span>{formatDate(batch.startDate)}</span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          to {formatDate(batch.endDate)}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-sm">
                          <span>{batch.currentEnrollments}/{batch.maxEnrollments}</span>
                          <span className="text-muted-foreground">
                            {Math.round(getEnrollmentProgress(batch.currentEnrollments || 0, batch.maxEnrollments))}%
                          </span>
                        </div>
                        <div className="w-full bg-muted/30 rounded-full h-1.5">
                          <div 
                            className="bg-primary rounded-full h-1.5 transition-all"
                            style={{ 
                              width: `${getEnrollmentProgress(batch.currentEnrollments || 0, batch.maxEnrollments)}%` 
                            }}
                          />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-1">
                        {batch.isOnline ? (
                          <>
                            <Video className="h-3 w-3 text-primary" />
                            <span className="text-xs text-primary">Online</span>
                          </>
                        ) : (
                          <>
                            <MapPin className="h-3 w-3 text-accent" />
                            <span className="text-xs text-accent">In-person</span>
                          </>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="bg-stone-50 border-gray-200">
                          <DropdownMenuItem onClick={() => handleViewBatch(batch)}>
                            <Eye className="mr-2 h-4 w-4" />
                            View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleEditBatch(batch)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit Batch
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem asChild>
                            <Link href={`/admin/batches/${batch.id}/students`}>
                              <Users className="mr-2 h-4 w-4" />
                              Manage Learners
                            </Link>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Future Enhancement Notice */}
      <Card className="bg-stone-50 border-gray-200">
        <CardContent className="p-4">
          <div className="flex items-start space-x-3">
            <AlertCircle className="h-5 w-5 text-accent flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-medium">Batch Management Enhancement</p>
              <p className="text-xs text-muted-foreground">
                Advanced batch creation, learner enrollment, and batch analytics 
                will be fully implemented in upcoming releases.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}