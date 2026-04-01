'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { Filter, X, Calendar, Users, BookOpen, BarChart3, Search, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';

interface Course {
  id: string;
  title: string;
}

interface Batch {
  id: string;
  name: string;
  courseId: string;
}

interface LearnerProgressFilters {
  courseId?: string;
  batchId?: string;
  enrollmentStatus?: string;
  progressRange?: {
    min: number;
    max: number;
  };
  lastActivityRange?: {
    from: Date;
    to: Date;
  };
  needsAttention?: boolean;
  isActive?: boolean;
  hasOverdueItems?: boolean;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

interface ProgressFiltersProps {
  filters: LearnerProgressFilters;
  onFiltersChange: (filters: LearnerProgressFilters) => void;
  courses: Course[];
  batches: Batch[];
  isLoading?: boolean;
  totalLearners?: number;
  filteredCount?: number;
  onExport?: () => void;
  onReset?: () => void;
  compact?: boolean;
}

const ENROLLMENT_STATUS_OPTIONS = [
  { value: '', label: 'All Status' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'withdrawn', label: 'Withdrawn' },
  { value: 'pending', label: 'Pending' }
];

const SORT_OPTIONS = [
  { value: 'userName', label: 'Name' },
  { value: 'overallProgress', label: 'Progress' },
  { value: 'lastActivity', label: 'Last Activity' },
  { value: 'enrolledAt', label: 'Enrollment Date' },
  { value: 'averageScore', label: 'Average Score' },
  { value: 'timeSpent', label: 'Time Spent' },
  { value: 'engagementScore', label: 'Engagement' }
];

function FilterBadge({ 
  label, 
  value, 
  onRemove, 
  variant = "secondary" 
}: { 
  label: string; 
  value: string; 
  onRemove: () => void;
  variant?: "default" | "secondary" | "destructive" | "outline";
}) {
  return (
    <Badge variant={variant} className="flex items-center gap-1 py-1 px-2">
      <span className="text-xs">{label}: {value}</span>
      <Button
        variant="ghost"
        size="sm"
        className="h-4 w-4 p-0 hover:bg-transparent"
        onClick={onRemove}
      >
        <X className="h-3 w-3" />
      </Button>
    </Badge>
  );
}

export function ProgressFilters({
  filters,
  onFiltersChange,
  courses,
  batches,
  isLoading = false,
  totalLearners = 0,
  filteredCount = 0,
  onExport,
  onReset,
  compact = false
}: ProgressFiltersProps) {
  const [isExpanded, setIsExpanded] = useState(!compact);
  const [dateRangeOpen, setDateRangeOpen] = useState(false);
  const [tempDateRange, setTempDateRange] = useState<{from?: Date; to?: Date}>({});

  // Filter available batches based on selected course
  const availableBatches = useMemo(() => {
    if (!filters.courseId) return batches;
    return batches.filter(batch => batch.courseId === filters.courseId);
  }, [batches, filters.courseId]);

  // Get active filter count
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.search) count++;
    if (filters.courseId) count++;
    if (filters.batchId) count++;
    if (filters.enrollmentStatus) count++;
    if (filters.progressRange && (filters.progressRange.min > 0 || filters.progressRange.max < 100)) count++;
    if (filters.lastActivityRange) count++;
    if (filters.needsAttention) count++;
    if (filters.isActive !== undefined) count++;
    if (filters.hasOverdueItems) count++;
    return count;
  }, [filters]);

  // Get active filter badges
  const activeFilterBadges = useMemo(() => {
    const badges = [];
    
    if (filters.search) {
      badges.push({
        key: 'search',
        label: 'Search',
        value: filters.search,
        onRemove: () => updateFilter('search', '')
      });
    }

    if (filters.courseId) {
      const course = courses.find(c => c.id === filters.courseId);
      badges.push({
        key: 'course',
        label: 'Course',
        value: course?.title || 'Unknown',
        onRemove: () => updateFilter('courseId', '')
      });
    }

    if (filters.batchId) {
      const batch = batches.find(b => b.id === filters.batchId);
      badges.push({
        key: 'batch',
        label: 'Batch',
        value: batch?.name || 'Unknown',
        onRemove: () => updateFilter('batchId', '')
      });
    }

    if (filters.enrollmentStatus) {
      const status = ENROLLMENT_STATUS_OPTIONS.find(s => s.value === filters.enrollmentStatus);
      badges.push({
        key: 'status',
        label: 'Status',
        value: status?.label || filters.enrollmentStatus,
        onRemove: () => updateFilter('enrollmentStatus', '')
      });
    }

    if (filters.progressRange && (filters.progressRange.min > 0 || filters.progressRange.max < 100)) {
      badges.push({
        key: 'progress',
        label: 'Progress',
        value: `${filters.progressRange.min}% - ${filters.progressRange.max}%`,
        onRemove: () => updateFilter('progressRange', { min: 0, max: 100 })
      });
    }

    if (filters.lastActivityRange) {
      badges.push({
        key: 'activity',
        label: 'Activity',
        value: `${filters.lastActivityRange.from.toLocaleDateString()} - ${filters.lastActivityRange.to.toLocaleDateString()}`,
        onRemove: () => updateFilter('lastActivityRange', undefined)
      });
    }

    if (filters.needsAttention) {
      badges.push({
        key: 'attention',
        label: 'Needs Attention',
        value: 'Yes',
        onRemove: () => updateFilter('needsAttention', undefined)
      });
    }

    if (filters.isActive !== undefined) {
      badges.push({
        key: 'active',
        label: 'Active',
        value: filters.isActive ? 'Yes' : 'No',
        onRemove: () => updateFilter('isActive', undefined)
      });
    }

    if (filters.hasOverdueItems) {
      badges.push({
        key: 'overdue',
        label: 'Has Overdue',
        value: 'Yes',
        onRemove: () => updateFilter('hasOverdueItems', undefined)
      });
    }

    return badges;
  }, [filters, courses, batches]);

  const updateFilter = useCallback((key: keyof LearnerProgressFilters, value: any) => {
    const newFilters = { ...filters };
    
    if (value === '' || value === undefined) {
      delete (newFilters as any)[key];
    } else {
      (newFilters as any)[key] = value;
    }

    // Reset batch filter when course changes
    if (key === 'courseId' && newFilters.batchId) {
      const batchExists = batches.find(b => b.id === newFilters.batchId && b.courseId === value);
      if (!batchExists) {
        delete newFilters.batchId;
      }
    }

    onFiltersChange(newFilters);
  }, [filters, onFiltersChange, batches]);

  const handleProgressRangeChange = useCallback((values: number[]) => {
    updateFilter('progressRange', { min: values[0], max: values[1] });
  }, [updateFilter]);

  const handleDateRangeApply = useCallback(() => {
    if (tempDateRange.from && tempDateRange.to) {
      updateFilter('lastActivityRange', {
        from: tempDateRange.from,
        to: tempDateRange.to
      });
    }
    setDateRangeOpen(false);
    setTempDateRange({});
  }, [tempDateRange, updateFilter]);

  const handleReset = useCallback(() => {
    onReset?.();
    setTempDateRange({});
  }, [onReset]);

  if (compact && !isExpanded) {
    return (
      <div className="flex items-center justify-between p-4 bg-gray-800/20 rounded-lg border border-gray-700/30">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(true)}
            className="text-gray-300 hover:text-white"
          >
            <Filter className="h-4 w-4 mr-2" />
            Filters
            {activeFilterCount > 0 && (
              <Badge variant="secondary" className="ml-2 h-5 w-5 p-0 text-xs">
                {activeFilterCount}
              </Badge>
            )}
          </Button>
          
          <div className="text-sm text-gray-400">
            {filteredCount} of {totalLearners} learners
          </div>

          {activeFilterBadges.length > 0 && (
            <div className="flex items-center gap-2">
              {activeFilterBadges.slice(0, 3).map((badge) => (
                <FilterBadge
                  key={badge.key}
                  label={badge.label}
                  value={badge.value}
                  onRemove={badge.onRemove}
                  variant="outline"
                />
              ))}
              {activeFilterBadges.length > 3 && (
                <Badge variant="outline" className="text-xs">
                  +{activeFilterBadges.length - 3} more
                </Badge>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {onExport && (
            <Button
              variant="outline"
              size="sm"
              onClick={onExport}
              disabled={isLoading}
              className="text-cyan-400 border-cyan-400/30 hover:bg-cyan-400/10"
            >
              Export CSV
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <Card className="bg-gradient-to-br from-gray-900/40 to-gray-800/40 backdrop-blur-sm border-gray-700/50">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-white flex items-center gap-2">
            <Filter className="h-5 w-5 text-cyan-400" />
            Filters
            {activeFilterCount > 0 && (
              <Badge variant="secondary" className="ml-2">
                {activeFilterCount} active
              </Badge>
            )}
          </CardTitle>
          <div className="flex items-center gap-2">
            <div className="text-sm text-gray-400">
              {filteredCount} of {totalLearners} learners
            </div>
            {compact && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsExpanded(false)}
                className="text-gray-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        {/* Active Filter Badges */}
        {activeFilterBadges.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            {activeFilterBadges.map((badge) => (
              <FilterBadge
                key={badge.key}
                label={badge.label}
                value={badge.value}
                onRemove={badge.onRemove}
              />
            ))}
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Search */}
        <div className="space-y-2">
          <Label className="text-gray-300">Search Learners</Label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder="Search by name or email..."
              value={filters.search || ''}
              onChange={(e) => updateFilter('search', e.target.value)}
              className="pl-10 bg-gray-800/50 border-gray-600 text-white placeholder-gray-400"
            />
          </div>
        </div>

        {/* Course and Batch Filters */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label className="text-gray-300">Course</Label>
            <Select value={filters.courseId || ''} onValueChange={(value) => updateFilter('courseId', value)}>
              <SelectTrigger className="bg-gray-800/50 border-gray-600 text-white">
                <SelectValue placeholder="All Courses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Courses</SelectItem>
                {courses.map((course) => (
                  <SelectItem key={course.id} value={course.id}>
                    {course.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-gray-300">Batch</Label>
            <Select 
              value={filters.batchId || ''} 
              onValueChange={(value) => updateFilter('batchId', value)}
              disabled={!filters.courseId}
            >
              <SelectTrigger className="bg-gray-800/50 border-gray-600 text-white">
                <SelectValue placeholder="All Batches" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Batches</SelectItem>
                {availableBatches.map((batch) => (
                  <SelectItem key={batch.id} value={batch.id}>
                    {batch.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Status and Sorting */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label className="text-gray-300">Enrollment Status</Label>
            <Select value={filters.enrollmentStatus || ''} onValueChange={(value) => updateFilter('enrollmentStatus', value)}>
              <SelectTrigger className="bg-gray-800/50 border-gray-600 text-white">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                {ENROLLMENT_STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-gray-300">Sort By</Label>
            <Select value={filters.sortBy || 'userName'} onValueChange={(value) => updateFilter('sortBy', value)}>
              <SelectTrigger className="bg-gray-800/50 border-gray-600 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-gray-300">Sort Order</Label>
            <Select value={filters.sortOrder || 'asc'} onValueChange={(value) => updateFilter('sortOrder', value)}>
              <SelectTrigger className="bg-gray-800/50 border-gray-600 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="asc">Ascending</SelectItem>
                <SelectItem value="desc">Descending</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Progress Range */}
        <div className="space-y-2">
          <Label className="text-gray-300">
            Progress Range: {filters.progressRange?.min || 0}% - {filters.progressRange?.max || 100}%
          </Label>
          <Slider
            value={[filters.progressRange?.min || 0, filters.progressRange?.max || 100]}
            onValueChange={handleProgressRangeChange}
            max={100}
            min={0}
            step={1}
            className="w-full"
          />
        </div>

        {/* Date Range Filter */}
        <div className="space-y-2">
          <Label className="text-gray-300">Last Activity Range</Label>
          <Popover open={dateRangeOpen} onOpenChange={setDateRangeOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "justify-start text-left font-normal bg-gray-800/50 border-gray-600 text-white",
                  !filters.lastActivityRange && "text-gray-400"
                )}
              >
                <Calendar className="mr-2 h-4 w-4" />
                {filters.lastActivityRange ? (
                  `${filters.lastActivityRange.from.toLocaleDateString()} - ${filters.lastActivityRange.to.toLocaleDateString()}`
                ) : (
                  'Select date range'
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm text-gray-300 mb-2 block">From</Label>
                    <CalendarComponent
                      mode="single"
                      selected={tempDateRange.from}
                      onSelect={(date) => setTempDateRange(prev => ({ ...prev, from: date }))}
                      className="rounded-md border"
                    />
                  </div>
                  <div>
                    <Label className="text-sm text-gray-300 mb-2 block">To</Label>
                    <CalendarComponent
                      mode="single"
                      selected={tempDateRange.to}
                      onSelect={(date) => setTempDateRange(prev => ({ ...prev, to: date }))}
                      className="rounded-md border"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setDateRangeOpen(false);
                      setTempDateRange({});
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleDateRangeApply}
                    disabled={!tempDateRange.from || !tempDateRange.to}
                    className="bg-cyan-500 hover:bg-cyan-600"
                  >
                    Apply
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>

        {/* Boolean Filters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex items-center justify-between p-3 rounded-lg bg-gray-800/30 border border-gray-700/30">
            <Label className="text-gray-300">Needs Attention</Label>
            <Switch
              checked={filters.needsAttention || false}
              onCheckedChange={(checked) => updateFilter('needsAttention', checked || undefined)}
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-gray-800/30 border border-gray-700/30">
            <Label className="text-gray-300">Active Learners</Label>
            <Switch
              checked={filters.isActive === true}
              onCheckedChange={(checked) => updateFilter('isActive', checked ? true : undefined)}
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-gray-800/30 border border-gray-700/30">
            <Label className="text-gray-300">Has Overdue Items</Label>
            <Switch
              checked={filters.hasOverdueItems || false}
              onCheckedChange={(checked) => updateFilter('hasOverdueItems', checked || undefined)}
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-between pt-4 border-t border-gray-700/30">
          <Button
            variant="outline"
            onClick={handleReset}
            disabled={isLoading || activeFilterCount === 0}
            className="text-gray-300 border-gray-600 hover:bg-gray-700/50"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Reset Filters
          </Button>

          {onExport && (
            <Button
              onClick={onExport}
              disabled={isLoading}
              className="bg-cyan-500 hover:bg-cyan-600 text-white"
            >
              <BarChart3 className="h-4 w-4 mr-2" />
              Export CSV ({filteredCount} rows)
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}