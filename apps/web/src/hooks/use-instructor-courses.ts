'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '@/contexts/msal-auth-provider';
import { apiClient } from '@/lib/api-client';

interface Course {
  id: string;
  title: string;
  description?: string;
  status: 'draft' | 'published' | 'archived';
  totalLessons: number;
  totalEnrollments: number;
  activeEnrollments: number;
  createdAt: Date;
  updatedAt: Date;
  thumbnail?: string;
  isOwner: boolean;
  instructorRole: 'primary' | 'secondary' | 'guest';
}

interface UseInstructorCoursesReturn {
  courses: Course[];
  filteredCourses: Course[];
  isLoading: boolean;
  error: string | null;
  lastRefresh: Date | null;
  filters: {
    status?: string;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  };
  setFilters: (filters: any) => void;
  refreshCourses: () => Promise<void>;
  totalCourses: number;
  activeCourses: number;
  draftCourses: number;
}

/**
 * Hook for managing instructor's owned courses with filtering and sorting
 */
export function useInstructorCourses(refreshInterval: number = 10 * 60 * 1000): UseInstructorCoursesReturn {
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [filters, setFilters] = useState({
    status: undefined,
    search: '',
    sortBy: 'updatedAt',
    sortOrder: 'desc' as const
  });

  const { user } = useAuth();

  // Check if user has instructor permissions
  const canAccessCourses = useMemo(() => {
    if (!user) return false;
    // Use string comparison since user.role is typed as string from auth context
    return user.role === 'instructor' || user.role === 'assessor';
  }, [user?.role]);

  /**
   * Transform API response to Course objects
   */
  const transformToCourses = useCallback((apiCourses: any[]): Course[] => {
    return apiCourses.map(course => ({
      id: course.id,
      title: course.title,
      description: course.description,
      status: course.status,
      totalLessons: course.totalLessons || 0,
      totalEnrollments: course.totalEnrollments || 0,
      activeEnrollments: course.activeEnrollments || 0,
      createdAt: new Date(course.createdAt),
      updatedAt: new Date(course.updatedAt),
      thumbnail: course.thumbnail,
      isOwner: course.isOwner !== false,
      instructorRole: course.instructorRole || 'primary'
    }));
  }, []);

  /**
   * Fetch instructor's courses
   */
  const fetchCourses = useCallback(async (): Promise<Course[]> => {
    if (!user || !canAccessCourses) {
      throw new Error('User not authorized to access courses');
    }

    try {
      const response = await apiClient.getOwnedCourses();
      const transformedCourses = transformToCourses(response.courses || []);
      return transformedCourses;
    } catch (err) {
      console.error('[useInstructorCourses] Error fetching courses:', err);
      throw err;
    }
  }, [user, canAccessCourses, transformToCourses]);

  /**
   * Refresh courses data
   */
  const refreshCourses = useCallback(async () => {
    if (!canAccessCourses) {
      setError('Not authorized to access courses');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const coursesData = await fetchCourses();
      setCourses(coursesData);
      setLastRefresh(new Date());
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch courses';
      setError(errorMessage);
      console.error('[useInstructorCourses] Refresh failed:', err);
    } finally {
      setIsLoading(false);
    }
  }, [canAccessCourses, fetchCourses]);

  // Filter and sort courses
  const filteredCourses = useMemo(() => {
    let filtered = [...courses];

    // Status filter
    if (filters.status && filters.status !== 'all') {
      filtered = filtered.filter(course => course.status === filters.status);
    }

    // Search filter
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      filtered = filtered.filter(course => 
        course.title.toLowerCase().includes(searchLower) ||
        (course.description && course.description.toLowerCase().includes(searchLower))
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
  }, [courses, filters]);

  // Statistics
  const totalCourses = courses.length;
  const activeCourses = courses.filter(c => c.status === 'published').length;
  const draftCourses = courses.filter(c => c.status === 'draft').length;

  // Initial load
  useEffect(() => {
    if (canAccessCourses) {
      refreshCourses();
    } else {
      setIsLoading(false);
      setError('Not authorized to access courses');
    }
  }, [canAccessCourses, refreshCourses]);

  // Set up refresh interval
  useEffect(() => {
    if (!canAccessCourses || refreshInterval <= 0) return;

    const interval = setInterval(() => {
      refreshCourses();
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [canAccessCourses, refreshInterval, refreshCourses]);

  return {
    courses,
    filteredCourses,
    isLoading,
    error,
    lastRefresh,
    filters,
    setFilters,
    refreshCourses,
    totalCourses,
    activeCourses,
    draftCourses
  };
}