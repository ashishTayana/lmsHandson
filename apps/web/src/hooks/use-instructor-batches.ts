'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '@/contexts/msal-auth-provider';
import { apiClient } from '@/lib/api-client';

interface InstructorBatch {
  id: string;
  name: string;
  courseId: string;
  courseName: string;
  status: 'upcoming' | 'active' | 'completed' | 'cancelled';
  startDate: Date;
  endDate: Date;
  maxEnrollments: number;
  currentEnrollments: number;
  activeEnrollments: number;
  completedEnrollments: number;
  instructorRole: 'primary' | 'secondary' | 'guest';
  schedule?: {
    pattern: string;
    startTime: string;
    endTime: string;
    daysOfWeek: number[];
  };
  location?: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

interface UseInstructorBatchesReturn {
  batches: InstructorBatch[];
  filteredBatches: InstructorBatch[];
  isLoading: boolean;
  error: string | null;
  lastRefresh: Date | null;
  filters: {
    courseId?: string;
    status?: string;
    dateRange?: { from: Date; to: Date } | null;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  };
  setFilters: (filters: any) => void;
  refreshBatches: () => Promise<void>;
  getBatchesByCourse: (courseId: string) => InstructorBatch[];
  upcomingBatches: InstructorBatch[];
  activeBatches: InstructorBatch[];
  totalBatches: number;
}

/**
 * Hook for managing instructor's assigned batches with filtering and course association
 */
export function useInstructorBatches(refreshInterval: number = 5 * 60 * 1000): UseInstructorBatchesReturn {
  const [batches, setBatches] = useState<InstructorBatch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [filters, setFilters] = useState<{
    courseId?: string;
    status?: string;
    dateRange?: { from: Date; to: Date } | null;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }>({
    courseId: undefined,
    status: undefined,
    dateRange: null,
    search: '',
    sortBy: 'startDate',
    sortOrder: 'asc'
  });

  const { user } = useAuth();

  // Check if user has instructor permissions
  const canAccessBatches = useMemo(() => {
    if (!user) return false;
    // Use string comparison since user.role is typed as string from auth context
    return user.role === 'instructor' || user.role === 'assessor';
  }, [user?.role]);

  /**
   * Transform API response to InstructorBatch objects
   */
  const transformToBatches = useCallback((apiBatches: any[]): InstructorBatch[] => {
    return apiBatches.map(batch => {
      const now = new Date();
      const startDate = new Date(batch.startDate);
      const endDate = new Date(batch.endDate);
      
      // Determine status based on dates
      let status: InstructorBatch['status'] = 'upcoming';
      if (batch.status === 'cancelled') {
        status = 'cancelled';
      } else if (endDate < now) {
        status = 'completed';
      } else if (startDate <= now && endDate >= now) {
        status = 'active';
      }

      return {
        id: batch.id,
        name: batch.name,
        courseId: batch.courseId,
        courseName: batch.course?.title || 'Unknown Course',
        status,
        startDate,
        endDate,
        maxEnrollments: batch.maxEnrollments || 0,
        currentEnrollments: batch.currentEnrollments || 0,
        activeEnrollments: batch.activeEnrollments || 0,
        completedEnrollments: batch.completedEnrollments || 0,
        instructorRole: batch.instructorRole || 'primary',
        schedule: batch.schedule ? {
          pattern: batch.schedule.pattern,
          startTime: batch.schedule.startTime,
          endTime: batch.schedule.endTime,
          daysOfWeek: batch.schedule.daysOfWeek || []
        } : undefined,
        location: batch.location,
        description: batch.description,
        createdAt: new Date(batch.createdAt),
        updatedAt: new Date(batch.updatedAt)
      };
    });
  }, []);

  /**
   * Fetch instructor's batches across all courses
   */
  const fetchBatches = useCallback(async (): Promise<InstructorBatch[]> => {
    if (!user || !canAccessBatches) {
      throw new Error('User not authorized to access batches');
    }

    try {
      // First, get instructor's courses
      const coursesResponse = await apiClient.getOwnedCourses();
      const courses = coursesResponse.courses || [];

      if (courses.length === 0) {
        return [];
      }

      // Then get batches for each course
      const batchPromises = courses.map(async (course: any) => {
        try {
          const batchesResponse = await apiClient.getBatchesByCourse(course.id);
          // Handle both array response and paginated response structure
          const batchesArray = Array.isArray(batchesResponse) ? batchesResponse : (batchesResponse?.data || []);
          return batchesArray.map((batch: any) => ({
            ...batch,
            courseId: course.id,
            course: { title: course.title }
          }));
        } catch (err) {
          console.warn(`Failed to fetch batches for course ${course.id}:`, err);
          return [];
        }
      });

      const batchResults = await Promise.all(batchPromises);
      const allBatches = batchResults.flat();

      return transformToBatches(allBatches);
    } catch (err) {
      console.error('[useInstructorBatches] Error fetching batches:', err);
      throw err;
    }
  }, [user, canAccessBatches, transformToBatches]);

  /**
   * Refresh batches data
   */
  const refreshBatches = useCallback(async () => {
    if (!canAccessBatches) {
      setError('Not authorized to access batches');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const batchesData = await fetchBatches();
      setBatches(batchesData);
      setLastRefresh(new Date());
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch batches';
      setError(errorMessage);
      console.error('[useInstructorBatches] Refresh failed:', err);
    } finally {
      setIsLoading(false);
    }
  }, [canAccessBatches, fetchBatches]);

  /**
   * Get batches for a specific course
   */
  const getBatchesByCourse = useCallback((courseId: string): InstructorBatch[] => {
    return batches.filter(batch => batch.courseId === courseId);
  }, [batches]);

  // Filter and sort batches
  const filteredBatches = useMemo(() => {
    let filtered = [...batches];

    // Course filter
    if (filters.courseId) {
      filtered = filtered.filter(batch => batch.courseId === filters.courseId);
    }

    // Status filter
    if (filters.status && filters.status !== 'all') {
      filtered = filtered.filter(batch => batch.status === filters.status);
    }

    // Date range filter
    if (filters.dateRange && filters.dateRange.from && filters.dateRange.to) {
      filtered = filtered.filter(batch => 
        batch.startDate >= filters.dateRange!.from && 
        batch.startDate <= filters.dateRange!.to
      );
    }

    // Search filter
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      filtered = filtered.filter(batch => 
        batch.name.toLowerCase().includes(searchLower) ||
        batch.courseName.toLowerCase().includes(searchLower) ||
        (batch.description && batch.description.toLowerCase().includes(searchLower))
      );
    }

    // Sort
    if (filters.sortBy) {
      filtered.sort((a, b) => {
        const aValue = (a as any)[filters.sortBy!];
        const bValue = (b as any)[filters.sortBy!];
        
        if (aValue < bValue) return filters.sortOrder === 'desc' ? 1 : -1;
        if (aValue > bValue) return filters.sortOrder === 'desc' ? -1 : 1;
        return 0;
      });
    }

    return filtered;
  }, [batches, filters]);

  // Computed values
  const upcomingBatches = useMemo(() => 
    batches.filter(batch => batch.status === 'upcoming')
  , [batches]);

  const activeBatches = useMemo(() => 
    batches.filter(batch => batch.status === 'active')
  , [batches]);

  const totalBatches = batches.length;

  // Initial load
  useEffect(() => {
    if (canAccessBatches) {
      refreshBatches();
    } else {
      setIsLoading(false);
      setError('Not authorized to access batches');
    }
  }, [canAccessBatches, refreshBatches]);

  // Set up refresh interval
  useEffect(() => {
    if (!canAccessBatches || refreshInterval <= 0) return;

    const interval = setInterval(() => {
      refreshBatches();
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [canAccessBatches, refreshInterval, refreshBatches]);

  return {
    batches,
    filteredBatches,
    isLoading,
    error,
    lastRefresh,
    filters,
    setFilters,
    refreshBatches,
    getBatchesByCourse,
    upcomingBatches,
    activeBatches,
    totalBatches
  };
}