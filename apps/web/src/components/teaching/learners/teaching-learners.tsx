'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { Users, Download, RefreshCw, AlertCircle, TrendingUp, Clock, Trophy } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useLearnerProgress } from '@/hooks/use-learner-progress';
import { useInstructorCourses } from '@/hooks/use-instructor-courses';
import { useInstructorBatches } from '@/hooks/use-instructor-batches';
import { LearnerProgressTable } from './learner-progress-table';
import { ProgressFilters } from './progress-filters';
import { LearnerDetailDrawer } from './learner-detail-drawer';
import { cn } from '@/lib/utils';

// Type definitions to match the existing hook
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

interface StatsCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon: React.ReactNode;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  className?: string;
}

function StatsCard({ title, value, description, icon, trend, className }: StatsCardProps) {
  return (
    <Card className={cn("bg-gradient-to-br from-gray-800/60 to-gray-700/60 backdrop-blur-sm border-gray-600/30", className)}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-400">{title}</p>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl font-bold text-white">{value}</p>
              {trend && (
                <span className={cn(
                  "text-sm font-medium flex items-center gap-1",
                  trend.isPositive ? "text-green-400" : "text-red-400"
                )}>
                  <TrendingUp className={cn("h-3 w-3", !trend.isPositive && "rotate-180")} />
                  {Math.abs(trend.value)}%
                </span>
              )}
            </div>
            {description && (
              <p className="text-xs text-gray-500">{description}</p>
            )}
          </div>
          <div className="text-cyan-400">
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function TeachingLearners() {
  const [selectedLearner, setSelectedLearner] = useState<LearnerProgressData | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  // Hooks
  const { 
    learners, 
    analytics, 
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
  } = useLearnerProgress();

  const { courses, isLoading: coursesLoading } = useInstructorCourses();
  const { batches, isLoading: batchesLoading } = useInstructorBatches();

  // Transform data for components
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

  // Event handlers
  const handleLearnerClick = useCallback((learner: LearnerProgressData) => {
    setSelectedLearner(learner);
    setIsDrawerOpen(true);
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setIsDrawerOpen(false);
    setSelectedLearner(null);
  }, []);

  const handleFiltersChange = useCallback((newFilters: any) => {
    setFilters(newFilters);
  }, [setFilters]);

  const handleResetFilters = useCallback(() => {
    setFilters({});
  }, [setFilters]);

  const handleExport = useCallback(async () => {
    try {
      await exportToCSV();
    } catch (error) {
      console.error('Export failed:', error);
    }
  }, [exportToCSV]);

  const handleSendMessage = useCallback((learnerId: string) => {
    console.log('Send message to learner:', learnerId);
    // TODO: Implement messaging functionality
  }, []);

  const handleDownloadReport = useCallback((learnerId: string) => {
    console.log('Download report for learner:', learnerId);
    // TODO: Implement report download functionality
  }, []);

  // Stats calculations
  const stats = useMemo(() => {
    if (!analytics) {
      return {
        totalLearners: learners.length,
        activeLearners: learners.filter(l => l.isActive).length,
        needsAttention: learners.filter(l => l.needsAttention).length,
        averageProgress: learners.length > 0 
          ? Math.round(learners.reduce((sum, l) => sum + l.overallProgress, 0) / learners.length)
          : 0,
        averageEngagement: learners.length > 0
          ? Math.round(learners.reduce((sum, l) => sum + l.engagementScore, 0) / learners.length)
          : 0
      };
    }

    return {
      totalLearners: analytics.totalLearners,
      activeLearners: analytics.activeLearners,
      needsAttention: analytics.learnersNeedingAttention,
      averageProgress: Math.round(analytics.averageProgress),
      averageEngagement: Math.round(analytics.averageEngagement)
    };
  }, [analytics, learners]);

  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Learner Progress</h1>
          <p className="text-gray-400">Track and analyze learner progress and performance</p>
        </div>
        
        <Card className="bg-gradient-to-br from-gray-900/40 to-gray-800/40 backdrop-blur-sm border-gray-700/50">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <AlertCircle className="h-12 w-12 text-red-400 mb-4" />
            <h3 className="text-lg font-semibold text-white mb-2">Failed to Load Learner Data</h3>
            <p className="text-gray-400 text-center mb-4 max-w-md">
              {error}
            </p>
            <Button onClick={refreshProgress} className="bg-cyan-500 hover:bg-cyan-600">
              <RefreshCw className="h-4 w-4 mr-2" />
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
          <h1 className="text-2xl font-bold text-white">Learner Progress</h1>
          <p className="text-gray-400">Track and analyze learner progress and performance</p>
        </div>
        <div className="flex items-center gap-2">
          {lastRefresh && (
            <span className="text-xs text-gray-500">
              Last updated: {lastRefresh.toLocaleTimeString()}
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={refreshProgress}
            disabled={isLoading}
            className="text-gray-300 border-gray-600 hover:bg-gray-700/50"
          >
            <RefreshCw className={cn("h-4 w-4 mr-2", isLoading && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Loading Progress */}
      {(isLoading || isHydrating) && progress.total > 0 && (
        <Card className="bg-gradient-to-br from-gray-900/40 to-gray-800/40 backdrop-blur-sm border-gray-700/50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-300">
                {isHydrating ? 'Loading learner data...' : 'Refreshing...'}
              </span>
              <span className="text-sm text-gray-400">{progress.percentage}%</span>
            </div>
            <div className="w-full bg-gray-700 rounded-full h-2">
              <div 
                className="bg-cyan-500 h-2 rounded-full transition-all duration-300"
                style={{ width: `${progress.percentage}%` }}
              />
            </div>
            <div className="text-xs text-gray-500 mt-1">
              Loaded {progress.loaded} of {progress.total} items
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        <StatsCard
          title="Total Learners"
          value={stats.totalLearners}
          icon={<Users className="h-6 w-6" />}
          description="Enrolled across all courses"
        />
        <StatsCard
          title="Active Learners"
          value={stats.activeLearners}
          icon={<TrendingUp className="h-6 w-6" />}
          description="Active in last 7 days"
          trend={{ value: 12, isPositive: true }}
        />
        <StatsCard
          title="Needs Attention"
          value={stats.needsAttention}
          icon={<AlertCircle className="h-6 w-6" />}
          description="Require instructor support"
          className="border-orange-500/20"
        />
        <StatsCard
          title="Avg Progress"
          value={`${stats.averageProgress}%`}
          icon={<Trophy className="h-6 w-6" />}
          description="Across all enrollments"
        />
        <StatsCard
          title="Avg Engagement"
          value={`${stats.averageEngagement}%`}
          icon={<Clock className="h-6 w-6" />}
          description="Based on activity patterns"
        />
      </div>

      {/* Filters */}
      <ProgressFilters
        filters={filters}
        onFiltersChange={handleFiltersChange}
        courses={courseOptions}
        batches={batchOptions}
        isLoading={isLoading || coursesLoading || batchesLoading}
        totalLearners={learners.length}
        filteredCount={filteredLearners.length}
        onExport={handleExport}
        onReset={handleResetFilters}
        compact={!showFilters}
      />

      {/* Learner Table */}
      <LearnerProgressTable
        learners={filteredLearners}
        isLoading={isLoading}
        onLearnerClick={handleLearnerClick}
        selectedLearner={selectedLearner}
      />

      {/* Learner Detail Drawer */}
      <LearnerDetailDrawer
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
        learner={selectedLearner}
        onSendMessage={handleSendMessage}
        onDownloadReport={handleDownloadReport}
      />
    </div>
  );
}