/**
 * Learning system TypeScript interfaces and types
 * Aligned to the learner-safe API contracts and requirements
 */

export type MaterialType =
  | 'video' | 'youtube' | 'pdf' | 'doc' | 'image' | 'link' | 'html' | 'audio';

export enum LearningItemType {
  STUDY_MATERIAL = 'study_material',
  ASSESSMENT = 'assessment',
  LIVE_CLASS = 'live_class',
  YOUTUBE_EMBED = 'youtube_embed'
}

export enum LearningSourceKind {
  FILE = 'file',
  LINK = 'link',
  EMBED = 'embed'
}

export enum LearningCourseStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  ARCHIVED = 'archived'
}

export enum LearningCourseLevel {
  BEGINNER = 'beginner',
  INTERMEDIATE = 'intermediate',
  ADVANCED = 'advanced',
  EXPERT = 'expert'
}

// ===== CORE LEARNING INTERFACES =====

export interface Course {
  id: string;
  title: string;
  description: string;
  slug?: string;
  level?: LearningCourseLevel;
  duration?: number;
  status?: LearningCourseStatus;
  imageUrl?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Material {
  id: string;
  title: string;
  description?: string;        // HTML string
  descriptionRich?: string;    // Rich text description 
  type: MaterialType;          // lower-case (normalize!)
  orderIndex: number;
  fileName?: string | null;
  contentType?: string | null;
  sizeBytes?: string | null;
  storageKey?: string | null;  // Required for signed URL generation
  publicUrl?: string | null;   // For public materials
  youtubeEmbedUrl?: string | null;
  linkUrl?: string | null;
  embedHtml?: string | null;
  isUploadComplete?: boolean;
  trainerOrAssessorRequired?: boolean;
  deadlineAt?: string | null;
  liveAt?: string | null;
  isComplete?: boolean; // Client-side completion flag
}

export interface Section {
  id: string;
  title: string;
  description?: string;
  orderIndex: number;
  day?: number;
  duration?: number;
  materials: Material[];
}

export interface Curriculum {
  id: string;
  title: string;
  description?: string;
  orderIndex: number;
  day?: number;
  duration?: number;
  sections: Section[];
}

export interface LearnerCourseHierarchy {
  courseId: string;
  title: string;
  curricula: Curriculum[];
  counts?: { curricula: number; sections: number; materials: number };
}

export interface MaterialSignedUrl {
  url: string;
  contentType?: string;
  fileName?: string;
  expiresAt?: string;
}

export interface LearnerProgress {
  totalMaterials: number;
  completedMaterials: number;
  completionPct: number;
  modules?: any[]; // Server response might have modules array
}

export interface MaterialPosition {
  curriculumId: string;
  sectionId: string;
  material: Material;
}

// ===== PROGRESS & ENROLLMENT TYPES =====

export interface LearningMaterialProgress {
  materialId: string;
  userId: string;
  courseId: string;
  completed: boolean;
  progress: number;
  lastAccessed?: Date;
  completedAt?: Date;
  timeSpent?: number;
}

export interface LearningSectionProgress {
  sectionId: string;
  completed: boolean;
  progress: number;
  materialsCompleted: number;
  totalMaterials: number;
  materials: LearningMaterialProgress[];
}

export interface LearningCurriculumProgress {
  curriculumId: string;
  completed: boolean;
  progress: number;
  sectionsCompleted: number;
  totalSections: number;
  sections: LearningSectionProgress[];
}

export interface LearningCourseProgress {
  courseId: string;
  userId: string;
  completed: boolean;
  progress: number;
  curriculaCompleted: number;
  totalCurricula: number;
  materialsCompleted: number;
  totalMaterials: number;
  lastAccessed?: Date;
  completedAt?: Date;
  timeSpent?: number;
  curricula: LearningCurriculumProgress[];
}

export interface LearningEnrollment {
  id: string;
  courseId: string;
  userId: string;
  enrolledAt: Date;
  status: 'ASSIGNED_NOTSTARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'DROPPED';
  progress?: LearningCourseProgress;
  course?: Course;
  createdAt: Date;
  updatedAt: Date;
}

// ===== API RESPONSE TYPES =====

export interface LearningCurriculaResponse {
  curricula: Curriculum[];
  courseInfo: {
    id: string;
    title: string;
    description: string;
    level?: LearningCourseLevel;
    duration: number;
  };
}

export interface LearningProgressResponse {
  progress: LearningCourseProgress;
  modules: LearningCurriculumProgress[]; // Legacy compatibility
}

export interface LearningMyEnrollmentsResponse {
  enrollments: LearningEnrollment[];
  total: number;
}

export interface LearningSignedUrlResponse {
  signedUrl: string;
  expiresAt: string;
  material: {
    id: string;
    title: string;
    type: MaterialType;
  };
}

// ===== PLAYER & NAVIGATION TYPES =====

export interface LearningMaterialPlayer {
  material: Material | null;
  materials: Material[];
  isOpen: boolean;
  currentIndex: number;
  hasPrevious: boolean;
  hasNext: boolean;
  isLoading: boolean;
  error?: string;
}

export interface LearningNavigationContext {
  courseId: string;
  curricula: Curriculum[];
  currentMaterial?: Material;
  progress: LearningCourseProgress | null;
}

export interface LearningContentState {
  signedUrl?: string;
  isLoading: boolean;
  error?: string;
  lastAccessed: Date;
  viewDuration: number;
  isCompleted: boolean;
}

// ===== UTILITY TYPES =====

export interface LearningMaterialWithContext extends Material {
  sectionTitle: string;
  curriculumTitle: string;
  curriculumDay: number;
  navigationIndex: number;
  isCompleted: boolean;
  progress: number;
}

export interface LearningContinueLearningResult {
  material: Material | null;
  section?: Section;
  curriculum?: Curriculum;
  navigationPath: string[];
}

export interface LearningDashboardData {
  profile: {
    name: string;
    email: string;
    avatarUrl: string | null;
  };
  stats: {
    totalCourses: number;
    completedMaterials: number;
    totalMaterials: number;
    certificates: number;
    completionRate: number;
  };
  enrollments: LearningEnrollment[];
  recentActivity: LearningActivity[];
}

export interface LearningActivity {
  id: string;
  type: 'material_completed' | 'course_enrolled' | 'course_completed' | 'certificate_earned';
  title: string;
  description?: string;
  timestamp: Date;
  courseId?: string;
  materialId?: string;
  metadata?: Record<string, any>;
}

// ===== ERROR TYPES =====

export interface LearningError {
  code: string;
  message: string;
  details?: Record<string, any>;
  timestamp: Date;
}

export type LearningErrorCode = 
  | 'ENROLLMENT_NOT_FOUND'
  | 'COURSE_NOT_ACCESSIBLE'
  | 'MATERIAL_NOT_AVAILABLE'
  | 'SIGNED_URL_FAILED'
  | 'PROGRESS_SYNC_FAILED'
  | 'CONTENT_LOAD_FAILED'
  | 'PERMISSION_DENIED'
  | 'NETWORK_ERROR';

// ===== UTILITY FUNCTIONS =====

/**
 * Normalize material type to consistent format
 * Handles case variations from different API endpoints
 */
export function normalizeMaterialType(t: string | undefined | null): MaterialType {
  const v = (t ?? '').toLowerCase();
  const known: MaterialType[] = ['video','youtube','pdf','doc','image','link','html','audio'];
  return (known as string[]).includes(v) ? (v as MaterialType) : 'link';
}

// ===== COMPONENT PROP TYPES =====

export interface LearningCoursePageProps {
  courseId: string;
  initialMaterialId?: string;
}

export interface LearningMaterialPlayerProps {
  material: Material | null;
  materials: Material[];
  isOpen: boolean;
  onClose: () => void;
  onNavigate?: (direction: 'prev' | 'next') => void;
  onComplete?: (materialId: string) => void;
  courseId: string;
  sectionTitle?: string;
}

export interface LearningProgressIndicatorProps {
  progress: LearningCourseProgress;
  showDetails?: boolean;
  compact?: boolean;
}

// ===== CLIENT-SIDE PROGRESS DERIVATION =====

export interface LearningProgressDerivation {
  totalMaterials: number;
  completedMaterials: number;
  completionPct: number;
  derivedFrom: 'server' | 'local' | 'hybrid';
  lastSynced?: Date;
}

export interface LearningProgressFallbackOptions {
  useLocalStorage: boolean;
  deriveFromCurricula: boolean;
  syncWithServer: boolean;
  fallbackToEmpty: boolean;
}