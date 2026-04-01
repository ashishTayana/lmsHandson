'use client';

import React, { useState, useMemo } from 'react';
import { CalendarDays, List, Filter, Calendar } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useTeachingSchedule } from '@/hooks/use-teaching-schedule';
import { useInstructorCourses } from '@/hooks/use-instructor-courses';
import { useInstructorBatches } from '@/hooks/use-instructor-batches';
import { ScheduleCalendar } from './schedule-calendar';
import { ScheduleList } from './schedule-list';
import { LessonDrawer } from './lesson-drawer';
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
  lessonId?: string;
  instructorName?: string;
  materials?: any[];
  learningObjectives?: string[];
  metadata?: {
    zoomLink?: string;
    recordingUrl?: string;
  };
}

export function TeachingSchedule() {
  const [view, setView] = useState<'calendar' | 'list'>('calendar');
  const [calendarView, setCalendarView] = useState<'week' | 'month'>('week');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedEvent, setSelectedEvent] = useState<ScheduleEvent | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const { 
    events, 
    isLoading: scheduleLoading, 
    error: scheduleError,
    refreshSchedule
  } = useTeachingSchedule();
  
  const { 
    courses, 
    isLoading: coursesLoading 
  } = useInstructorCourses();
  
  const { 
    batches, 
    isLoading: batchesLoading 
  } = useInstructorBatches();

  // Transform events to match component interface
  const scheduleEvents: ScheduleEvent[] = useMemo(() => {
    return events.map(event => ({
      id: event.id,
      title: event.title,
      start: event.startDate,
      end: event.endDate,
      type: event.type,
      status: event.status,
      courseId: event.courseId,
      batchId: event.batchId,
      courseName: event.courseName,
      batchName: event.batchName,
      location: event.location,
      attendees: event.currentAttendees,
      description: event.description,
      duration: event.duration,
      lessonId: event.lessonId,
      instructorName: event.instructorName,
      materials: [],
      learningObjectives: [],
      metadata: event.metadata
    }));
  }, [events]);

  const courseOptions = useMemo(() => {
    return courses.map(course => ({
      id: course.id,
      title: course.title
    }));
  }, [courses]);

  const batchOptions = useMemo(() => {
    return batches.map(batch => ({
      id: batch.id,
      name: batch.name,
      courseId: batch.courseId
    }));
  }, [batches]);

  const handleEventClick = (event: ScheduleEvent) => {
    setSelectedEvent(event);
    setIsDrawerOpen(true);
  };

  const handleCloseDrawer = () => {
    setIsDrawerOpen(false);
    setSelectedEvent(null);
  };

  const handleViewRoster = (batchId: string) => {
    // TODO: Navigate to learners tab with batch filter
    console.log('View roster for batch:', batchId);
  };

  const handlePreviewMaterial = (material: any) => {
    // TODO: Open material preview modal
    console.log('Preview material:', material);
  };

  const handleDownloadMaterial = (material: any) => {
    // TODO: Download material
    console.log('Download material:', material);
  };

  const isLoading = scheduleLoading || coursesLoading || batchesLoading;

  if (scheduleError) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Teaching Schedule</h1>
          <p className="text-gray-400">Manage your class schedule and lesson planning</p>
        </div>
        
        <Card className="bg-gradient-to-br from-gray-900/40 to-gray-800/40 backdrop-blur-sm border-gray-700/50">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Calendar className="h-12 w-12 text-red-400 mb-4" />
            <h3 className="text-lg font-semibold text-white mb-2">Failed to Load Schedule</h3>
            <p className="text-gray-400 text-center mb-4">
              We couldn't load your teaching schedule. Please try refreshing the page.
            </p>
            <Button onClick={refreshSchedule} className="bg-cyan-500 hover:bg-cyan-600">
              Try Again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Teaching Schedule</h1>
          <p className="text-gray-400">Manage your class schedule and lesson planning</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={view === 'calendar' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setView('calendar')}
            className={cn(
              view === 'calendar' 
                ? "bg-cyan-500 hover:bg-cyan-600 text-white"
                : "text-gray-300 border-gray-600 hover:bg-gray-700/50"
            )}
          >
            <CalendarDays className="h-4 w-4 mr-2" />
            Calendar
          </Button>
          <Button
            variant={view === 'list' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setView('list')}
            className={cn(
              view === 'list' 
                ? "bg-cyan-500 hover:bg-cyan-600 text-white"
                : "text-gray-300 border-gray-600 hover:bg-gray-700/50"
            )}
          >
            <List className="h-4 w-4 mr-2" />
            List
          </Button>
        </div>
      </div>

      {/* Content */}
      {view === 'calendar' ? (
        <ScheduleCalendar
          events={scheduleEvents}
          view={calendarView}
          onViewChange={setCalendarView}
          onEventClick={handleEventClick}
          onDateSelect={setSelectedDate}
          selectedDate={selectedDate}
          isLoading={isLoading}
        />
      ) : (
        <ScheduleList
          events={scheduleEvents}
          courses={courseOptions}
          batches={batchOptions}
          onEventClick={handleEventClick}
          isLoading={isLoading}
        />
      )}

      {/* Lesson Detail Drawer */}
      <LessonDrawer
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
        lesson={selectedEvent}
        onViewRoster={handleViewRoster}
        onPreviewMaterial={handlePreviewMaterial}
        onDownloadMaterial={handleDownloadMaterial}
      />
    </div>
  );
}