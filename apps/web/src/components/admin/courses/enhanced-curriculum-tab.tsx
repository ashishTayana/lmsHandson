'use client';

import { Course } from '@/lib/api-client';
import { LegacyCompatibilityNotice } from './legacy-compatibility-notice';

interface EnhancedCurriculumTabProps {
  course: Course;
  onUpdate: (updatedCourse: Course) => void;
  onRefresh: () => void;
  onSwitchTab?: (tabName: string) => void;
}

export function EnhancedCurriculumTab({ course, onUpdate, onRefresh, onSwitchTab }: EnhancedCurriculumTabProps) {
  
  const handleSwitchToCurriculum = () => {
    if (onSwitchTab) {
      onSwitchTab('curriculum');
    } else {
      // Fallback: show alert if tab switching is not available
      alert('Please navigate to the Curriculum tab to manage course content.');
    }
  };

  return (
    <LegacyCompatibilityNotice 
      course={course}
      onSwitchToCurriculum={handleSwitchToCurriculum}
    />
  );
}