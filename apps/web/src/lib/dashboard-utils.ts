/**
 * Utility functions for learner dashboard functionality
 */

import { BookOpen, CheckCircle, Trophy, FileText } from 'lucide-react';
import type { CourseStatus, SummaryCardData } from '@/types/learner';

/**
 * Derives initials from a full name for avatar fallback
 */
export function getInitials(name?: string): string {
  if (!name) return 'U';
  
  const words = name.trim().split(/\s+/);
  if (words.length === 1) {
    const firstWord = words[0];
    return firstWord ? firstWord.charAt(0).toUpperCase() : 'U';
  }
  
  return words
    .slice(0, 2) // Take first two words
    .map(word => word.charAt(0).toUpperCase())
    .join('');
}

/**
 * Maps course status to display label and styling
 */
export function mapCourseStatus(status: CourseStatus) {
  switch (status) {
    case 'ASSIGNED_NOTSTARTED':
      return {
        label: 'Not Started',
        variant: 'secondary' as const,
        className: 'bg-muted text-muted-foreground border-muted'
      };
    case 'IN_PROGRESS':
      return {
        label: 'In Progress',
        variant: 'default' as const,
        className: 'bg-primary/10 text-primary border-primary/20'
      };
    case 'COMPLETED':
      return {
        label: 'Completed',
        variant: 'success' as const,
        className: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
      };
    default:
      return {
        label: 'Unknown',
        variant: 'secondary' as const,
        className: 'bg-muted text-muted-foreground border-muted'
      };
  }
}

/**
 * Gets the appropriate button text for course status
 */
export function getCourseActionText(status: CourseStatus): string {
  return status === 'COMPLETED' ? 'View' : 'Resume';
}

/**
 * Creates summary card data configurations
 */
export function createSummaryCardsData(progress: any): SummaryCardData[] {
  return [
    {
      icon: BookOpen,
      label: 'Enrolled Courses',
      value: progress?.totalCourses || 0,
      description: 'Total courses enrolled'
    },
    {
      icon: CheckCircle,
      label: 'Lessons Completed',
      value: progress?.completedLessons || 0,
      description: 'Lessons finished'
    },
    {
      icon: FileText,
      label: 'Quizzes Passed',
      value: progress?.passedQuizzes || 0,
      description: 'Assessments completed'
    },
    {
      icon: Trophy,
      label: 'Certificates Earned',
      value: progress?.certificates || 0,
      description: 'Achievements unlocked'
    }
  ];
}

/**
 * Extracts first name from full name
 */
export function getFirstName(fullName?: string): string {
  if (!fullName) return 'Student';
  const firstName = fullName.trim().split(/\s+/)[0];
  return firstName || 'Student';
}