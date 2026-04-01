'use client';

import React, { useState, useMemo, useCallback, useRef, useEffect, memo } from 'react';
import { 
  User, 
  Calendar, 
  Clock, 
  Trophy, 
  AlertCircle, 
  TrendingUp, 
  Eye,
  Search,
  Filter
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface LearnerProgressData {
  userId: string;
  userName: string;
  userEmail: string;
  avatar?: string;
  enrollmentId: string;
  enrollmentStatus: string;
  enrolledAt: Date;
  courseId: string;
  courseName: string;
  batchId: string;
  batchName: string;
  overallProgress: number;
  lessonsCompleted: number;
  totalLessons: number;
  materialsCompleted: number;
  totalMaterials: number;
  quizzesCompleted: number;
  totalQuizzes: number;
  assignmentsCompleted: number;
  totalAssignments: number;
  timeSpent: number;
  lastActivity: Date;
  estimatedCompletion?: Date;
  averageScore?: number;
  completionRate: number;
  engagementScore: number;
  isActive: boolean;
  hasOverdueItems: boolean;
  needsAttention: boolean;
  isAheadOfSchedule: boolean;
  isBehindSchedule: boolean;
  currentLesson?: string;
  currentModule?: string;
  certificatesEarned: number;
  badgesEarned: number;
  milestonesReached: number;
  loginStreak: number;
  totalLogins: number;
  updatedAt: Date;
}

interface LearnerProgressTableProps {
  learners: LearnerProgressData[];
  isLoading?: boolean;
  onLearnerClick: (learner: LearnerProgressData) => void;
  onFilterChange?: (filters: TableFilters) => void;
  selectedLearner?: LearnerProgressData | null;
  showFilters?: boolean;
}

interface TableFilters {
  search: string;
  status: string;
  progressRange: [number, number];
  needsAttention: boolean;
}

interface ColumnConfig {
  key: string;
  label: string;
  width: number;
  sortable: boolean;
  align?: 'left' | 'center' | 'right';
}

const COLUMNS: ColumnConfig[] = [
  { key: 'learner', label: 'Learner', width: 280, sortable: true, align: 'left' },
  { key: 'course', label: 'Course/Batch', width: 200, sortable: true, align: 'left' },
  { key: 'progress', label: 'Progress', width: 150, sortable: true, align: 'center' },
  { key: 'performance', label: 'Performance', width: 120, sortable: true, align: 'center' },
  { key: 'activity', label: 'Last Activity', width: 140, sortable: true, align: 'center' },
  { key: 'status', label: 'Status', width: 120, sortable: true, align: 'center' },
  { key: 'actions', label: 'Actions', width: 100, sortable: false, align: 'center' }
];

const ROW_HEIGHT = 80;
const HEADER_HEIGHT = 60;

function getStatusColor(status: string): string {
  switch (status.toLowerCase()) {
    case 'active': return 'bg-green-500/20 text-green-400 border-green-500/30';
    case 'completed': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
    case 'suspended': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
    case 'withdrawn': return 'bg-red-500/20 text-red-400 border-red-500/30';
    case 'pending': return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
    default: return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30';
  }
}

function getEngagementColor(score: number): string {
  if (score >= 80) return 'text-green-400';
  if (score >= 60) return 'text-yellow-400';
  if (score >= 40) return 'text-orange-400';
  return 'text-red-400';
}

function formatTimeSpent(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0) {
    return `${hours}h ${mins > 0 ? `${mins}m` : ''}`;
  }
  return `${mins}m`;
}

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

function TableHeader({ columns, onSort, sortBy, sortOrder }: {
  columns: ColumnConfig[];
  onSort: (key: string) => void;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}) {
  return (
    <div 
      className="flex items-center bg-gray-800/50 border-b border-gray-700/50 sticky top-0 z-10"
      style={{ height: HEADER_HEIGHT }}
    >
      {columns.map((column) => (
        <div
          key={column.key}
          className={cn(
            "flex items-center px-4 py-3 text-sm font-medium text-gray-300",
            column.sortable && "cursor-pointer hover:bg-gray-700/30 transition-colors",
            `text-${column.align || 'left'}`
          )}
          style={{ width: column.width }}
          onClick={() => column.sortable && onSort(column.key)}
        >
          <span>{column.label}</span>
          {column.sortable && sortBy === column.key && (
            <span className="ml-1 text-cyan-400">
              {sortOrder === 'asc' ? '↑' : '↓'}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

interface LearnerRowProps {
  learner: LearnerProgressData;
  isSelected: boolean;
  onLearnerClick: (learner: LearnerProgressData) => void;
}

const LearnerRow = memo(function LearnerRow({
  learner,
  isSelected,
  onLearnerClick,
}: LearnerRowProps) {
  return (
    <div
      className={cn(
        "flex items-center px-0 border-b border-gray-700/30 cursor-pointer transition-all duration-200",
        "min-h-[80px]",
        "hover:bg-gray-800/30",
        isSelected && "bg-cyan-500/10 border-cyan-400/30"
      )}
      onClick={() => onLearnerClick(learner)}
    >
      {/* Learner Info */}
      <div className="flex items-center px-4" style={{ width: COLUMNS[0]?.width || 0 }}>
        <Avatar className="h-10 w-10 mr-3">
          <AvatarImage src={learner?.avatar} alt={learner?.userName || 'User'} />
          <AvatarFallback className="bg-gradient-to-br from-cyan-500 to-purple-500 text-white">
            {(learner?.userName || 'U').split(' ').map(n => n[0]).join('').slice(0, 2)}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-medium text-white truncate">{learner?.userName || 'Unknown'}</p>
            {learner.needsAttention && (
              <AlertCircle className="h-4 w-4 text-red-400 flex-shrink-0" />
            )}
            {learner.isAheadOfSchedule && (
              <TrendingUp className="h-4 w-4 text-green-400 flex-shrink-0" />
            )}
          </div>
          <p className="text-sm text-gray-400 truncate">{learner?.userEmail || ''}</p>
        </div>
      </div>

      {/* Course/Batch */}
      <div className="px-4" style={{ width: COLUMNS[1]?.width || 0 }}>
        <p className="text-sm font-medium text-white truncate">{learner?.courseName || 'Unknown Course'}</p>
        <p className="text-xs text-gray-400 truncate">{learner?.batchName || 'No Batch'}</p>
      </div>

      {/* Progress */}
      <div className="px-4 text-center" style={{ width: COLUMNS[2]?.width || 0 }}>
        <div className="flex items-center justify-center mb-1">
          <span className="text-sm font-medium text-white mr-2">{Math.round(learner?.overallProgress || 0)}%</span>
          <div className="flex-1 max-w-[80px]">
            <Progress value={learner?.overallProgress || 0} className="h-2" />
          </div>
        </div>
        <p className="text-xs text-gray-400">
          {learner?.lessonsCompleted || 0}/{learner?.totalLessons || 0} lessons
        </p>
      </div>

      {/* Performance */}
      <div className="px-4 text-center" style={{ width: COLUMNS[3]?.width || 0 }}>
        <div className="flex items-center justify-center gap-1 mb-1">
          <Trophy className="h-3 w-3 text-yellow-400" />
          <span className="text-sm font-medium text-white">
            {learner?.averageScore ? `${Math.round(learner.averageScore)}%` : 'N/A'}
          </span>
        </div>
        <div className={cn("text-xs", getEngagementColor(learner?.engagementScore || 0))}>
          Engagement: {Math.round(learner?.engagementScore || 0)}%
        </div>
      </div>

      {/* Last Activity */}
      <div className="px-4 text-center" style={{ width: COLUMNS[4]?.width || 0 }}>
        <div className="flex items-center justify-center gap-1 mb-1">
          <Clock className="h-3 w-3 text-cyan-400" />
          <span className="text-sm text-white">{formatLastActivity(learner?.lastActivity || new Date(0))}</span>
        </div>
        <p className="text-xs text-gray-400">{formatTimeSpent(learner?.timeSpent || 0)} spent</p>
      </div>

      {/* Status */}
      <div className="px-4 text-center" style={{ width: COLUMNS[5]?.width || 0 }}>
        <Badge variant="outline" className={cn("text-xs", getStatusColor(learner.enrollmentStatus))}>
          {learner.enrollmentStatus}
        </Badge>
        {learner.hasOverdueItems && (
          <div className="text-xs text-red-400 mt-1">Overdue items</div>
        )}
      </div>

      {/* Actions */}
      <div className="px-4 text-center" style={{ width: COLUMNS[6]?.width || 0 }}>
        <Button
          variant="ghost"
          size="sm"
          className="text-cyan-400 hover:bg-cyan-400/10 h-8 w-8 p-0"
          onClick={(e) => {
            e.stopPropagation();
            onLearnerClick(learner);
          }}
        >
          <Eye className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
});

export function LearnerProgressTable({ 
  learners, 
  isLoading = false, 
  onLearnerClick,
  onFilterChange,
  selectedLearner,
  showFilters = true
}: LearnerProgressTableProps) {
  const [sortBy, setSortBy] = useState('userName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [filters, setFilters] = useState<TableFilters>({
    search: '',
    status: '',
    progressRange: [0, 100],
    needsAttention: false
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const [tableHeight, setTableHeight] = useState(600);

  // Update table height based on container
  useEffect(() => {
    const updateHeight = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const availableHeight = window.innerHeight - rect.top - 100; // Leave some margin
        setTableHeight(Math.max(400, Math.min(800, availableHeight)));
      }
    };

    updateHeight();
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, []);

  // Filtered and sorted learners
  const processedLearners = useMemo(() => {
    let filtered = [...learners];

    // Apply filters
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      filtered = filtered.filter(learner => 
        learner.userName.toLowerCase().includes(searchLower) ||
        learner.userEmail.toLowerCase().includes(searchLower) ||
        learner.courseName.toLowerCase().includes(searchLower) ||
        learner.batchName.toLowerCase().includes(searchLower)
      );
    }

    if (filters.status) {
      filtered = filtered.filter(learner => learner.enrollmentStatus === filters.status);
    }

    if (filters.needsAttention) {
      filtered = filtered.filter(learner => learner.needsAttention);
    }

    filtered = filtered.filter(learner => 
      learner.overallProgress >= filters.progressRange[0] &&
      learner.overallProgress <= filters.progressRange[1]
    );

    // Apply sorting
    filtered.sort((a, b) => {
      let aValue: any;
      let bValue: any;

      switch (sortBy) {
        case 'learner':
          aValue = a.userName.toLowerCase();
          bValue = b.userName.toLowerCase();
          break;
        case 'course':
          aValue = a.courseName.toLowerCase();
          bValue = b.courseName.toLowerCase();
          break;
        case 'progress':
          aValue = a.overallProgress;
          bValue = b.overallProgress;
          break;
        case 'performance':
          aValue = a.averageScore || 0;
          bValue = b.averageScore || 0;
          break;
        case 'activity':
          aValue = a.lastActivity.getTime();
          bValue = b.lastActivity.getTime();
          break;
        case 'status':
          aValue = a.enrollmentStatus.toLowerCase();
          bValue = b.enrollmentStatus.toLowerCase();
          break;
        default:
          aValue = a.userName.toLowerCase();
          bValue = b.userName.toLowerCase();
      }

      if (typeof aValue === 'string' && typeof bValue === 'string') {
        return sortOrder === 'asc' ? aValue.localeCompare(bValue) : bValue.localeCompare(aValue);
      }

      if (sortOrder === 'asc') {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      } else {
        return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
      }
    });

    return filtered;
  }, [learners, filters, sortBy, sortOrder]);

  const handleSort = useCallback((key: string) => {
    if (sortBy === key) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(key);
      setSortOrder('asc');
    }
  }, [sortBy, sortOrder]);

  const handleFilterChange = useCallback((newFilters: Partial<TableFilters>) => {
    const updatedFilters = { ...filters, ...newFilters };
    setFilters(updatedFilters);
    onFilterChange?.(updatedFilters);
  }, [filters, onFilterChange]);

  if (isLoading) {
    return (
      <Card className="bg-gradient-to-br from-gray-900/40 to-gray-800/40 backdrop-blur-sm border-gray-700/50">
        <CardHeader>
          <CardTitle className="text-white">Learner Progress</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center space-x-4">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-[200px]" />
                  <Skeleton className="h-3 w-[150px]" />
                </div>
                <Skeleton className="h-4 w-[100px]" />
                <Skeleton className="h-4 w-[80px]" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const totalWidth = COLUMNS.reduce((sum, col) => sum + col.width, 0);

  return (
    <Card className="bg-gradient-to-br from-gray-900/40 to-gray-800/40 backdrop-blur-sm border-gray-700/50">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-white">Learner Progress</CardTitle>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-400">
              {processedLearners.length} of {learners.length} learners
            </span>
            {showFilters && (
              <Button
                variant="outline"
                size="sm"
                className="text-gray-300 border-gray-600 hover:bg-gray-700/50"
              >
                <Filter className="h-4 w-4 mr-2" />
                Filter
              </Button>
            )}
          </div>
        </div>

        {/* Quick filters */}
        {showFilters && (
          <div className="flex items-center gap-4 mt-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search learners..."
                value={filters.search}
                onChange={(e) => handleFilterChange({ search: e.target.value })}
                className="pl-10 bg-gray-800/50 border-gray-600 text-white placeholder-gray-400"
              />
            </div>
            <Button
              variant={filters.needsAttention ? "default" : "outline"}
              size="sm"
              onClick={() => handleFilterChange({ needsAttention: !filters.needsAttention })}
              className={cn(
                filters.needsAttention
                  ? "bg-red-500 hover:bg-red-600 text-white"
                  : "text-gray-300 border-gray-600 hover:bg-gray-700/50"
              )}
            >
              <AlertCircle className="h-4 w-4 mr-2" />
              Needs Attention
            </Button>
          </div>
        )}
      </CardHeader>
      <CardContent className="p-0" ref={containerRef}>
        <div className="border rounded-lg overflow-hidden bg-gray-800/20">
          <TableHeader
            columns={COLUMNS}
            onSort={handleSort}
            sortBy={sortBy}
            sortOrder={sortOrder}
          />
          
          {processedLearners.length === 0 ? (
            <div className="text-center py-12">
              <User className="h-12 w-12 text-gray-500 mx-auto mb-3" />
              <p className="text-gray-400 mb-4">No learners found matching your criteria</p>
              <Button 
                variant="outline" 
                onClick={() => setFilters({
                  search: '',
                  status: '',
                  progressRange: [0, 100],
                  needsAttention: false
                })}
                className="text-cyan-400 border-cyan-400/30 hover:bg-cyan-400/10"
              >
                Clear Filters
              </Button>
            </div>
          ) : (
            <div
              className="overflow-y-auto"
              style={{
                maxHeight: `${Math.max(ROW_HEIGHT * 4, tableHeight - HEADER_HEIGHT)}px`,
              }}
            >
              <div style={{ minWidth: totalWidth }}>
                {processedLearners.map((learner) => (
                  <LearnerRow
                    key={`${learner.userId}-${learner.enrollmentId}`}
                    learner={learner}
                    isSelected={selectedLearner?.userId === learner.userId}
                    onLearnerClick={onLearnerClick}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
