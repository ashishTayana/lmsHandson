/**
 * TypeScript types for learner dashboard and related functionality
 */

export interface LearnerProfile {
  name: string;
  email: string;
  avatarUrl: string | null;
}

// Actual API response structure (existing backend)
export interface LearnerProgress {
  totalCourses: number;
  completedLessons: number;
  passedQuizzes: number;
  certificates: number;
}

export interface LearnerDashboard {
  profile: {
    name: string;
    email: string;
    avatarUrl: string | null;
  };
  progress: LearnerProgress;
  coursesStrip: CourseStrip[];
}

// Legacy types for compatibility (from plan)
export type CourseStatus = 'ASSIGNED_NOTSTARTED' | 'IN_PROGRESS' | 'COMPLETED';

export interface CourseStrip {
  id: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  status: CourseStatus;
}

export interface LearnerRecentActivity {
  id: string;
  type: 'lesson_completion' | 'quiz_attempt' | 'course_enrollment';
  title: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface LearnerAchievement {
  id: string;
  title: string;
  description: string;
  iconUrl?: string;
  earnedAt: string;
}

// Utility types for component props
export interface DashboardComponentProps {
  data?: LearnerDashboard;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export interface SummaryCardData {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  description?: string;
}