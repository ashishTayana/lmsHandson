'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '@/contexts/msal-auth-provider';
import { apiClient } from '@/lib/api-client';
// Local type definitions to avoid backend DTO import issues
const TeachingEventType = {
  LESSON: 'lesson',
  ASSESSMENT: 'assessment', 
  LAB: 'lab',
  WORKSHOP: 'workshop',
  PROJECT: 'project',
  MEETING: 'meeting'
} as const;

const TeachingEventStatus = {
  UPCOMING: 'upcoming',
  ACTIVE: 'active', 
  COMPLETED: 'completed',
  CANCELLED: 'cancelled'
} as const;

type TeachingEventType = typeof TeachingEventType[keyof typeof TeachingEventType];
type TeachingEventStatus = typeof TeachingEventStatus[keyof typeof TeachingEventStatus];

interface TeachingCourse {
  id: string;
  title: string;
}

interface TeachingBatch {
  id: string;
  courseId: string;
  name: string;
  startDate: string;
  endDate: string;
  location?: string | null;
  modality?: string | null;
}

interface TeachingEvent {
  id: string;
  title: string;
  description?: string;
  type: TeachingEventType;
  status: TeachingEventStatus;
  startDate: Date;
  endDate: Date;
  startTime?: string;
  endTime?: string;
  duration: number; // in minutes
  courseId: string;
  courseName: string;
  batchId: string;
  batchName: string;
  lessonId?: string;
  sectionId?: string;
  materialId?: string;
  location?: string;
  isOnline: boolean;
  isLive?: boolean;
  hasDeadline?: boolean;
  maxAttendees?: number;
  currentAttendees: number;
  totalStudents?: number;
  instructorId: string;
  instructorName: string;
  metadata?: {
    zoomLink?: string;
    materials?: string[];
    prerequisites?: string[];
    learningObjectives?: string[];
  };
}

interface TeachingCalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  courseId: string;
  batchId: string;
  type: TeachingEventType;
  status: TeachingEventStatus;
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
  courseColor?: string;
}

interface TodayScheduleItem {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  time?: string;
  courseName: string;
  batchName: string;
  type: TeachingEventType;
  status: TeachingEventStatus;
  location?: string;
  attendees: number;
  isNext?: boolean;
}

interface TeachingScheduleFilters {
  courseId?: string;
  batchId?: string;
  type?: TeachingEventType;
  status?: TeachingEventStatus;
  eventType?: TeachingEventType;
  dateRange?: {
    from: Date;
    to: Date;
  };
  dateFrom?: Date;
  dateTo?: Date;
  search?: string;
  isLive?: boolean;
  hasDeadline?: boolean;
}

interface UseTeachingScheduleReturn {
  events: TeachingEvent[];
  calendarEvents: TeachingCalendarEvent[];
  todaySchedule: TodayScheduleItem[];
  isLoading: boolean;
  error: string | null;
  lastRefresh: Date | null;
  refreshSchedule: () => Promise<void>;
  filteredEvents: TeachingEvent[];
  setFilters: (filters: TeachingScheduleFilters) => void;
  filters: TeachingScheduleFilters;
}

interface ScheduleData {
  events: TeachingEvent[];
  calendarEvents: TeachingCalendarEvent[];
  todaySchedule: TodayScheduleItem[];
}

/**
 * Custom hook for managing teaching schedule data
 * Builds events from curricula + batch dates for instructor's courses
 */
export function useTeachingSchedule(refreshInterval: number = 5 * 60 * 1000): UseTeachingScheduleReturn {
  const [data, setData] = useState<ScheduleData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [filters, setFilters] = useState<TeachingScheduleFilters>({});

  const { user } = useAuth();

  // Check if user has instructor permissions
  const canAccessSchedule = useMemo(() => {
    if (!user) return false;
    // Use string comparison since user.role is typed as string from auth context
    return user.role === 'instructor' || user.role === 'assessor';
  }, [user?.role]);

  /**
   * Transform curriculum and batch data into TeachingEvent objects
   */
  const transformToTeachingEvents = useCallback(
    (
      courses: TeachingCourse[],
      batches: TeachingBatch[],
      curricula: any[]
    ): ScheduleData => {
    const events: TeachingEvent[] = [];
    const calendarEvents: TeachingCalendarEvent[] = [];
    const todaySchedule: TodayScheduleItem[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Create a map of courses and batches for quick lookup
    const courseMap = new Map<string, TeachingCourse>(
      courses.map((course) => [course.id, course])
    );
    const batchesByCourse = new Map<string, TeachingBatch[]>();
    batches.forEach((batch) => {
      const existing = batchesByCourse.get(batch.courseId) ?? [];
      existing.push(batch);
      batchesByCourse.set(batch.courseId, existing);
    });

    // Process each curriculum
    curricula.forEach(curriculum => {
      const course = courseMap.get(curriculum.courseId);
      const courseBatches = batchesByCourse.get(curriculum.courseId) ?? [];

      if (!course) return;

      courseBatches.forEach(batch => {
        const batchStartDate = new Date(batch.startDate);
        const batchEndDate = new Date(batch.endDate);

        // Create batch start event
        const batchStartEvent: TeachingEvent = {
          id: `batch-start-${batch.id}`,
          type: TeachingEventType.LESSON, // Use existing enum value
          title: `${batch.name} - Course Start`,
          description: `Start of ${course.title} for ${batch.name}`,
          startDate: batchStartDate,
          endDate: new Date(batchStartDate.getTime() + 2 * 60 * 60 * 1000), // 2 hours
          startTime: batchStartDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          endTime: new Date(batchStartDate.getTime() + 2 * 60 * 60 * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          duration: 120,
          courseId: course.id,
          courseName: course.title,
          batchId: batch.id,
          batchName: batch.name,
          status: batchStartDate > today ? TeachingEventStatus.UPCOMING : 
                  batchStartDate <= today && batchEndDate >= today ? TeachingEventStatus.ACTIVE : 
                  TeachingEventStatus.COMPLETED,
          isOnline: true,
          currentAttendees: 0,
          instructorId: user?.id || '',
          instructorName: user?.name || ''
        };

        events.push(batchStartEvent);

        // Create batch end event
        const batchEndEvent: TeachingEvent = {
          id: `batch-end-${batch.id}`,
          type: TeachingEventType.LESSON, // Use existing enum value
          title: `${batch.name} - Course Completion`,
          description: `Completion of ${course.title} for ${batch.name}`,
          startDate: batchEndDate,
          endDate: new Date(batchEndDate.getTime() + 2 * 60 * 60 * 1000), // 2 hours
          startTime: batchEndDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          endTime: new Date(batchEndDate.getTime() + 2 * 60 * 60 * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          duration: 120,
          courseId: course.id,
          courseName: course.title,
          batchId: batch.id,
          batchName: batch.name,
          status: batchEndDate > today ? TeachingEventStatus.UPCOMING : TeachingEventStatus.COMPLETED,
          isOnline: true,
          currentAttendees: 0,
          instructorId: user?.id || '',
          instructorName: user?.name || ''
        };

        events.push(batchEndEvent);

        // Process curriculum sections and lessons
        curriculum.sections?.forEach((section: any, sectionIndex: number) => {
          section.lessons?.forEach((lesson: any, lessonIndex: number) => {
            // Calculate lesson schedule based on batch timeline
            const totalLessons = curriculum.sections.reduce((acc: number, s: any) => acc + (s.lessons?.length || 0), 0);
            const lessonPosition = curriculum.sections.slice(0, sectionIndex).reduce((acc: number, s: any) => acc + (s.lessons?.length || 0), 0) + lessonIndex;
            
            const batchDuration = batchEndDate.getTime() - batchStartDate.getTime();
            const lessonProgress = lessonPosition / Math.max(totalLessons - 1, 1);
            const lessonTime = new Date(batchStartDate.getTime() + (batchDuration * lessonProgress));
            
            // Create lesson deadline event
            const lessonEvent: TeachingEvent = {
              id: `lesson-${lesson.id}-${batch.id}`,
              type: TeachingEventType.LESSON,
              title: `${lesson.title}`,
              description: `Lesson from ${section.title} section`,
              startDate: lessonTime,
              endDate: new Date(lessonTime.getTime() + (lesson.durationMinutes || 60) * 60 * 1000),
              startTime: lessonTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              endTime: new Date(lessonTime.getTime() + (lesson.durationMinutes || 60) * 60 * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              duration: lesson.durationMinutes || 60,
              courseId: course.id,
              courseName: course.title,
              batchId: batch.id,
              batchName: batch.name,
              lessonId: lesson.id,
              status: lessonTime > today ? TeachingEventStatus.UPCOMING : 
                      lessonTime <= today ? TeachingEventStatus.ACTIVE : 
                      TeachingEventStatus.COMPLETED,
              isOnline: lesson.type === 'live_session',
              currentAttendees: 0,
              instructorId: user?.id || '',
              instructorName: user?.name || ''
            };

            events.push(lessonEvent);

            // Add to today's schedule if it's today
            if (lessonTime >= today && lessonTime < tomorrow) {
              const todayItem: TodayScheduleItem = {
                id: lessonEvent.id,
                title: lessonEvent.title,
                startTime: lessonEvent.startTime || '',
                endTime: lessonEvent.endTime || '',
                time: lessonTime.toLocaleTimeString('en-US', { 
                  hour: '2-digit', 
                  minute: '2-digit',
                  hour12: false 
                }),
                courseName: lessonEvent.courseName,
                batchName: lessonEvent.batchName,
                type: lessonEvent.type,
                status: lessonEvent.status,
                attendees: lessonEvent.currentAttendees
              };

              todaySchedule.push(todayItem);
            }

            // Create calendar event
            const calendarEvent: TeachingCalendarEvent = {
              id: lessonEvent.id,
              title: `${lesson.title} (${batch.name})`,
              start: lessonTime,
              end: new Date(lessonTime.getTime() + (lesson.durationMinutes || 60) * 60 * 1000),
              courseId: lessonEvent.courseId,
              batchId: lessonEvent.batchId,
              type: lessonEvent.type,
              status: lessonEvent.status
            };

            calendarEvents.push(calendarEvent);
          });
        });
      });
    });

    // Sort today's schedule by time and mark the next item
    todaySchedule.sort((a, b) => {
      const timeA = a.time || a.startTime || '';
      const timeB = b.time || b.startTime || '';
      return timeA.localeCompare(timeB);
    });
    const now = new Date();
    const nextIndex = todaySchedule.findIndex(item => {
      const timeValue = item.time || item.startTime;
      if (!timeValue) {
        return false;
      }

      const itemTime = new Date();
      const [hoursStr, minutesStr] = timeValue.split(':');
      const hours = Number(hoursStr);
      const minutes = Number(minutesStr);
      if (Number.isNaN(hours) || Number.isNaN(minutes)) {
        return false;
      }

      itemTime.setHours(hours, minutes, 0, 0);
      return itemTime > now;
    });
    
    if (nextIndex >= 0 && nextIndex < todaySchedule.length) {
      const nextItem = todaySchedule[nextIndex];
      if (nextItem) {
        nextItem.isNext = true;
      }
    }

    return {
      events: events.sort((a, b) => a.startDate.getTime() - b.startDate.getTime()),
      calendarEvents: calendarEvents.sort((a, b) => a.start.getTime() - b.start.getTime()),
      todaySchedule
    };
  }, []);

  /**
   * Fetch all schedule data
   */
  const fetchScheduleData = useCallback(async (): Promise<ScheduleData> => {
    if (!user || !canAccessSchedule) {
      throw new Error('User not authorized to access schedule');
    }

    try {
      // Fetch instructor's courses
      const coursesResponse = await apiClient.getOwnedCourses();
      const courses: TeachingCourse[] = (coursesResponse.courses || []).map(
        (course: any) => ({
          id: course.id,
          title: course.title || 'Untitled Course'
        })
      );
      
      if (courses.length === 0) {
        return { events: [], calendarEvents: [], todaySchedule: [] };
      }

      // Fetch batches for all courses
      const batchPromises = courses.map((course) =>
        apiClient.getBatchesByCourse(course.id).catch(() => [])
      );
      const batchResults = await Promise.all(batchPromises);
      const batches: TeachingBatch[] = batchResults
        .flat()
        .filter(Boolean)
        .map((batch: any) => ({
          id: batch.id,
          courseId: batch.courseId,
          name: batch.name || 'Unnamed Batch',
          startDate: batch.startDate,
          endDate: batch.endDate,
          location: batch.location ?? null,
          modality: batch.modality ?? null
        }));

      if (batches.length === 0) {
        return { events: [], calendarEvents: [], todaySchedule: [] };
      }

      // Fetch curricula for all courses
      const curriculaPromises = courses.map((course) =>
        apiClient.getCourseCurriculaForInstructor(course.id).catch(() => [])
      );
      const curriculaResults = await Promise.all(curriculaPromises);
      const curricula = curriculaResults.flat();

      // Transform data into schedule events
      return transformToTeachingEvents(courses, batches, curricula);

    } catch (error) {
      console.error('[useTeachingSchedule] Error fetching schedule data:', error);
      throw error;
    }
  }, [user, canAccessSchedule, transformToTeachingEvents]);

  /**
   * Refresh schedule data
   */
  const refreshSchedule = useCallback(async () => {
    if (!canAccessSchedule) {
      setError('Not authorized to access schedule');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const scheduleData = await fetchScheduleData();
      setData(scheduleData);
      setLastRefresh(new Date());
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch schedule data';
      setError(errorMessage);
      console.error('[useTeachingSchedule] Refresh failed:', err);
    } finally {
      setIsLoading(false);
    }
  }, [canAccessSchedule, fetchScheduleData]);

  // Filter events based on current filters
  const filteredEvents = useMemo(() => {
    if (!data?.events) return [];

    return data.events.filter(event => {
      // Course filter
      if (filters.courseId && event.courseId !== filters.courseId) {
        return false;
      }

      // Batch filter  
      if (filters.batchId && event.batchId !== filters.batchId) {
        return false;
      }

      // Event type filter
      if (filters.eventType && event.type !== filters.eventType) {
        return false;
      }

      // Status filter
      if (filters.status && event.status !== filters.status) {
        return false;
      }

      // Date range filter
      if (filters.dateFrom && event.startDate < filters.dateFrom) {
        return false;
      }
      if (filters.dateTo && event.startDate > filters.dateTo) {
        return false;
      }

      // Live filter
      if (filters.isLive !== undefined && event.isLive !== filters.isLive) {
        return false;
      }

      // Deadline filter
      if (filters.hasDeadline !== undefined && event.hasDeadline !== filters.hasDeadline) {
        return false;
      }

      return true;
    });
  }, [data?.events, filters]);

  // Initial load
  useEffect(() => {
    if (canAccessSchedule) {
      refreshSchedule();
    } else {
      setIsLoading(false);
      setError('Not authorized to access schedule');
    }
  }, [canAccessSchedule, refreshSchedule]);

  // Set up refresh interval
  useEffect(() => {
    if (!canAccessSchedule || refreshInterval <= 0) return;

    const interval = setInterval(() => {
      refreshSchedule();
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [canAccessSchedule, refreshInterval, refreshSchedule]);

  return {
    events: data?.events || [],
    calendarEvents: data?.calendarEvents || [],
    todaySchedule: data?.todaySchedule || [],
    isLoading,
    error,
    lastRefresh,
    refreshSchedule,
    filteredEvents,
    setFilters,
    filters
  };
}
