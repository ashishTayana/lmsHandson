import { Module, Lesson } from '@/lib/api-client';

/**
 * Weight validation utilities for curriculum management
 */

export interface WeightValidation {
  totalWeight: number;
  isValid: boolean;
  hasLessons: boolean;
  lessonCount: number;
  averageWeight: number;
  missingWeight: number;
}

export interface CourseWeightValidation {
  isOverallValid: boolean;
  validModules: number;
  totalModules: number;
  moduleValidations: Record<string, WeightValidation>;
}

/**
 * Calculate weight validation for a single module
 */
export function calculateModuleWeightValidation(module: Module & { lessons?: Lesson[] }): WeightValidation {
  const lessons = module.lessons || [];
  const lessonCount = lessons.length;
  const hasLessons = lessonCount > 0;
  
  if (!hasLessons) {
    return {
      totalWeight: 0,
      isValid: false,
      hasLessons: false,
      lessonCount: 0,
      averageWeight: 0,
      missingWeight: 100,
    };
  }

  const totalWeight = lessons.reduce((sum, lesson) => {
    const weight = (lesson as any).weight || 0;
    return sum + weight;
  }, 0);

  const averageWeight = totalWeight / lessonCount;
  const missingWeight = 100 - totalWeight;
  
  // Weight is valid if it's exactly 100 (allowing for floating point precision)
  const isValid = Math.abs(totalWeight - 100) < 0.01;

  return {
    totalWeight,
    isValid,
    hasLessons,
    lessonCount,
    averageWeight,
    missingWeight,
  };
}

/**
 * Calculate weight validation for an entire course
 */
export function calculateCourseWeightValidation(
  course: { modules?: Array<Module & { lessons?: Lesson[] }> }
): CourseWeightValidation {
  const modules = course.modules || [];
  const moduleValidations: Record<string, WeightValidation> = {};
  let validModules = 0;

  modules.forEach(module => {
    const validation = calculateModuleWeightValidation(module);
    moduleValidations[module.id] = validation;
    
    if (validation.isValid) {
      validModules++;
    }
  });

  const isOverallValid = modules.length > 0 && validModules === modules.length;

  return {
    isOverallValid,
    validModules,
    totalModules: modules.length,
    moduleValidations,
  };
}

/**
 * Get weight validation status for publishing
 */
export function getPublishingValidation(course: { modules?: Array<Module & { lessons?: Lesson[] }> }): {
  canPublish: boolean;
  issues: string[];
  recommendations: string[];
} {
  const courseValidation = calculateCourseWeightValidation(course);
  const issues: string[] = [];
  const recommendations: string[] = [];

  if (courseValidation.totalModules === 0) {
    issues.push('Course must have at least one module');
    recommendations.push('Add your first module to get started');
  }

  if (courseValidation.validModules === 0 && courseValidation.totalModules > 0) {
    issues.push('No modules have valid weight distribution');
    recommendations.push('Ensure each module\'s lessons total exactly 100% weight');
  }

  if (courseValidation.validModules < courseValidation.totalModules) {
    const invalidCount = courseValidation.totalModules - courseValidation.validModules;
    issues.push(`${invalidCount} module(s) have invalid weight distribution`);
    recommendations.push('Review and adjust lesson weights in each module');
  }

  // Check for modules without lessons
  const modules = course.modules || [];
  const emptyModules = modules.filter(module => !module.lessons || module.lessons.length === 0);
  
  if (emptyModules.length > 0) {
    issues.push(`${emptyModules.length} module(s) have no lessons`);
    recommendations.push('Add lessons to all modules or remove empty modules');
  }

  const canPublish = issues.length === 0 && courseValidation.isOverallValid;

  return {
    canPublish,
    issues,
    recommendations,
  };
}

/**
 * Suggest weight distribution for lessons in a module
 */
export function suggestWeightDistribution(lessons: Lesson[]): Record<string, number> {
  const lessonCount = lessons.length;
  if (lessonCount === 0) return {};

  const baseWeight = Math.floor(100 / lessonCount);
  const remainder = 100 - (baseWeight * lessonCount);
  
  const suggestions: Record<string, number> = {};
  
  lessons.forEach((lesson, index) => {
    // Distribute remainder to first few lessons
    const extraWeight = index < remainder ? 1 : 0;
    suggestions[lesson.id] = baseWeight + extraWeight;
  });

  return suggestions;
}

/**
 * Validate individual lesson weight
 */
export function validateLessonWeight(weight: number): {
  isValid: boolean;
  message?: string;
} {
  if (weight < 0) {
    return {
      isValid: false,
      message: 'Weight cannot be negative',
    };
  }

  if (weight > 100) {
    return {
      isValid: false,
      message: 'Weight cannot exceed 100%',
    };
  }

  if (weight === 0) {
    return {
      isValid: false,
      message: 'Weight must be greater than 0',
    };
  }

  return {
    isValid: true,
  };
}

/**
 * Format weight for display
 */
export function formatWeight(weight: number): string {
  return `${weight.toFixed(1)}%`;
}

/**
 * Get weight status color class
 */
export function getWeightStatusColor(validation: WeightValidation): string {
  if (!validation.hasLessons) {
    return 'text-muted-foreground';
  }
  
  if (validation.isValid) {
    return 'text-success';
  }
  
  if (validation.totalWeight > 100) {
    return 'text-destructive';
  }
  
  return 'text-warning';
}

/**
 * Get weight status message
 */
export function getWeightStatusMessage(validation: WeightValidation): string {
  if (!validation.hasLessons) {
    return 'No lessons added';
  }
  
  if (validation.isValid) {
    return 'Weight distribution is valid';
  }
  
  if (validation.totalWeight > 100) {
    return `Over by ${formatWeight(validation.totalWeight - 100)}`;
  }
  
  if (validation.totalWeight < 100) {
    return `Missing ${formatWeight(validation.missingWeight)}`;
  }
  
  return 'Invalid weight distribution';
}