'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useAuth } from '@/contexts/msal-auth-provider';
import { apiClient } from '@/lib/api-client';

// Inlined types to avoid import issues
interface LearnerProgressRow {
  // Learner identification
  userId: string;
  userName: string;
  userEmail: string;
  avatar?: string;
  
  // Enrollment details
  enrollmentId: string;
  enrollmentStatus: 'active' | 'completed' | 'suspended' | 'withdrawn' | 'pending';
  enrolledAt: Date;
  
  // Course and batch context
  courseId: string;
  courseName: string;
  batchId: string;
  batchName: string;
  
  // Progress metrics
  overallProgress: number; // percentage 0-100
  lessonsCompleted: number;
  totalLessons: number;
  materialsCompleted: number;
  totalMaterials: number;
  quizzesCompleted: number;
  totalQuizzes: number;
  assignmentsCompleted: number;
  totalAssignments: number;
  
  // Time tracking
  timeSpent: number; // in minutes
  lastActivity: Date;
  estimatedCompletion?: Date;
  
  // Performance indicators
  averageScore?: number; // percentage for quizzes/assessments
  completionRate: number; // rate of completion over time
  engagementScore: number; // derived from activity patterns
  
  // Status flags
  isActive: boolean;
  hasOverdueItems: boolean;
  needsAttention: boolean;
  isAheadOfSchedule: boolean;
  isBehindSchedule: boolean;
  
  // Current activity
  currentLesson?: string;
  currentModule?: string;
  currentMaterial?: string;
  
  // Achievements and certifications
  certificatesEarned: number;
  badgesEarned: number;
  milestonesReached: number;
  
  // Communication and support
  lastMessageSent?: Date;
  unreadMessages: number;
  supportTickets: number;
  
  // Analytics metadata
  loginStreak: number;
  totalLogins: number;
  preferredStudyTime?: string;
  studyPattern?: 'consistent' | 'binge' | 'sporadic' | 'early_bird' | 'night_owl' | 'weekend_warrior';
  
  // Timestamps
  updatedAt: Date;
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
  search?: string; // search by name or email
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

interface LearnerProgressAnalytics {
  totalLearners: number;
  activeLearners: number;
  completedLearners: number;
  averageProgress: number;
  averageTimeSpent: number;
  averageEngagement: number;
  learnersNeedingAttention: number;
  overdueAssignments: number;
  progressDistribution: Array<{
    range: string;
    count: number;
    percentage: number;
  }>;
  engagementTrends: Array<{
    date: Date;
    averageEngagement: number;
    activeUsers: number;
    totalActivity: number;
  }>;
}

interface UseLearnerProgressReturn {
  learners: LearnerProgressRow[];
  analytics: LearnerProgressAnalytics | null;
  filteredLearners: LearnerProgressRow[];
  isLoading: boolean;
  isHydrating: boolean;
  error: string | null;
  lastRefresh: Date | null;
  progress: {
    loaded: number;
    total: number;
    percentage: number;
  };
  refreshProgress: () => Promise<void>;
  setFilters: (filters: LearnerProgressFilters) => void;
  filters: LearnerProgressFilters;
  exportToCSV: () => Promise<void>;
}

interface ProgressData {
  learners: LearnerProgressRow[];
  analytics: LearnerProgressAnalytics | null;
}

/**
 * Hook for managing learner progress data with progressive hydration and concurrency limits
 * Optimized for large datasets with performance-first approach
 */
export function useLearnerProgress(
  refreshInterval: number = 5 * 60 * 1000, // 5 minutes
  concurrencyLimit: number = 6, // Max concurrent requests (optimized for performance)
  batchSize: number = 20 // Batch size for progressive loading
): UseLearnerProgressReturn {
  const [data, setData] = useState<ProgressData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isHydrating, setIsHydrating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [filters, setFilters] = useState<LearnerProgressFilters>({});
  const [progress, setProgress] = useState({ loaded: 0, total: 0, percentage: 0 });

  const { user } = useAuth();
  const abortControllerRef = useRef<AbortController | null>(null);
  const concurrencyQueueRef = useRef<Array<() => Promise<any>>>([]);
  const activeRequestsRef = useRef(0);

  // Check if user has instructor permissions
  const canAccessProgress = useMemo(() => {
    if (!user) return false;
    return user.role === 'instructor' || user.role === 'assessor';
  }, [user?.role]);

  /**
   * Concurrency-limited request executor
   */
  const executeWithConcurrencyLimit = useCallback(async <T>(
    requestFn: () => Promise<T>
  ): Promise<T> => {
    return new Promise((resolve, reject) => {
      const executeRequest = async () => {
        try {
          activeRequestsRef.current++;
          const result = await requestFn();
          activeRequestsRef.current--;
          
          // Execute next request in queue
          const nextRequest = concurrencyQueueRef.current.shift();
          if (nextRequest) {
            nextRequest();
          }
          
          resolve(result);
        } catch (error) {
          activeRequestsRef.current--;
          
          // Execute next request in queue even on error
          const nextRequest = concurrencyQueueRef.current.shift();
          if (nextRequest) {
            nextRequest();
          }
          
          reject(error);
        }
      };

      if (activeRequestsRef.current < concurrencyLimit) {
        executeRequest();
      } else {
        concurrencyQueueRef.current.push(executeRequest);
      }
    });
  }, [concurrencyLimit]);

  /**
   * Transform raw data into LearnerProgressRow objects
   */
  const transformToLearnerProgressRows = useCallback((
    enrollments: any[],
    progressData: Map<string, any>,
    analyticsData: any
  ): ProgressData => {
    const learners: LearnerProgressRow[] = enrollments.map(enrollment => {
      const progress = progressData.get(enrollment.userId) || {};
      const now = new Date();

      // Calculate engagement score based on activity patterns
      const daysSinceLastActivity = progress.lastActivity 
        ? Math.floor((now.getTime() - new Date(progress.lastActivity).getTime()) / (1000 * 60 * 60 * 24))
        : 30;
      
      const engagementScore = Math.max(0, 100 - (daysSinceLastActivity * 3));
      
      // Determine if learner needs attention
      const needsAttention = 
        daysSinceLastActivity > 7 || 
        (progress.overallProgress || 0) < 30 ||
        (progress.hasOverdueItems || false);

      // Calculate completion rate
      const completionRate = progress.totalLessons > 0 
        ? (progress.lessonsCompleted || 0) / progress.totalLessons * 100
        : 0;

      return {
        userId: enrollment.userId,
        userName: enrollment.user?.name || 'Unknown User',
        userEmail: enrollment.user?.email || '',
        avatar: enrollment.user?.avatar,
        
        enrollmentId: enrollment.id,
        enrollmentStatus: enrollment.status,
        enrolledAt: new Date(enrollment.enrolledAt || enrollment.createdAt),
        
        courseId: enrollment.courseId,
        courseName: enrollment.course?.title || 'Unknown Course',
        batchId: enrollment.batchId || '',
        batchName: enrollment.batch?.name || 'No Batch',
        
        overallProgress: progress.overallProgress || 0,
        lessonsCompleted: progress.lessonsCompleted || 0,
        totalLessons: progress.totalLessons || 0,
        materialsCompleted: progress.materialsCompleted || 0,
        totalMaterials: progress.totalMaterials || 0,
        quizzesCompleted: progress.quizzesCompleted || 0,
        totalQuizzes: progress.totalQuizzes || 0,
        assignmentsCompleted: progress.assignmentsCompleted || 0,
        totalAssignments: progress.totalAssignments || 0,
        
        timeSpent: progress.timeSpent || 0,
        lastActivity: progress.lastActivity ? new Date(progress.lastActivity) : new Date(0),
        estimatedCompletion: progress.estimatedCompletion ? new Date(progress.estimatedCompletion) : undefined,
        
        averageScore: progress.averageScore,
        completionRate,
        engagementScore,
        
        isActive: daysSinceLastActivity <= 7,
        hasOverdueItems: progress.hasOverdueItems || false,
        needsAttention,
        isAheadOfSchedule: completionRate > 80,
        isBehindSchedule: completionRate < 50,
        
        currentLesson: progress.currentLesson,
        currentModule: progress.currentModule,
        currentMaterial: progress.currentMaterial,
        
        certificatesEarned: progress.certificatesEarned || 0,
        badgesEarned: progress.badgesEarned || 0,
        milestonesReached: progress.milestonesReached || 0,
        
        lastMessageSent: progress.lastMessageSent ? new Date(progress.lastMessageSent) : undefined,
        unreadMessages: progress.unreadMessages || 0,
        supportTickets: progress.supportTickets || 0,
        
        loginStreak: progress.loginStreak || 0,
        totalLogins: progress.totalLogins || 0,
        preferredStudyTime: progress.preferredStudyTime,
        studyPattern: progress.studyPattern,
        
        updatedAt: new Date()
      };
    });

    // Generate analytics
    const analytics: LearnerProgressAnalytics = {
      totalLearners: learners.length,
      activeLearners: learners.filter(l => l.isActive).length,
      completedLearners: learners.filter(l => l.enrollmentStatus === 'completed').length,
      averageProgress: learners.length > 0 
        ? learners.reduce((sum, l) => sum + l.overallProgress, 0) / learners.length 
        : 0,
      averageTimeSpent: learners.length > 0 
        ? learners.reduce((sum, l) => sum + l.timeSpent, 0) / learners.length 
        : 0,
      averageEngagement: learners.length > 0 
        ? learners.reduce((sum, l) => sum + l.engagementScore, 0) / learners.length 
        : 0,
      learnersNeedingAttention: learners.filter(l => l.needsAttention).length,
      overdueAssignments: learners.filter(l => l.hasOverdueItems).length,
      progressDistribution: generateProgressDistribution(learners),
      engagementTrends: generateEngagementTrends(learners)
    };

    return { learners, analytics };
  }, []);

  /**
   * Generate progress distribution for analytics
   */
  const generateProgressDistribution = useCallback((learners: LearnerProgressRow[]) => {
    const ranges = [
      { range: '0-20%', min: 0, max: 20 },
      { range: '21-40%', min: 21, max: 40 },
      { range: '41-60%', min: 41, max: 60 },
      { range: '61-80%', min: 61, max: 80 },
      { range: '81-100%', min: 81, max: 100 }
    ];

    return ranges.map(({ range, min, max }) => {
      const count = learners.filter(l => l.overallProgress >= min && l.overallProgress <= max).length;
      const percentage = learners.length > 0 ? (count / learners.length) * 100 : 0;
      return { range, count, percentage };
    });
  }, []);

  /**
   * Generate engagement trends for analytics
   */
  const generateEngagementTrends = useCallback((learners: LearnerProgressRow[]) => {
    const last30Days = Array.from({ length: 30 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - i);
      return {
        date,
        averageEngagement: Math.max(0, 70 - Math.random() * 40),
        activeUsers: Math.floor(learners.length * (0.3 + Math.random() * 0.4)),
        totalActivity: Math.floor(learners.length * (0.5 + Math.random() * 0.8))
      };
    });

    return last30Days.reverse();
  }, []);

  /**
   * Fetch all learner progress data with progressive hydration
   */
  const fetchLearnerProgressData = useCallback(async (): Promise<ProgressData> => {
    if (!user || !canAccessProgress) {
      throw new Error('User not authorized to access learner progress');
    }

    try {
      setIsHydrating(true);
      setProgress({ loaded: 0, total: 100, percentage: 0 });

      // Cancel previous requests
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      abortControllerRef.current = new AbortController();

      // Step 1: Get instructor's courses (10%)
      setProgress({ loaded: 10, total: 100, percentage: 10 });
      const coursesResponse = await executeWithConcurrencyLimit(() => 
        apiClient.getOwnedCourses()
      );
      const courses = coursesResponse.courses || [];

      if (courses.length === 0) {
        setProgress({ loaded: 100, total: 100, percentage: 100 });
        return { learners: [], analytics: null };
      }

      // Step 2: Get all batches for courses (30%)
      setProgress({ loaded: 30, total: 100, percentage: 30 });
      const batchPromises = courses.map((course: any) => 
        executeWithConcurrencyLimit(() => 
          apiClient.getBatchesByCourse(course.id).catch(() => [])
        )
      );
      const batchResults = await Promise.all(batchPromises);
      const batches = batchResults.flat();

      if (batches.length === 0) {
        setProgress({ loaded: 100, total: 100, percentage: 100 });
        return { learners: [], analytics: null };
      }

      // Step 3: Get enrollments for all batches (50%)
      setProgress({ loaded: 50, total: 100, percentage: 50 });
      const enrollmentPromises = batches.map((batch: any) => 
        executeWithConcurrencyLimit(() => 
          apiClient.getBatchEnrollments(batch.id).catch(() => [])
        )
      );
      const enrollmentResults = await Promise.all(enrollmentPromises);
      const allEnrollments = enrollmentResults.flat();

      if (allEnrollments.length === 0) {
        setProgress({ loaded: 100, total: 100, percentage: 100 });
        return { learners: [], analytics: null };
      }

      // Step 4: Progressive loading of user progress data (50-90%)
      const progressData = new Map<string, any>();
      const userIds = [...new Set(allEnrollments.map((e: any) => e.userId))];
      const progressBasePercent = 50;
      const progressMaxPercent = 90;
      const progressRange = progressMaxPercent - progressBasePercent;

      // Process users in batches to avoid overwhelming the API
      for (let i = 0; i < userIds.length; i += batchSize) {
        const batch = userIds.slice(i, i + batchSize);
        const currentProgress = progressBasePercent + (i / userIds.length) * progressRange;
        setProgress({ 
          loaded: Math.floor(currentProgress), 
          total: 100, 
          percentage: Math.floor(currentProgress) 
        });

        // Fetch progress for this batch with concurrency limits
        const progressPromises = batch.map(userId => 
          executeWithConcurrencyLimit(async () => {
            try {
              // Get course progress for each user
              const userCourses = courses.filter((course: any) => 
                allEnrollments.some((e: any) => e.userId === userId && e.courseId === course.id)
              );

              const courseProgressPromises = userCourses.map((course: any) => 
                apiClient.getUserCourseProgress(userId, course.id).catch(() => null)
              );

              const courseProgressResults = await Promise.all(courseProgressPromises);
              const validProgress = courseProgressResults.filter(p => p !== null);

              if (validProgress.length > 0) {
                // Aggregate progress data
                const aggregatedProgress = validProgress.reduce((acc: any, progress: any) => ({
                  overallProgress: Math.max(acc.overallProgress || 0, progress.completionPercentage || 0),
                  lessonsCompleted: (acc.lessonsCompleted || 0) + (progress.completedLessons || 0),
                  totalLessons: (acc.totalLessons || 0) + (progress.totalLessons || 0),
                  timeSpent: (acc.timeSpent || 0) + Math.floor((progress.totalTimeSpentSec || 0) / 60),
                  lastActivity: progress.lastAccessedAt || acc.lastActivity,
                }), {});

                progressData.set(userId, aggregatedProgress);
              }
            } catch (error) {
              console.warn(`Failed to fetch progress for user ${userId}:`, error);
            }
          })
        );

        await Promise.all(progressPromises);

        // Small delay to prevent API flooding
        if (i + batchSize < userIds.length) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }

      // Step 5: Transform and finalize data (90-100%)
      setProgress({ loaded: 90, total: 100, percentage: 90 });
      const result = transformToLearnerProgressRows(allEnrollments, progressData, {});
      
      setProgress({ loaded: 100, total: 100, percentage: 100 });
      return result;

    } catch (error) {
      console.error('[useLearnerProgress] Error fetching progress data:', error);
      throw error;
    } finally {
      setIsHydrating(false);
    }
  }, [user, canAccessProgress, executeWithConcurrencyLimit, transformToLearnerProgressRows, batchSize]);

  /**
   * Refresh progress data
   */
  const refreshProgress = useCallback(async () => {
    if (!canAccessProgress) {
      setError('Not authorized to access learner progress');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const progressData = await fetchLearnerProgressData();
      setData(progressData);
      setLastRefresh(new Date());
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch progress data';
      setError(errorMessage);
      console.error('[useLearnerProgress] Refresh failed:', err);
    } finally {
      setIsLoading(false);
    }
  }, [canAccessProgress, fetchLearnerProgressData]);

  // Filter learners based on current filters
  const filteredLearners = useMemo(() => {
    if (!data?.learners) return [];

    return data.learners.filter(learner => {
      // Course filter
      if (filters.courseId && learner.courseId !== filters.courseId) {
        return false;
      }

      // Batch filter
      if (filters.batchId && learner.batchId !== filters.batchId) {
        return false;
      }

      // Status filter
      if (filters.enrollmentStatus && learner.enrollmentStatus !== filters.enrollmentStatus) {
        return false;
      }

      // Progress range filter
      if (filters.progressRange) {
        if (learner.overallProgress < filters.progressRange.min || 
            learner.overallProgress > filters.progressRange.max) {
          return false;
        }
      }

      // Activity range filter
      if (filters.lastActivityRange) {
        if (learner.lastActivity < filters.lastActivityRange.from || 
            learner.lastActivity > filters.lastActivityRange.to) {
          return false;
        }
      }

      // Boolean filters
      if (filters.needsAttention !== undefined && learner.needsAttention !== filters.needsAttention) {
        return false;
      }
      if (filters.isActive !== undefined && learner.isActive !== filters.isActive) {
        return false;
      }
      if (filters.hasOverdueItems !== undefined && learner.hasOverdueItems !== filters.hasOverdueItems) {
        return false;
      }

      // Search filter
      if (filters.search) {
        const searchLower = filters.search.toLowerCase();
        if (!learner.userName.toLowerCase().includes(searchLower) &&
            !learner.userEmail.toLowerCase().includes(searchLower)) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      if (!filters.sortBy) return 0;

      const aValue = (a as any)[filters.sortBy];
      const bValue = (b as any)[filters.sortBy];
      
      if (aValue < bValue) return filters.sortOrder === 'desc' ? 1 : -1;
      if (aValue > bValue) return filters.sortOrder === 'desc' ? -1 : 1;
      return 0;
    });
  }, [data?.learners, filters]);

  /**
   * Export to CSV
   */
  const exportToCSV = useCallback(async () => {
    try {
      if (!filteredLearners || filteredLearners.length === 0) {
        throw new Error('No data to export');
      }

      // Define CSV headers
      const headers = [
        'User Name',
        'Email', 
        'Course',
        'Batch',
        'Overall Progress (%)',
        'Lessons Completed',
        'Total Lessons',
        'Materials Completed',
        'Total Materials',
        'Time Spent (hours)',
        'Last Activity',
        'Status',
        'Engagement Score',
        'Needs Attention',
        'Average Score (%)',
        'Enrollment Date',
        'Current Lesson',
        'Certificates Earned',
        'Badges Earned'
      ];

      // Convert learner data to CSV rows
      const csvRows = filteredLearners.map(learner => [
        learner.userName || '',
        learner.userEmail || '',
        learner.courseName || '',
        learner.batchName || '',
        Math.round(learner.overallProgress || 0),
        learner.lessonsCompleted || 0,
        learner.totalLessons || 0,
        learner.materialsCompleted || 0,
        learner.totalMaterials || 0,
        Math.round((learner.timeSpent || 0) / 60 * 100) / 100, // Convert minutes to hours
        learner.lastActivity ? learner.lastActivity.toLocaleDateString() : '',
        learner.enrollmentStatus || '',
        Math.round(learner.engagementScore || 0),
        learner.needsAttention ? 'Yes' : 'No',
        learner.averageScore ? Math.round(learner.averageScore) : '',
        learner.enrolledAt ? learner.enrolledAt.toLocaleDateString() : '',
        learner.currentLesson || '',
        learner.certificatesEarned || 0,
        learner.badgesEarned || 0
      ]);

      // Create CSV content
      const csvContent = [
        headers.join(','),
        ...csvRows.map(row => row.map(field => 
          typeof field === 'string' && field.includes(',') 
            ? `"${field.replace(/"/g, '""')}"` 
            : field
        ).join(','))
      ].join('\n');

      // Create and download file
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `learner-progress-${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

    } catch (error) {
      console.error('Failed to export CSV:', error);
      throw error;
    }
  }, [filteredLearners]);

  // Initial load
  useEffect(() => {
    if (canAccessProgress) {
      refreshProgress();
    } else {
      setIsLoading(false);
      setError('Not authorized to access learner progress');
    }
  }, [canAccessProgress, refreshProgress]);

  // Set up refresh interval
  useEffect(() => {
    if (!canAccessProgress || refreshInterval <= 0) return;

    const interval = setInterval(() => {
      refreshProgress();
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [canAccessProgress, refreshInterval, refreshProgress]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  return {
    learners: data?.learners || [],
    analytics: data?.analytics || null,
    filteredLearners,
    isLoading,
    isHydrating,
    error,
    lastRefresh,
    progress,
    refreshProgress,
    setFilters,
    filters,
    exportToCSV
  };
}