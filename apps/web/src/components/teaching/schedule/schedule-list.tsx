'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { Clock, Users, MapPin, Calendar, Filter, Search, ChevronDown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface ScheduleEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  type: string;
  status: string;
  courseId: string;
  batchId: string;
  courseName?: string;
  batchName?: string;
  location?: string;
  attendees?: number;
  description?: string;
  duration?: number;
}

interface ScheduleListProps {
  events: ScheduleEvent[];
  courses: Array<{ id: string; title: string }>;
  batches: Array<{ id: string; name: string; courseId: string }>;
  onEventClick: (event: ScheduleEvent) => void;
  isLoading?: boolean;
}

interface Filters {
  search: string;
  courseId: string;
  batchId: string;
  status: string;
  type: string;
  dateRange: string;
}

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Status' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' }
];

const TYPE_OPTIONS = [
  { value: 'all', label: 'All Types' },
  { value: 'lesson', label: 'Lesson' },
  { value: 'assessment', label: 'Assessment' },
  { value: 'lab', label: 'Lab' },
  { value: 'workshop', label: 'Workshop' },
  { value: 'project', label: 'Project' },
  { value: 'meeting', label: 'Meeting' }
];

const DATE_RANGE_OPTIONS = [
  { value: 'all', label: 'All Time' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This Week' },
  { value: 'month', label: 'This Month' },
  { value: 'upcoming', label: 'Upcoming Only' }
];

function getStatusColor(status: string): string {
  switch (status.toLowerCase()) {
    case 'upcoming': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
    case 'active': return 'bg-green-500/20 text-green-400 border-green-500/30';
    case 'completed': return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
    case 'cancelled': return 'bg-red-500/20 text-red-400 border-red-500/30';
    default: return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30';
  }
}

function getTypeColor(type: string): string {
  switch (type.toLowerCase()) {
    case 'lesson': return 'bg-purple-500/20 text-purple-400 border-purple-500/30';
    case 'assessment': return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
    case 'lab': return 'bg-green-500/20 text-green-400 border-green-500/30';
    case 'workshop': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
    case 'project': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
    case 'meeting': return 'bg-pink-500/20 text-pink-400 border-pink-500/30';
    default: return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30';
  }
}

function formatDateTime(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0) {
    return `${hours}h ${mins > 0 ? `${mins}m` : ''}`;
  }
  return `${mins}m`;
}

function EventListItem({ event, onClick }: { event: ScheduleEvent; onClick: (event: ScheduleEvent) => void }) {
  return (
    <div 
      className={cn(
        "p-4 rounded-lg cursor-pointer transition-all duration-200 hover:scale-[1.01]",
        "bg-gradient-to-r from-gray-800/60 to-gray-700/60 backdrop-blur-sm",
        "border border-gray-600/30 hover:border-cyan-400/50 hover:shadow-lg"
      )}
      onClick={() => onClick(event)}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-semibold text-white mb-1 truncate">{event.title}</h3>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="outline" className={cn("text-xs", getStatusColor(event.status))}>
              {event.status}
            </Badge>
            <Badge variant="outline" className={cn("text-xs", getTypeColor(event.type))}>
              {event.type}
            </Badge>
          </div>
        </div>
        <div className="text-right">
          <div className="text-sm text-gray-300 mb-1">
            {formatDateTime(event.start)}
          </div>
          {event.duration && (
            <div className="text-xs text-gray-400">
              {formatDuration(event.duration)}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          {event.courseName && (
            <div className="flex items-center gap-2 text-sm text-gray-300">
              <Calendar className="h-4 w-4 text-cyan-400 flex-shrink-0" />
              <span className="truncate">{event.courseName}</span>
            </div>
          )}
          {event.batchName && (
            <div className="flex items-center gap-2 text-sm text-gray-300">
              <Users className="h-4 w-4 text-purple-400 flex-shrink-0" />
              <span className="truncate">{event.batchName}</span>
            </div>
          )}
        </div>
        
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-gray-300">
            <Clock className="h-4 w-4 text-green-400 flex-shrink-0" />
            <span>
              {event.start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - 
              {event.end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
          {event.location && (
            <div className="flex items-center gap-2 text-sm text-gray-300">
              <MapPin className="h-4 w-4 text-orange-400 flex-shrink-0" />
              <span className="truncate">{event.location}</span>
            </div>
          )}
          {typeof event.attendees === 'number' && (
            <div className="flex items-center gap-2 text-sm text-gray-300">
              <Users className="h-4 w-4 text-blue-400 flex-shrink-0" />
              <span>{event.attendees} attendees</span>
            </div>
          )}
        </div>
      </div>

      {event.description && (
        <div className="mt-3 pt-3 border-t border-gray-600/30">
          <p className="text-sm text-gray-400 line-clamp-2">{event.description}</p>
        </div>
      )}
    </div>
  );
}

export function ScheduleList({ events, courses, batches, onEventClick, isLoading = false }: ScheduleListProps) {
  const [filters, setFilters] = useState<Filters>({
    search: '',
    courseId: 'all',
    batchId: 'all',
    status: 'all',
    type: 'all',
    dateRange: 'all'
  });
  const [showFilters, setShowFilters] = useState(false);

  const filteredEvents = useMemo(() => {
    let filtered = [...events];

    // Search filter
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      filtered = filtered.filter(event =>
        event.title.toLowerCase().includes(searchLower) ||
        event.courseName?.toLowerCase().includes(searchLower) ||
        event.batchName?.toLowerCase().includes(searchLower) ||
        event.description?.toLowerCase().includes(searchLower)
      );
    }

    // Course filter
    if (filters.courseId !== 'all') {
      filtered = filtered.filter(event => event.courseId === filters.courseId);
    }

    // Batch filter
    if (filters.batchId !== 'all') {
      filtered = filtered.filter(event => event.batchId === filters.batchId);
    }

    // Status filter
    if (filters.status !== 'all') {
      filtered = filtered.filter(event => event.status === filters.status);
    }

    // Type filter
    if (filters.type !== 'all') {
      filtered = filtered.filter(event => event.type === filters.type);
    }

    // Date range filter
    if (filters.dateRange !== 'all') {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const week = new Date(today);
      week.setDate(today.getDate() + 7);
      const month = new Date(today);
      month.setMonth(today.getMonth() + 1);

      filtered = filtered.filter(event => {
        const eventDate = new Date(event.start);
        switch (filters.dateRange) {
          case 'today':
            return eventDate.toDateString() === today.toDateString();
          case 'week':
            return eventDate >= today && eventDate < week;
          case 'month':
            return eventDate >= today && eventDate < month;
          case 'upcoming':
            return eventDate >= now;
          default:
            return true;
        }
      });
    }

    // Sort by start date
    return filtered.sort((a, b) => a.start.getTime() - b.start.getTime());
  }, [events, filters]);

  const batchOptions = useMemo(() => {
    const filteredBatches = filters.courseId === 'all' 
      ? batches 
      : batches.filter(batch => batch.courseId === filters.courseId);
    
    return [
      { value: 'all', label: 'All Batches' },
      ...filteredBatches.map(batch => ({ value: batch.id, label: batch.name }))
    ];
  }, [batches, filters.courseId]);

  const updateFilter = useCallback((key: keyof Filters, value: string) => {
    setFilters(prev => {
      const newFilters = { ...prev, [key]: value };
      
      // Reset batch filter when course changes
      if (key === 'courseId' && value !== prev.courseId) {
        newFilters.batchId = 'all';
      }
      
      return newFilters;
    });
  }, []);

  if (isLoading) {
    return (
      <Card className="bg-gradient-to-br from-gray-900/40 to-gray-800/40 backdrop-blur-sm border-gray-700/50">
        <CardHeader>
          <div className="flex items-center justify-between">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-8 w-24" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-32 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-gradient-to-br from-gray-900/40 to-gray-800/40 backdrop-blur-sm border-gray-700/50">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-white">Schedule List</CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
            className="text-gray-300 border-gray-600 hover:bg-gray-700/50"
          >
            <Filter className="h-4 w-4 mr-2" />
            Filters
            <ChevronDown className={cn("h-4 w-4 ml-2 transition-transform", showFilters && "rotate-180")} />
          </Button>
        </div>
        
        {showFilters && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder="Search events..."
                  value={filters.search}
                  onChange={(e) => updateFilter('search', e.target.value)}
                  className="pl-10 bg-gray-800/50 border-gray-600 text-white placeholder-gray-400"
                />
              </div>

              <Select value={filters.courseId} onValueChange={(value) => updateFilter('courseId', value)}>
                <SelectTrigger className="bg-gray-800/50 border-gray-600 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Courses</SelectItem>
                  {courses.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filters.batchId} onValueChange={(value) => updateFilter('batchId', value)}>
                <SelectTrigger className="bg-gray-800/50 border-gray-600 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {batchOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Select value={filters.status} onValueChange={(value) => updateFilter('status', value)}>
                <SelectTrigger className="bg-gray-800/50 border-gray-600 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filters.type} onValueChange={(value) => updateFilter('type', value)}>
                <SelectTrigger className="bg-gray-800/50 border-gray-600 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TYPE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filters.dateRange} onValueChange={(value) => updateFilter('dateRange', value)}>
                <SelectTrigger className="bg-gray-800/50 border-gray-600 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DATE_RANGE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
      </CardHeader>
      <CardContent>
        <div className="mb-4 text-sm text-gray-400">
          Showing {filteredEvents.length} of {events.length} events
        </div>
        
        {filteredEvents.length === 0 ? (
          <div className="text-center py-12">
            <Calendar className="h-12 w-12 text-gray-500 mx-auto mb-3" />
            <p className="text-gray-400 mb-4">No events found matching your filters</p>
            <Button 
              variant="outline" 
              onClick={() => setFilters({
                search: '',
                courseId: 'all',
                batchId: 'all',
                status: 'all',
                type: 'all',
                dateRange: 'all'
              })}
              className="text-cyan-400 border-cyan-400/30 hover:bg-cyan-400/10"
            >
              Clear Filters
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredEvents.map((event) => (
              <EventListItem key={event.id} event={event} onClick={onEventClick} />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}