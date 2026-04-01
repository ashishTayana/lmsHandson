import { AuthResponse, AuthUser } from "@/types/user.types";

// ===== LOCAL TYPES AND ENUMS - FRONTEND SAFE =====
// Define ALL types and enums locally to avoid bundling any server dependencies through '@orion/types'

export interface VerifyCertificateResponseDto {
  isValid: boolean;
  certificateData?: {
    id: string;
    serialNumber: string;
    studentName: string;
    courseName: string;
    issuedAt: string;
  };
  error?: string;
}

// ===== LOCAL ENUMS - FRONTEND SAFE =====

export enum CourseStatus {
  DRAFT = "draft",
  PUBLISHED = "published",
  ARCHIVED = "archived",
}

export enum CourseLevel {
  BEGINNER = "beginner",
  INTERMEDIATE = "intermediate",
  ADVANCED = "advanced",
  EXPERT = "expert",
}

export enum MaterialType {
  VIDEO = "video",
  AUDIO = "audio",
  PDF = "pdf",
  DOC = "doc",
  IMAGE = "image",
  YOUTUBE = "youtube",
  LINK = "link",
  HTML = "html",
}

export enum ItemType {
  STUDY_MATERIAL = "study_material",
  ASSESSMENT = "assessment",
  LIVE_CLASS = "live_class",
  YOUTUBE_EMBED = "youtube_embed",
}

export enum SourceKind {
  FILE = "file",
  LINK = "link",
  EMBED = "embed",
}

// Legacy lesson type for backward compatibility
export enum LessonType {
  VIDEO = "video",
  PDF = "pdf",
  DOC = "doc",
  LINK = "link",
  QUIZ = "quiz",
  LIVE = "live",
}

export enum UserRole {
  ADMIN = "admin",
  INSTRUCTOR = "instructor",
  LEARNER = "learner",
  ASSESSOR = "assessor",
}

export enum UserJoinedBy {
  INVITATION = "invitation",
  SELF_SIGNUP = "self_signup",
}

export enum UserJoiningStatus {
  INVITATION_SENT = "invitation_sent",
  INVITATION_ACCEPTED = "invitation_accepted",
}

// ===== LOCAL INTERFACES - FRONTEND SAFE =====
// Define ALL required interfaces locally to avoid any dependencies on '@orion/types'

export interface Course {
  id: string;
  title: string;
  description: string;
  summary?: string;
  thumbnail?: string;
  coverUrl?: string;
  status: CourseStatus;
  price?: number;
  priceINR?: number;
  enrollmentCount: number;
  prerequisites?: string;
  learningOutcomes?: string;
  category?: string;
  level?: CourseLevel;
  duration: number;
  language?: string;
  isCertified: boolean;
  averageRating: number;
  totalRatings: number;
  publishedAt?: Date;
  archivedAt?: Date;
  instructorId: string;
  instructorName?: string;
  instructor?: User;
  lessonCount?: number;
  isPublished?: boolean;
  modules?: Module[];
  curricula?: Curriculum[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Curriculum {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  day: number;
  duration: number;
  orderIndex: number;
  isPublished: boolean;
  sections?: Section[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Section {
  id: string;
  curriculumId: string;
  title: string;
  descriptionRich?: string;
  day: number;
  duration?: number;
  position?: number;
  orderIndex: number;
  isPublished: boolean;
  materials?: Material[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Material {
  id: string;
  sectionId: string;
  title: string;
  descriptionRich?: string;
  orderIndex: number;
  type: MaterialType;
  fileName?: string;
  contentType?: string;
  sizeBytes?: number;
  storageKey?: string;
  youtubeEmbedUrl?: string;
  meta?: any;
  isUploadComplete: boolean;
  itemType: ItemType;
  sourceKind: SourceKind;
  fileKey?: string;
  publicUrl?: string;
  linkUrl?: string;
  embedHtml?: string;
  trainerOrAssessorRequired: boolean;
  deadlineAt?: Date;
  liveAt?: Date;
  completionPercent: number;
  isComplete?: boolean;
  completedAt?: Date;
  isReadyForCompletion?: boolean;
  validationErrors?: string;
  duration?: number;
  createdAt: Date;
  updatedAt: Date;
}

// Material completion status interface (matches backend)
export interface MaterialCompletionStatus {
  id: string;
  title: string;
  completionPercent: number;
  isComplete: boolean;
  isReadyForCompletion: boolean;
  completedAt?: Date;
  validationErrors: string[];
  canBeCompleted: boolean;
}

export interface LessonCompletionStatus {
  lessonId: string;
  userId: string;
  status: "not_started" | "in_progress" | "completed";
  completionPercent?: number;
  completedAt?: Date | null;
  updatedAt?: Date | null;
  materialsCompleted?: number;
  materialsTotal?: number;
}

export interface InvitationValidationResponse {
  id: string;
  email: string;
  name: string;
  joiningStatus: UserJoiningStatus | null;
  expiresAt: string;
}

export interface LessonProgressBreakdown {
  lessonId: string;
  userId: string;
  overallProgress: number;
  completedMaterials: number;
  totalMaterials: number;
  lastInteractionAt?: Date | null;
  sections?: Array<{
    sectionId: string;
    title: string;
    completedMaterials: number;
    totalMaterials: number;
    progressPercent: number;
  }>;
  materials?: Array<{
    materialId: string;
    title: string;
    status: "not_started" | "in_progress" | "completed";
    completedAt?: Date | null;
    progressPercent?: number;
  }>;
}

export type LearnerGender =
  | "male"
  | "female"
  | "transgender"
  | "rather_not_to_say";

export interface LearnerEducationDetail {
  institution?: string | null;
  degree?: string | null;
  fieldOfStudy?: string | null;
  graduationYear?: string | null;
}

export interface LearnerSocialLink {
  social: string;
  value: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  // Profile fields for Settings → My Profile
  firstName?: string;
  lastName?: string;
  phone?: string;
  timezone?: string;
  avatarUrl?: string;
  address?: string | null;
  city?: string | null;
  postalCode?: string | null;
  country?: string | null;
  state?: string | null;
  dateOfBirth?: string | null;
  gender?: LearnerGender | null;
  educationDetail?: LearnerEducationDetail | null;
  socialLinks?: LearnerSocialLink[] | null;
  joinedBy: UserJoinedBy;
  joiningStatus?: UserJoiningStatus | null;
}

export interface Module {
  id: string;
  title: string;
  description?: string;
  orderIndex: number;
  courseId: string;
  lessons?: Lesson[];
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Lesson {
  id: string;
  title: string;
  description?: string;
  type: LessonType;
  content?: string;
  videoUrl?: string;
  contentUrl?: string;
  duration?: number;
  orderIndex: number;
  moduleId: string;
  createdAt?: Date;
  updatedAt?: Date;
}

// ===== DTO INTERFACES =====

export interface CreateCourseDto {
  title: string;
  summary: string;
  description?: string;
  coverUrl?: string;
  priceINR?: number;
  isPublished?: boolean;
  slug?: string;
  level?: CourseLevel;
  category?: string;
  instructorId?: string;
}

export interface UpdateCourseDto {
  title?: string;
  summary?: string;
  description?: string;
  coverUrl?: string;
  priceINR?: number;
  isPublished?: boolean;
  slug?: string;
  level?: CourseLevel;
  status?: CourseStatus;
  instructorId?: string;
  category?: string;
}

export interface CreateCurriculumRequest {
  title: string;
  description?: string;
  day: number;
  duration: number;
  isPublished?: boolean;
}

export interface UpdateCurriculumRequest {
  title?: string;
  description?: string;
  day?: number;
  duration?: number;
  isPublished?: boolean;
}

export interface CreateSectionRequest {
  title: string;
  descriptionRich?: string;
  day: number;
  duration?: number;
  isPublished?: boolean;
}

export interface UpdateSectionRequest {
  title?: string;
  descriptionRich?: string;
  day?: number;
  duration?: number;
  isPublished?: boolean;
}

export interface CreateMaterialRequest {
  title?: string;
  descriptionRich?: string;
  orderIndex?: number;
  type: MaterialType;
  fileName?: string;
  contentType?: string;
  sizeBytes?: number;
  storageKey?: string;
  youtubeEmbedUrl?: string;
  meta?: any;
  itemType?: ItemType;
  sourceKind?: SourceKind;
  fileKey?: string;
  publicUrl?: string;
  linkUrl?: string;
  embedHtml?: string;
  trainerOrAssessorRequired?: boolean;
  deadlineAt?: Date;
  liveAt?: Date;
  completionPercent?: number;
  duration?: number;
  isUploadComplete?: boolean;
}

export interface UpdateMaterialRequest {
  title?: string;
  descriptionRich?: string;
  orderIndex?: number;
  type?: MaterialType;
  fileName?: string;
  contentType?: string;
  sizeBytes?: number;
  storageKey?: string;
  youtubeEmbedUrl?: string;
  meta?: any;
  isUploadComplete?: boolean;
  itemType?: ItemType;
  sourceKind?: SourceKind;
  fileKey?: string;
  publicUrl?: string;
  linkUrl?: string;
  embedHtml?: string;
  trainerOrAssessorRequired?: boolean;
  deadlineAt?: Date;
  liveAt?: Date;
  completionPercent?: number;
  duration?: number;
}

// Legacy module/lesson interfaces for backward compatibility
export interface CreateModuleDto {
  title: string;
  description?: string;
  orderIndex?: number;
  courseId: string;
}

export interface UpdateModuleDto {
  title?: string;
  description?: string;
  orderIndex?: number;
}

export interface CreateLessonDto {
  title: string;
  description?: string;
  type?: LessonType;
  content?: string;
  videoUrl?: string;
  contentUrl?: string;
  duration?: number;
  orderIndex?: number;
  courseId: string;
  moduleId?: string;
}

export interface UpdateLessonDto {
  title?: string;
  description?: string;
  type?: LessonType;
  content?: string;
  videoUrl?: string;
  contentUrl?: string;
  duration?: number;
  orderIndex?: number;
}

// DTO type aliases for easier usage
export type CreateCurriculumDto = CreateCurriculumRequest;
export type UpdateCurriculumDto = UpdateCurriculumRequest;
export type CreateSectionDto = CreateSectionRequest;
export type UpdateSectionDto = UpdateSectionRequest;
export type CreateMaterialDto = CreateMaterialRequest;
export type UpdateMaterialDto = UpdateMaterialRequest;

// Batch types and DTOs
export interface Batch {
  id: string;
  name: string;
  description?: string;
  courseId: string;
  instructorId?: string;
  maxEnrollments: number;
  enrollmentCount: number;
  currentEnrollments?: number; // deprecated, use enrollmentCount
  startDate: string;
  endDate: string;
  status: string;
  location?: string;
  schedule?: string;
  isOnline: boolean;
  curriculumIds?: string[]; // Added: curriculum IDs associated with this batch
  createdAt: string;
  updatedAt: string;
  // Relations
  course?: Course;
  instructor?: User;
  enrollments?: BatchEnrollment[];
  curricula?: Curriculum[]; // Added: full curriculum objects when populated
}

export interface CreateBatchDto {
  name: string;
  description?: string;
  courseId: string;
  curriculumIds: string[];
  instructorId?: string;
  maxEnrollments?: number;
  startDate: string;
  endDate: string;
  location?: string;
  schedule?: string;
  isOnline?: boolean;
}

export interface UpdateBatchDto {
  name?: string;
  description?: string;
  instructorId?: string; // Added: instructor can be updated
  maxEnrollments?: number;
  startDate?: string;
  endDate?: string;
  status?: string;
  location?: string;
  schedule?: string;
  isOnline?: boolean;
}

export interface BatchEnrollment {
  id: string;
  userId: string;
  batchId?: string;
  personId?: string; // deprecated, use userId
  enrolledAt?: string;
  createdAt: string;
  status: "active" | "inactive" | "completed" | "dropped";
  progressPct: number;
  progress?: number; // deprecated, use progressPct
  // Relations
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
  person?: PersonDto; // deprecated, use user
  batch?: Batch;
}

export interface PersonDto {
  id: string;
  name: string;
  email: string;
  status:
    | "CANDIDATE_FREE"
    | "CANDIDATE_PAID"
    | "LEARNER_ACTIVE"
    | "LEARNER_INACTIVE";
  phone?: string;
  avatar?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BatchStats {
  totalBatches: number;
  activeBatches: number;
  upcomingBatches: number;
  completedBatches: number;
  totalStudents: number;
}

export interface TrainerLearnerBatchProgress {
  id: string;
  name: string;
  courseId: string;
  courseTitle: string;
  progress: number;
  status: string;
  startDate?: string | null;
  endDate?: string | null;
}

export interface TrainerLearnerOverview {
  learner: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    avatarUrl: string | null;
    createdAt: string;
    joinedBy: UserJoinedBy;
    joiningStatus: UserJoiningStatus | null;
  };
  summary: {
    totalBatches: number;
    coursesCompleted: number;
    inProgressCourses: number;
  };
  batches: TrainerLearnerBatchProgress[];
}

export interface LearnerNoteAttachment {
  key: string;
  url: string;
  name: string;
  contentType: string;
  size: number;
}

export interface LearnerNote {
  id: string;
  learnerId: string;
  createdById: string | null;
  createdByName: string | null;
  noteDescription: string;
  attachments: LearnerNoteAttachment[];
  createdAt: string;
  updatedAt: string;
}

export interface LearnerNotesResponse {
  data: LearnerNote[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// Drag & Drop interfaces
export interface DragDropItem {
  id: string;
  type: "curriculum" | "section" | "material";
  title: string;
}

export interface DragEndEvent {
  active: { id: string };
  over: { id: string } | null;
}

export interface DropZoneData {
  type: "curriculum" | "section" | "material";
  parentId?: string;
  accepts: Array<"curriculum" | "section" | "material">;
}

export interface DragDropOperation {
  sourceId: string;
  targetId: string;
  operation: "move" | "reorder";
  sourceType: "curriculum" | "section" | "material";
  targetType: "curriculum" | "section" | "material";
}

export interface OptimisticUpdate {
  type: "add" | "update" | "delete" | "reorder";
  entityType: "curriculum" | "section" | "material";
  entityId: string;
  data?: any;
}

// Upload types
interface UploadUrlResponse {
  url: string;
  fields: Record<string, string>;
  publicUrl: string;
  key: string;
}

interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Enrollment {
  id: string;
  userId: string;
  user?: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
  courseId: string;
  course?: {
    id: string;
    title: string;
    description: string;
    level?: string;
  };
  batchId?: string;
  batch?: {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
  };
  status: "active" | "completed" | "cancelled";
  progress: number;
  enrolledAt: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEnrollmentDto {
  userId: string;
  courseId: string;
  batchId?: string;
  status?: "active" | "completed" | "cancelled";
}

export interface UpdateEnrollmentDto {
  status?: "active" | "completed" | "cancelled";
  batchId?: string;
  progress?: number;
}

interface SearchParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  createdFrom?: string;
  createdTo?: string;
  updatedFrom?: string;
  updatedTo?: string;
  startDateFrom?: string;
  startDateTo?: string;
  endDateFrom?: string;
  endDateTo?: string;
}

// Fix base URL handling - use direct backend URL to avoid proxy issues
const isBrowser = typeof window !== "undefined";

const redirectToAuth = (status: number, message?: string) => {
  if (!isBrowser) return;

  try {
    const currentPath =
      window.location.pathname + window.location.search + window.location.hash;
    const isAdminContext = currentPath.startsWith("/admin");
    const loginPath = isAdminContext ? "/admin/login" : "/login";

    const redirectParam =
      currentPath && !currentPath.startsWith(loginPath)
        ? `?redirect=${encodeURIComponent(currentPath)}&reason=${status}`
        : "";

    console.warn(
      `Redirecting to ${loginPath} due to auth error: ${status}`,
      message
    );

    // Avoid infinite loops if already on the login page
    if (!window.location.pathname.startsWith(loginPath)) {
      window.location.href = `${loginPath}${redirectParam}`;
    }
  } catch (error) {
    console.error("Failed to redirect after auth error", error);
  }
};

const API_BASE_URL = (() => {
  // In development, use direct localhost connection to avoid proxy issues
  if (process.env.NODE_ENV === "development") {
    const directUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
    console.debug("API Configuration (development):", {
      directUrl,
      reason: "Using direct backend connection to avoid proxy header overflow",
    });
    return directUrl;
  }

  // In production, use environment variable or default
  const envUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  const finalUrl = envUrl || "http://localhost:3001/api";

  if (process.env.NODE_ENV === "production") {
    console.debug("API Configuration (production):", {
      envUrl,
      finalUrl,
      isDefault: !envUrl,
    });
  }

  return finalUrl;
})();

export class ApiClient {
  private baseURL: string;

  // ===== ENROLLMENT MEMOIZATION =====
  private _enrollmentsCache: { data: any[] | null; timestamp: number } = {
    data: null,
    timestamp: 0,
  };
  private _enrollmentsCacheTimeout = 5 * 60 * 1000; // 5 minutes

  // General response cache for GET requests
  private _responseCache = new Map<
    string,
    { data: any; timestamp: number; ttl: number }
  >();
  private _defaultCacheTtl = 60 * 1000; // 60 seconds default cache TTL

  // In-flight request deduplication
  private _inFlightRequests = new Map<string, Promise<any>>();

  constructor(baseURL = API_BASE_URL) {
    this.baseURL = baseURL || "http://localhost:3001/api";

    // Additional debug logging for API client initialization
    if (process.env.NODE_ENV === "development") {
      console.debug("ApiClient initialized with baseURL:", this.baseURL);
    }
  }

  // Generate cache key for request
  private generateCacheKey(endpoint: string, config: RequestInit): string {
    const method = (config.method || "GET").toUpperCase();
    const body = config.body ? String(config.body) : "";
    return `${method}:${endpoint}:${body}`;
  }

  // Get cached response
  private getCachedResponse<T>(cacheKey: string): T | null {
    const cached = this._responseCache.get(cacheKey);
    if (!cached) return null;

    const isExpired = Date.now() - cached.timestamp > cached.ttl;
    if (isExpired) {
      this._responseCache.delete(cacheKey);
      return null;
    }

    return cached.data as T;
  }

  // Set cached response
  private setCachedResponse<T>(
    cacheKey: string,
    data: T,
    ttl: number = this._defaultCacheTtl
  ): void {
    this._responseCache.set(cacheKey, {
      data,
      timestamp: Date.now(),
      ttl,
    });
  }

  // Normalize material type to lowercase as specified in requirements
  private normalizeMaterialTypes<T>(data: any): T {
    if (!data) return data;

    // Handle arrays
    if (Array.isArray(data)) {
      return data.map((item) => this.normalizeMaterialTypes(item)) as T;
    }

    // Handle objects
    if (typeof data === "object" && data !== null) {
      const normalized = { ...data };

      // Normalize material type fields
      if ("type" in normalized && typeof normalized.type === "string") {
        normalized.type = normalized.type.toLowerCase();
      }
      if (
        "materialType" in normalized &&
        typeof normalized.materialType === "string"
      ) {
        normalized.materialType = normalized.materialType.toLowerCase();
      }

      // Recursively normalize nested objects
      Object.keys(normalized).forEach((key) => {
        if (typeof normalized[key] === "object" && normalized[key] !== null) {
          normalized[key] = this.normalizeMaterialTypes(normalized[key]);
        }
      });

      return normalized as T;
    }

    return data;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;
    const config: RequestInit = {
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
      credentials: "include", // Include cookies for authentication
      ...options,
    };

    // Generate cache key for deduplication and caching
    const cacheKey = this.generateCacheKey(endpoint, config);
    const method = (config.method || "GET").toUpperCase();
    const shouldCache = method === "GET";

    // Check for cached response first (GET requests only)
    if (shouldCache) {
      const cachedResponse = this.getCachedResponse<T>(cacheKey);
      if (cachedResponse !== null) {
        return this.normalizeMaterialTypes(cachedResponse);
      }
    }

    // Check for in-flight request (deduplication)
    const inFlightRequest = this._inFlightRequests.get(cacheKey);
    if (inFlightRequest) {
      return this.normalizeMaterialTypes(await inFlightRequest);
    }

    // Create and store the request promise for deduplication
    const requestPromise = this.executeRequest<T>(
      url,
      config,
      cacheKey,
      shouldCache,
      endpoint
    );
    this._inFlightRequests.set(cacheKey, requestPromise);

    try {
      const result = await requestPromise;
      return this.normalizeMaterialTypes(result);
    } finally {
      // Clean up in-flight request
      this._inFlightRequests.delete(cacheKey);
    }
  }

  private async executeRequest<T>(
    url: string,
    config: RequestInit,
    cacheKey: string,
    shouldCache: boolean,
    endpoint: string
  ): Promise<T> {
    const response = await fetch(url, config);

    if (!response.ok) {
      let errorMessage: string;

      try {
        const errorData = await response.text();

        if (errorData) {
          try {
            const parsed = JSON.parse(errorData);
            errorMessage =
              parsed.message ||
              parsed.error ||
              parsed.statusText ||
              "An error occurred";
          } catch {
            errorMessage = errorData;
          }
        } else {
          errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        }
      } catch {
        errorMessage = `HTTP ${response.status}: ${response.statusText}`;
      }

      const isUnauthorized = response.status === 401;
      const isForbidden = response.status === 403;

      // Handle authentication failures with automatic redirect (401 only)
      if (isUnauthorized) {
        redirectToAuth(response.status, errorMessage);
        errorMessage = "Your session has expired. Redirecting to sign-in...";
      } else if (isForbidden) {
        errorMessage =
          errorMessage || "You do not have permission to perform this action.";
      }

      const error = new Error(errorMessage);
      // Add additional error properties for debugging
      (error as any).status = response.status;
      (error as any).statusText = response.statusText;
      (error as any).url = response.url;
      (error as any).isUnauthorized = isUnauthorized;
      (error as any).isForbidden = isForbidden;

      throw error;
    }

    // Handle empty responses
    const contentType = response.headers.get("content-type");
    if (!contentType?.includes("application/json")) {
      const emptyResponse = {} as T;

      // Cache empty successful responses for GET requests
      if (shouldCache) {
        const cacheKey = this.generateCacheKey(endpoint, config);
        this.setCachedResponse(cacheKey, emptyResponse);
      }

      return emptyResponse;
    }

    const data = await response.json();

    // Cache successful JSON responses for GET requests
    if (shouldCache) {
      this.setCachedResponse(cacheKey, data);
    }

    return data;
  }

  // Auth methods
  async loginWithMicrosoft(
    accessToken: string,
    idToken?: string
  ): Promise<{ user: AuthUser; message: string }> {
    return this.request<{ user: AuthUser; message: string }>(
      "/auth/microsoft/callback",
      {
        method: "POST",
        body: JSON.stringify({
          access_token: accessToken,
          id_token: idToken,
        }),
      }
    );
  }

  async loginLearner(
    email: string,
    password: string
  ): Promise<{ user: AuthUser; message: string }> {
    return this.request<{ user: AuthUser; message: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  }

  async registerLearner(data: {
    name: string;
    email: string;
    phone: string;
    password: string;
    confirmPassword: string;
  }): Promise<{ message: string; userId: string }> {
    return this.request<{ message: string; userId: string }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async sendOTP(email: string): Promise<{ message: string }> {
    return this.request<{ message: string }>("/auth/send-otp", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  }

  async verifyOTP(email: string, otp: string): Promise<{ message: string }> {
    return this.request<{ message: string }>("/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({ email, otp }),
    });
  }

  async resendOTP(email: string): Promise<{ message: string }> {
    return this.request<{ message: string }>("/auth/resend-otp", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  }

  async validateInvitation(
    token: string,
    learnerId?: string
  ): Promise<InvitationValidationResponse> {
    const encodedToken = encodeURIComponent(token);
    const query = learnerId
      ? `?learnerId=${encodeURIComponent(learnerId)}`
      : "";
    return this.request<InvitationValidationResponse>(
      `/auth/invitations/${encodedToken}${query}`
    );
  }

  async acceptInvitation(token: string, password: string): Promise<AuthUser> {
    return this.request<AuthUser>("/auth/invitations/accept", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    });
  }

  async inviteLearnerAdmin(payload: {
    name: string;
    email: string;
    phone?: string | null;
  }): Promise<{
    message: string;
    learnerId: string;
    invitationExpiresAt: string;
  }> {
    const body = {
      name: payload.name,
      email: payload.email,
      phone:
        payload.phone && payload.phone.trim().length > 0
          ? payload.phone.trim()
          : undefined,
    };

    return this.request<{
      message: string;
      learnerId: string;
      invitationExpiresAt: string;
    }>("/auth/admin/invitations", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  async forgotPassword(email: string): Promise<{ message: string }> {
    return this.request<{ message: string }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  }

  async resetPassword(
    token: string,
    password: string
  ): Promise<{ message: string }> {
    return this.request<{ message: string }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    });
  }

  async logout(): Promise<void> {
    // Clear all caches on logout
    this.clearAllCaches();

    return this.request<void>("/auth/logout", {
      method: "POST",
    });
  }

  /**
   * Clear enrollments cache (useful after enrollment changes)
   */
  clearEnrollmentsCache(): void {
    this._enrollmentsCache = { data: null, timestamp: 0 };
  }

  async getCurrentUser(): Promise<AuthUser> {
    return this.request<AuthUser>("/auth/me");
  }

  // Profile management methods for Settings → My Profile
  async getMyProfile(): Promise<User> {
    return this.request<User>("/auth/me");
  }

  async updateMyProfile(payload: {
    name?: string;
    firstName?: string;
    lastName?: string;
    phone?: string | null;
    timezone?: string | null;
    avatarUrl?: string | null;
    address?: string | null;
    city?: string | null;
    postalCode?: string | null;
    country?: string | null;
    state?: string | null;
    dateOfBirth?: string | null;
    gender?: LearnerGender | null;
    educationDetail?: LearnerEducationDetail | null;
    socialLinks?: LearnerSocialLink[] | null;
  }): Promise<User> {
    return this.request<User>("/auth/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  }

  // Learner API methods
  async getEnrolledCourses(): Promise<any[]> {
    return this.request<any[]>("/learners/courses");
  }

  // Batch management methods
  async getBatches(params?: SearchParams): Promise<PaginatedResponse<Batch>> {
    const searchParams = new URLSearchParams();
    if (params?.search) searchParams.append("search", params.search);
    if (params?.status) searchParams.append("status", params.status);
    if (params?.page) searchParams.append("page", params.page.toString());
    if (params?.limit) searchParams.append("limit", params.limit.toString());
    if (params?.startDateFrom)
      searchParams.append("startDateFrom", params.startDateFrom);
    if (params?.startDateTo)
      searchParams.append("startDateTo", params.startDateTo);
    if (params?.endDateFrom)
      searchParams.append("endDateFrom", params.endDateFrom);
    if (params?.endDateTo)
      searchParams.append("endDateTo", params.endDateTo);
    if (params?.createdFrom)
      searchParams.append("createdFrom", params.createdFrom);
    if (params?.createdTo)
      searchParams.append("createdTo", params.createdTo);

    const queryString = searchParams.toString();
    const response = await this.request<{
      data: Batch[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>(`/batches${queryString ? `?${queryString}` : ""}`);

    // Transform response to match PaginatedResponse interface
    return {
      data: response.data,
      total: response.total,
      page: response.page,
      limit: response.limit,
      totalPages: response.totalPages,
    };
  }

  // Get batches for a specific course (for instructors to see their course batches)
  async getBatchesByCourse(
    courseId: string,
    params?: SearchParams
  ): Promise<PaginatedResponse<Batch>> {
    const searchParams = new URLSearchParams();
    searchParams.append("courseId", courseId); // Filter by course ID
    if (params?.search) searchParams.append("search", params.search);
    if (params?.status) searchParams.append("status", params.status);
    if (params?.page) searchParams.append("page", params.page.toString());
    if (params?.limit) searchParams.append("limit", params.limit.toString());
    if (params?.startDateFrom)
      searchParams.append("startDateFrom", params.startDateFrom);
    if (params?.startDateTo)
      searchParams.append("startDateTo", params.startDateTo);
    if (params?.endDateFrom)
      searchParams.append("endDateFrom", params.endDateFrom);
    if (params?.endDateTo)
      searchParams.append("endDateTo", params.endDateTo);
    if (params?.createdFrom)
      searchParams.append("createdFrom", params.createdFrom);
    if (params?.createdTo)
      searchParams.append("createdTo", params.createdTo);

    const queryString = searchParams.toString();
    const response = await this.request<{
      data: Batch[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>(`/batches${queryString ? `?${queryString}` : ""}`);

    // Transform response to match PaginatedResponse interface
    return {
      data: response.data,
      total: response.total,
      page: response.page,
      limit: response.limit,
      totalPages: response.totalPages,
    };
  }

  async getBatch(id: string): Promise<Batch> {
    return this.request<Batch>(`/batches/${id}`);
  }

  async createBatch(dto: CreateBatchDto): Promise<Batch> {
    return this.request<Batch>("/batches", {
      method: "POST",
      body: JSON.stringify(dto),
    });
  }

  async updateBatch(id: string, dto: UpdateBatchDto): Promise<Batch> {
    return this.request<Batch>(`/batches/${id}`, {
      method: "PATCH",
      body: JSON.stringify(dto),
    });
  }

  async deleteBatch(id: string): Promise<void> {
    return this.request<void>(`/batches/${id}`, {
      method: "DELETE",
    });
  }

  async getBatchEnrollments(id: string): Promise<BatchEnrollment[]> {
    return this.request<BatchEnrollment[]>(`/batches/${id}/enrollments`);
  }

  async addBatchLearners(batchId: string, userIds: string[]): Promise<void> {
    return this.request<void>(`/batches/${batchId}/enrollments`, {
      method: "POST",
      body: JSON.stringify({ userIds }),
    });
  }

  async removeBatchLearner(
    batchId: string,
    enrollmentId: string
  ): Promise<void> {
    return this.request<void>(
      `/batches/${batchId}/enrollments/${enrollmentId}`,
      {
        method: "DELETE",
      }
    );
  }

  async getBatchStats(): Promise<BatchStats> {
    return this.request<BatchStats>("/batches/stats");
  }

  // DEPRECATED: Use getLearnerCurricula instead for learner-safe access
  async getCurriculaByCourse(courseId: string): Promise<Curriculum[]> {
    console.warn(
      "[API] getCurriculaByCourse is deprecated. Use getLearnerCurricula for learner-safe access."
    );
    return this.getLearnerCurricula(courseId);
  }

  // Get curriculum for learner (learner-safe endpoint)
  async getLearnerCurricula(courseId: string): Promise<Curriculum[]> {
    const response = await this.request<{
      curricula: Curriculum[];
      courseInfo: {
        id: string;
        title: string;
        description: string;
        level?: string;
        duration: number;
      };
    }>(`/learner/courses/${courseId}/curricula`);
    return response.curricula;
  }

  // Get course curricula for instructors (trainer-safe with full hierarchy)
  async getCourseCurriculaForInstructor(
    courseId: string,
    includeHierarchy = true
  ): Promise<Curriculum[]> {
    // Use the learner endpoint since instructors can access any course curriculum through this endpoint
    // This ensures instructors get the same safe, complete data structure as learners
    const response = await this.request<{
      curricula: Curriculum[];
      courseInfo: {
        id: string;
        title: string;
        description: string;
        level?: string;
        duration: number;
      };
    }>(`/learner/courses/${courseId}/curricula`);
    return response.curricula;
  }

  async getInstructors(): Promise<User[]> {
    return this.request<User[]>("/users");
  }

  async searchPeople(params?: {
    statuses?: string[];
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    people: PersonDto[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const searchParams = new URLSearchParams();
    if (params?.statuses) {
      params.statuses.forEach((status) =>
        searchParams.append("statuses", status)
      );
    }
    if (params?.search) searchParams.append("search", params.search);
    if (params?.page) searchParams.append("page", params.page.toString());
    if (params?.limit) searchParams.append("limit", params.limit.toString());

    const queryString = searchParams.toString();
    const response = await this.request<{
      data: PersonDto[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>(`/people${queryString ? `?${queryString}` : ""}`);

    // Transform response to match expected interface
    return {
      people: response.data,
      total: response.total,
      page: response.page,
      limit: response.limit,
      totalPages: response.totalPages,
    };
  }

  // ===== MATERIAL ACCESS =====

  // Get signed URL for accessing a material file (learner-safe endpoint)
  async getMaterialSignedUrl(materialId: string): Promise<{
    signedUrl: string;
    expiresAt: string;
    material: {
      id: string;
      title: string;
      type: string;
      fileName?: string;
      contentType?: string;
      sizeBytes?: number;
    };
  }> {
    return this.request<{
      signedUrl: string;
      expiresAt: string;
      material: {
        id: string;
        title: string;
        type: string;
        fileName?: string;
        contentType?: string;
        sizeBytes?: number;
      };
    }>(`/materials/${materialId}/signed-url`);
  }

  // Legacy methods for backward compatibility
  async getBatchStudents(batchId: string): Promise<BatchEnrollment[]> {
    return this.getBatchEnrollments(batchId);
  }

  async getAvailableStudents(batchId: string): Promise<PersonDto[]> {
    const response = await this.searchPeople({
      statuses: ["CANDIDATE_FREE", "CANDIDATE_PAID"],
      limit: 100,
    });
    return response.people || [];
  }

  async enrollStudentInBatch(
    batchId: string,
    studentId: string
  ): Promise<void> {
    return this.addBatchLearners(batchId, [studentId]);
  }

  async unenrollStudentFromBatch(
    batchId: string,
    studentId: string
  ): Promise<void> {
    // First get the enrollment to find the enrollmentId
    const enrollments = await this.getBatchEnrollments(batchId);
    const enrollment = enrollments.find(
      (e) => e.userId === studentId || e.personId === studentId
    );
    if (!enrollment) {
      throw new Error("Student is not enrolled in this batch");
    }
    return this.removeBatchLearner(batchId, enrollment.id);
  }

  // Admin API methods
  async getUsers(params?: {
    page?: number;
    limit?: number;
    search?: string;
    role?: string;
  }) {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set("page", params.page.toString());
    if (params?.limit) queryParams.set("limit", params.limit.toString());
    if (params?.search) queryParams.set("search", params.search);
    if (params?.role) queryParams.set("role", params.role);

    const query = queryParams.toString();
    const users = await this.request<AuthUser[]>(
      `/users${query ? `?${query}` : ""}`
    );

    return {
      users,
      total: users.length,
      page: params?.page ?? 1,
      limit: params?.limit ?? (users.length || 0),
    };
  }

  async getLearnerOverview(learnerId: string) {
    return this.request<TrainerLearnerOverview>(
      `/users/${learnerId}/learner-overview`
    );
  }

  async resendLearnerInvitation(learnerId: string): Promise<{
    message: string;
    invitationExpiresAt: string;
  }> {
    return this.request<{ message: string; invitationExpiresAt: string }>(
      `/auth/admin/invitations/${learnerId}/resend`,
      { method: "POST" }
    );
  }

  async deleteUser(userId: string): Promise<void> {
    return this.request<void>(`/users/${userId}`, {
      method: "DELETE",
    });
  }

  async getLearnerNotes(
    learnerId: string,
    params?: { page?: number; limit?: number }
  ) {
    const query = new URLSearchParams();
    if (params?.page) query.set("page", String(params.page));
    if (params?.limit) query.set("limit", String(params.limit));
    const suffix = query.toString();
    return this.request<LearnerNotesResponse>(
      `/users/${learnerId}/notes${suffix ? `?${suffix}` : ""}`
    );
  }

  async createLearnerNote(
    learnerId: string,
    payload: { noteDescription: string; attachments?: LearnerNoteAttachment[] }
  ) {
    return this.request<LearnerNote>(`/users/${learnerId}/notes`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async updateLearnerNote(
    learnerId: string,
    noteId: string,
    payload: { noteDescription?: string; attachments?: LearnerNoteAttachment[] }
  ) {
    return this.request<LearnerNote>(`/users/${learnerId}/notes/${noteId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  }

  async deleteLearnerNote(learnerId: string, noteId: string) {
    return this.request<{ success: boolean }>(
      `/users/${learnerId}/notes/${noteId}`,
      {
        method: "DELETE",
      }
    );
  }

  // ===== ENHANCED COURSE MANAGEMENT =====

  // Get courses with enhanced filtering and pagination
  async getCourses(params?: SearchParams): Promise<{
    courses: Course[];
    total: number;
    page: number;
    totalPages: number;
  }> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set("page", params.page.toString());
    if (params?.limit) queryParams.set("limit", params.limit.toString());
    if (params?.search) queryParams.set("search", params.search);
    if (params?.status) queryParams.set("status", params.status);
    if (params?.createdFrom) queryParams.set("createdFrom", params.createdFrom);
    if (params?.createdTo) queryParams.set("createdTo", params.createdTo);
    if (params?.updatedFrom) queryParams.set("updatedFrom", params.updatedFrom);
    if (params?.updatedTo) queryParams.set("updatedTo", params.updatedTo);

    const query = queryParams.toString();
    return this.request<{
      courses: Course[];
      total: number;
      page: number;
      totalPages: number;
    }>(`/courses${query ? `?${query}` : ""}`);
  }

  // Fetch courses owned/assigned to the current instructor
  async getOwnedCourses(params?: SearchParams): Promise<{
    courses: Course[];
    total: number;
    page: number;
    totalPages: number;
  }> {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set("page", params.page.toString());
    if (params?.limit) queryParams.set("limit", params.limit.toString());
    if (params?.search) queryParams.set("search", params.search);
    if (params?.status) queryParams.set("status", params.status);
    if (params?.createdFrom) queryParams.set("createdFrom", params.createdFrom);
    if (params?.createdTo) queryParams.set("createdTo", params.createdTo);
    if (params?.updatedFrom) queryParams.set("updatedFrom", params.updatedFrom);
    if (params?.updatedTo) queryParams.set("updatedTo", params.updatedTo);

    // Add instructor filter to only return courses assigned to current user
    queryParams.set("instructor", "me");

    const query = queryParams.toString();
    return this.request<{
      courses: Course[];
      total: number;
      page: number;
      totalPages: number;
    }>(`/courses${query ? `?${query}` : ""}`);
  }

  // Get single course with basic details (no admin hierarchy)
  async getCourse(id: string, includeHierarchy = false): Promise<Course> {
    const query = includeHierarchy ? "?includeHierarchy=true" : "";
    return this.request<Course>(`/courses/${id}${query}`);
  }

  // Get course by slug (public endpoint)
  async getCourseBySlug(slug: string): Promise<Course> {
    return this.request<Course>(`/courses/public/${slug}`);
  }

  // Create new course
  async createCourse(data: CreateCourseDto): Promise<Course> {
    return this.request<Course>("/courses", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  // Update existing course
  async updateCourse(id: string, data: UpdateCourseDto): Promise<Course> {
    return this.request<Course>(`/courses/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  }

  // Delete course
  async deleteCourse(id: string): Promise<void> {
    return this.request<void>(`/courses/${id}`, {
      method: "DELETE",
    });
  }

  // Publish course with validation
  async publishCourse(
    id: string
  ): Promise<{ course: Course; message: string }> {
    return this.request<{ course: Course; message: string }>(
      `/courses/${id}/publish`,
      {
        method: "PATCH",
      }
    );
  }

  // Unpublish course
  async unpublishCourse(
    id: string
  ): Promise<{ course: Course; message: string }> {
    return this.request<{ course: Course; message: string }>(
      `/courses/${id}/unpublish`,
      {
        method: "PATCH",
      }
    );
  }

  // Get publishing validation status
  async getPublishValidation(id: string): Promise<{
    canPublish: boolean;
    issues: string[];
    recommendations: string[];
    curriculumValidations: Array<{
      curriculumId: string;
      curriculumTitle: string;
      isValid: boolean;
      sectionCount: number;
      sectionsWithMaterial: number;
      missingSections: number;
    }>;
  }> {
    return this.request<{
      canPublish: boolean;
      issues: string[];
      recommendations: string[];
      curriculumValidations: Array<{
        curriculumId: string;
        curriculumTitle: string;
        isValid: boolean;
        sectionCount: number;
        sectionsWithMaterial: number;
        missingSections: number;
      }>;
    }>(`/courses/${id}/publish-validation`);
  }

  // Archive course
  async archiveCourse(id: string): Promise<Course> {
    return this.request<Course>(`/courses/${id}/archive`, {
      method: "PATCH",
    });
  }

  // Get course statistics
  async getCourseStats(id: string): Promise<{
    totalEnrollments: number;
    activeEnrollments: number;
    completionRate: number;
    averageProgress: number;
    totalModules: number;
    totalLessons: number;
    totalDuration: number;
  }> {
    return this.request(`/courses/${id}/statistics`);
  }

  async getAssessments(params?: {
    page?: number;
    limit?: number;
    search?: string;
  }) {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set("page", params.page.toString());
    if (params?.limit) queryParams.set("limit", params.limit.toString());
    if (params?.search) queryParams.set("search", params.search);

    const query = queryParams.toString();
    return this.request<{
      assessments: any[];
      total: number;
      page: number;
      limit: number;
    }>(`/assessments${query ? `?${query}` : ""}`);
  }

  async getAuditLogs(params?: {
    page?: number;
    limit?: number;
    search?: string;
  }) {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set("page", params.page.toString());
    if (params?.limit) queryParams.set("limit", params.limit.toString());
    if (params?.search) queryParams.set("search", params.search);

    const query = queryParams.toString();
    return this.request<{
      auditLogs: any[];
      total: number;
      page: number;
      limit: number;
    }>(`/audit${query ? `?${query}` : ""}`);
  }

  async getDashboardStats() {
    return this.request<{
      totalUsers: number;
      totalCourses: number;
      totalBatches: number;
      totalAssessments: number;
      activeUsers: number;
      recentActivity: any[];
      completedCertificates?: number;
    }>("/admin/dashboard/stats");
  }

  // Learner Dashboard API methods
  async getLearnerDashboard() {
    return this.request<{
      profile: {
        name: string;
        email: string;
        avatarUrl: string | null;
      };
      progress: {
        totalCourses: number;
        completedLessons: number;
        passedQuizzes: number;
        certificates: number;
      };
      coursesStrip: {
        id: string;
        title: string;
        description: string | null;
        thumbnailUrl: string | null;
        status: "ASSIGNED_NOTSTARTED" | "IN_PROGRESS" | "COMPLETED";
      }[];
    }>("/learner/dashboard");
  }

  async getLearnerEnrollments(params?: {
    page?: number;
    limit?: number;
    status?: string;
  }) {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set("page", params.page.toString());
    if (params?.limit) queryParams.set("limit", params.limit.toString());
    if (params?.status) queryParams.set("status", params.status);

    const query = queryParams.toString();
    return this.request<{
      enrollments: any[];
      total: number;
      page: number;
      limit: number;
    }>(`/enrollments${query ? `?${query}` : ""}`);
  }

  async getLearnerProgress(courseId?: string) {
    try {
      if (courseId) {
        // Use the new getLearnerCourseProgress method for single course
        const progress = await this.getLearnerCourseProgress(courseId);
        return {
          overallProgress: progress.progressPct,
          courseId: courseId,
          enrollmentStatus: progress.enrollmentStatus,
          lastAccessed: progress.lastAccessed?.toISOString(),
          completed: progress.completed,
          total: progress.total,
        };
      } else {
        // Overall progress from enrollments
        const enrollments = await this.request<any[]>(
          "/enrollments/my/enrollments"
        );
        return {
          totalCourses: enrollments.length,
          averageProgress:
            enrollments.reduce(
              (acc: number, e: any) => acc + (e.progressPct || 0),
              0
            ) / Math.max(enrollments.length, 1),
          enrollments: enrollments.map((e: any) => ({
            courseId: e.course?.id,
            courseTitle: e.course?.title,
            progress: e.progressPct || 0,
            status: e.status,
          })),
        };
      }
    } catch (error) {
      console.warn("Failed to get learner progress:", error);
      return null;
    }
  }

  // ===== MODULE MANAGEMENT =====

  // Get modules for a course
  async getModules(courseId?: string): Promise<Module[]> {
    const query = courseId ? `?courseId=${courseId}` : "";
    return this.request<Module[]>(`/modules${query}`);
  }

  // Get single module with lessons
  async getModule(id: string): Promise<Module> {
    return this.request<Module>(`/modules/${id}`);
  }

  // Create new module
  async createModule(data: CreateModuleDto): Promise<Module> {
    return this.request<Module>("/modules", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  // Update existing module
  async updateModule(id: string, data: UpdateModuleDto): Promise<Module> {
    return this.request<Module>(`/modules/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  }

  // Delete module
  async deleteModule(id: string): Promise<void> {
    return this.request<void>(`/modules/${id}`, {
      method: "DELETE",
    });
  }

  // Update module order
  async updateModuleOrder(
    courseId: string,
    moduleIds: string[]
  ): Promise<Module[]> {
    return this.request<Module[]>(`/courses/${courseId}/modules/order`, {
      method: "PATCH",
      body: JSON.stringify({ moduleIds }),
    });
  }

  // ===== LESSON MANAGEMENT =====

  // Get lessons for a module or course
  async getLessons(params?: {
    moduleId?: string;
    courseId?: string;
  }): Promise<Lesson[]> {
    const queryParams = new URLSearchParams();
    if (params?.moduleId) queryParams.set("moduleId", params.moduleId);
    if (params?.courseId) queryParams.set("courseId", params.courseId);

    const query = queryParams.toString();
    return this.request<Lesson[]>(`/lessons${query ? `?${query}` : ""}`);
  }

  // Get single lesson
  async getLesson(id: string): Promise<Lesson> {
    return this.request<Lesson>(`/lessons/${id}`);
  }

  // Create new lesson
  async createLesson(data: CreateLessonDto): Promise<Lesson> {
    return this.request<Lesson>("/lessons", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  // Update existing lesson
  async updateLesson(id: string, data: UpdateLessonDto): Promise<Lesson> {
    return this.request<Lesson>(`/lessons/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  }

  // Delete lesson
  async deleteLesson(id: string): Promise<void> {
    return this.request<void>(`/lessons/${id}`, {
      method: "DELETE",
    });
  }

  // Update lesson order within a module
  async updateLessonOrder(
    moduleId: string,
    lessonIds: string[]
  ): Promise<Lesson[]> {
    return this.request<Lesson[]>(`/modules/${moduleId}/lessons/order`, {
      method: "PATCH",
      body: JSON.stringify({ lessonIds }),
    });
  }

  // ===== CURRICULUM MANAGEMENT =====

  // Get curricula for a course with optional hierarchy
  async getCurricula(
    courseId: string,
    includeHierarchy = false
  ): Promise<Curriculum[]> {
    const query = includeHierarchy ? "?includeHierarchy=true" : "";
    return this.request<Curriculum[]>(
      `/curriculums/${courseId}/curriculums${query}`
    );
  }

  // Get single curriculum with full hierarchy
  async getCurriculum(id: string): Promise<Curriculum> {
    return this.request<Curriculum>(`/curriculums/${id}`);
  }

  // Create new curriculum
  async createCurriculum(
    courseId: string,
    data: CreateCurriculumDto
  ): Promise<Curriculum> {
    return this.request<Curriculum>(`/curriculum/${courseId}/curricula`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  // Update existing curriculum
  async updateCurriculum(
    id: string,
    data: UpdateCurriculumDto
  ): Promise<Curriculum> {
    return this.request<Curriculum>(`/curriculums/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  }

  // Delete curriculum
  async deleteCurriculum(id: string): Promise<void> {
    return this.request<void>(`/curriculums/${id}`, {
      method: "DELETE",
    });
  }

  // ===== SECTION MANAGEMENT =====

  // Create new section under curriculum
  async createSection(
    curriculumId: string,
    data: CreateSectionDto
  ): Promise<Section> {
    return this.request<Section>(
      `/curriculum/curricula/${curriculumId}/sections`,
      {
        method: "POST",
        body: JSON.stringify(data),
      }
    );
  }

  // Update existing section
  async updateSection(id: string, data: UpdateSectionDto): Promise<Section> {
    return this.request<Section>(`/curriculum/sections/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  }

  // Delete section
  async deleteSection(id: string): Promise<void> {
    return this.request<void>(`/curriculum/sections/${id}`, {
      method: "DELETE",
    });
  }

  // ===== MATERIAL MANAGEMENT =====

  // Create new material under section
  async createMaterial(
    sectionId: string,
    data: CreateMaterialDto
  ): Promise<Material> {
    return this.request<Material>(
      `/curriculum/sections/${sectionId}/materials`,
      {
        method: "POST",
        body: JSON.stringify(data),
      }
    );
  }

  // Update existing material
  async updateMaterial(id: string, data: UpdateMaterialDto): Promise<Material> {
    return this.request<Material>(`/curriculum/materials/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  }

  // Delete material
  async deleteMaterial(id: string): Promise<void> {
    return this.request<void>(`/curriculum/materials/${id}`, {
      method: "DELETE",
    });
  }

  // Get presigned URL for material upload
  async getMaterialUploadUrl(
    materialId: string,
    fileName: string,
    contentType: string
  ): Promise<UploadUrlResponse> {
    return this.request<UploadUrlResponse>("/upload/material/presigned-post", {
      method: "POST",
      body: JSON.stringify({
        materialId,
        fileName,
        contentType,
      }),
    });
  }

  // Get presigned URL for course cover upload (requires courseId)
  async getCourseCoverUploadUrl(body: {
    courseId: string;
    fileName: string;
    contentType: string;
  }): Promise<UploadUrlResponse> {
    return this.request<UploadUrlResponse>(
      "/upload/course-cover/presigned-url",
      {
        method: "POST",
        body: JSON.stringify(body),
      }
    );
  }

  // Generic upload method for upload-first workflows
  async getGenericUploadUrl(
    fileName: string,
    contentType: string,
    folder?: string
  ): Promise<UploadUrlResponse> {
    return this.request<UploadUrlResponse>("/upload/generic/presigned-url", {
      method: "POST",
      body: JSON.stringify({
        fileName,
        contentType,
        folder: folder || "temp",
      }),
    });
  }

  // Legacy method - deprecated, use getCourseCoverUploadUrl instead
  async getCourseUploadUrl(
    fileName: string,
    contentType: string,
    sizeBytes?: number
  ): Promise<UploadUrlResponse> {
    return this.request<UploadUrlResponse>(
      "/upload/course-cover/presigned-url",
      {
        method: "POST",
        body: JSON.stringify({
          fileName,
          contentType,
          sizeBytes,
        }),
      }
    );
  }

  // Mark material upload as complete
  async markMaterialUploadComplete(materialId: string): Promise<Material> {
    return this.request<Material>(
      `/curriculum/materials/${materialId}/complete-upload`,
      {
        method: "PATCH",
      }
    );
  }

  // Get presigned URL for lesson item upload
  async getLessonItemUploadUrl(
    lessonId: string,
    fileName: string,
    contentType: string
  ): Promise<UploadUrlResponse> {
    return this.request<UploadUrlResponse>(
      "/upload/lesson-item/presigned-url",
      {
        method: "POST",
        body: JSON.stringify({
          lessonId,
          fileName,
          contentType,
        }),
      }
    );
  }

  // ===== DRAG AND DROP MANAGEMENT =====

  // Update curriculum order
  async updateCurriculumOrder(
    courseId: string,
    curriculumIds: string[]
  ): Promise<void> {
    return this.request<void>(`/curriculum/${courseId}/curricula/reorder`, {
      method: "PATCH",
      body: JSON.stringify({ curriculumIds }),
    });
  }

  // Update section order within curriculum
  async updateSectionOrder(
    curriculumId: string,
    sectionIds: string[]
  ): Promise<void> {
    return this.request<void>(
      `/curriculum/curricula/${curriculumId}/sections/order`,
      {
        method: "PATCH",
        body: JSON.stringify({ sectionIds }),
      }
    );
  }

  // Reorder topics (alias for updateCurriculumOrder)
  async reorderTopics(
    courseId: string,
    idsInOrder: string[]
  ): Promise<Curriculum[]> {
    return this.request<Curriculum[]>(
      `/curriculum/${courseId}/topics/reorder`,
      {
        method: "PATCH",
        body: JSON.stringify({ idsInOrder }),
      }
    );
  }

  // Reorder lessons (alias for updateSectionOrder)
  async reorderLessons(
    topicId: string,
    idsInOrder: string[]
  ): Promise<Section[]> {
    return this.request<Section[]>(
      `/curriculum/topics/${topicId}/lessons/reorder`,
      {
        method: "PATCH",
        body: JSON.stringify({ idsInOrder }),
      }
    );
  }

  // Reorder materials in a lesson
  async reorderMaterials(
    lessonId: string,
    idsInOrder: string[]
  ): Promise<Material[]> {
    return this.request<Material[]>(
      `/curriculum/lessons/${lessonId}/materials/reorder`,
      {
        method: "PATCH",
        body: JSON.stringify({ idsInOrder }),
      }
    );
  }

  // Handle complex drag-drop operations (cross-curriculum moves, etc.)
  async handleDragDrop(operation: DragDropOperation): Promise<void> {
    return this.request<void>("/curriculum/drag-drop", {
      method: "PATCH",
      body: JSON.stringify(operation),
    });
  }

  // Single-item reorder methods for backward compatibility
  async reorderCurriculum(
    curriculumId: string,
    newOrderIndex: number
  ): Promise<void> {
    // Implementation: find course and reorder curriculum within it
    // For now, delegate to existing method with proper parameter transformation
    throw new Error(
      "reorderCurriculum method needs proper implementation with courseId"
    );
  }

  async reorderSection(
    sectionId: string,
    newOrderIndex: number,
    newCurriculumId?: string
  ): Promise<void> {
    // Implementation: move section to new position, optionally to different curriculum
    if (newCurriculumId) {
      // Cross-curriculum move
      return this.request<void>(`/curriculum/sections/${sectionId}/move`, {
        method: "PATCH",
        body: JSON.stringify({
          newCurriculumId,
          newOrderIndex,
        }),
      });
    } else {
      // Same-curriculum reorder
      return this.request<void>(`/curriculum/sections/${sectionId}/reorder`, {
        method: "PATCH",
        body: JSON.stringify({ newOrderIndex }),
      });
    }
  }

  async reorderMaterial(
    materialId: string,
    newOrderIndex: number,
    newSectionId?: string
  ): Promise<void> {
    // Implementation: move material to new position, optionally to different section
    if (newSectionId) {
      // Cross-section move
      return this.request<void>(`/curriculum/materials/${materialId}/move`, {
        method: "PATCH",
        body: JSON.stringify({
          newSectionId,
          newOrderIndex,
        }),
      });
    } else {
      // Same-section reorder
      return this.request<void>(`/curriculum/materials/${materialId}/reorder`, {
        method: "PATCH",
        body: JSON.stringify({ newOrderIndex }),
      });
    }
  }

  // ===== VALIDATION SYSTEM =====

  // Validate lesson completion percentages
  async validateLessonCompletion(lessonId: string): Promise<{
    isValid: boolean;
    total: number;
    materials: Array<{ id: string; title: string; completionPercent: number }>;
    error?: string;
  }> {
    return this.request<{
      isValid: boolean;
      total: number;
      materials: Array<{
        id: string;
        title: string;
        completionPercent: number;
      }>;
      error?: string;
    }>(`/curriculum/lessons/${lessonId}/completion-validation`);
  }

  // Validate topic completion percentages
  async validateTopicCompletion(topicId: string): Promise<{
    isValid: boolean;
    lessons: Array<{
      id: string;
      title: string;
      total: number;
      isValid: boolean;
    }>;
    overallValid: boolean;
  }> {
    return this.request<{
      isValid: boolean;
      lessons: Array<{
        id: string;
        title: string;
        total: number;
        isValid: boolean;
      }>;
      overallValid: boolean;
    }>(`/curriculum/topics/${topicId}/completion-validation`);
  }

  // Validate course completion percentages
  async validateCourseCompletion(courseId: string): Promise<{
    isValid: boolean;
    topics: Array<{
      id: string;
      title: string;
      isValid: boolean;
      lessonCount: number;
      validLessons: number;
    }>;
    canPublish: boolean;
  }> {
    return this.request<{
      isValid: boolean;
      topics: Array<{
        id: string;
        title: string;
        isValid: boolean;
        lessonCount: number;
        validLessons: number;
      }>;
      canPublish: boolean;
    }>(`/curriculum/courses/${courseId}/completion-validation`);
  }

  // Auto-fix lesson completion percentages
  async autoFixLessonCompletion(lessonId: string): Promise<{
    materials: Material[];
    message: string;
  }> {
    return this.request<{
      materials: Material[];
      message: string;
    }>(`/curriculum/lessons/${lessonId}/auto-fix-completion`, {
      method: "PATCH",
    });
  }

  // ===== COMPLETION & PROGRESS =====

  // Mark curriculum as complete
  async markCurriculumComplete(
    curriculumId: string,
    userId?: string
  ): Promise<void> {
    return this.request<void>(`/curriculum/${curriculumId}/complete`, {
      method: "POST",
      body: JSON.stringify({ userId }),
    });
  }

  // Mark section as complete
  async markSectionComplete(sectionId: string, userId?: string): Promise<void> {
    return this.request<void>(`/sections/${sectionId}/complete`, {
      method: "POST",
      body: JSON.stringify({ userId }),
    });
  }

  // Mark material as complete
  async markMaterialComplete(
    materialId: string,
    userId?: string
  ): Promise<MaterialCompletionStatus> {
    return this.request<MaterialCompletionStatus>(
      `/completion/materials/${materialId}/complete`,
      {
        method: "PUT",
        body: JSON.stringify({ materialId }),
      }
    );
  }

  // Get material completion status from server
  async getMaterialCompletionStatus(
    materialId: string
  ): Promise<MaterialCompletionStatus> {
    return this.request<MaterialCompletionStatus>(
      `/completion/materials/${materialId}/status`
    );
  }

  // Get lesson completion status for a specific user (for instructor/trainer view)
  async getLessonCompletionStatus(
    lessonId: string,
    userId?: string
  ): Promise<LessonCompletionStatus> {
    return this.request<LessonCompletionStatus>(
      `/completion/lessons/${lessonId}/status`,
      {
        headers: userId ? { "X-User-Id": userId } : undefined,
      }
    );
  }

  // Get lesson progress breakdown for a specific user (for instructor/trainer view)
  async getLessonProgressBreakdown(
    lessonId: string,
    userId?: string
  ): Promise<LessonProgressBreakdown> {
    return this.request<LessonProgressBreakdown>(
      `/completion/lessons/${lessonId}/progress`,
      {
        headers: userId ? { "X-User-Id": userId } : undefined,
      }
    );
  }

  // Get material completion status for a specific user (for instructor/trainer view)
  async getMaterialCompletionStatusForUser(
    materialId: string,
    userId?: string
  ): Promise<MaterialCompletionStatus> {
    return this.request<MaterialCompletionStatus>(
      `/completion/materials/${materialId}/status`,
      {
        headers: userId ? { "X-User-Id": userId } : undefined,
      }
    );
  }

  // Bulk check material completion status for a specific user (Instructor only)
  async bulkGetMaterialCompletionStatus(
    materialIds: string[],
    userId: string
  ): Promise<MaterialCompletionStatus[]> {
    return this.request<MaterialCompletionStatus[]>(
      `/completion/materials/bulk-status`,
      {
        method: "POST",
        body: JSON.stringify({ materialIds, userId }),
      }
    );
  }

  // Get completion status for curriculum/sections/materials
  async getCompletionStatus(
    courseId: string,
    userId?: string
  ): Promise<{
    courseProgress: number;
    curriculumProgress: Record<string, number>;
    sectionProgress: Record<string, boolean>;
    materialProgress: Record<string, boolean>;
  }> {
    const query = userId ? `?userId=${userId}` : "";
    return this.request<{
      courseProgress: number;
      curriculumProgress: Record<string, number>;
      sectionProgress: Record<string, boolean>;
      materialProgress: Record<string, boolean>;
    }>(`/courses/${courseId}/completion${query}`);
  }

  // ===== ASSIGNMENTS =====

  // Get all assignments (enrollments)
  async getAllAssignments(
    courseId?: string,
    userId?: string
  ): Promise<Enrollment[]> {
    const params = new URLSearchParams();
    if (courseId) params.append("courseId", courseId);
    if (userId) params.append("userId", userId);
    const query = params.toString() ? `?${params.toString()}` : "";
    return this.request<Enrollment[]>(`/assignments${query}`);
  }

  // Create new assignment (enrollment)
  async createAssignment(data: CreateEnrollmentDto): Promise<Enrollment> {
    return this.request<Enrollment>("/assignments", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  // Bulk create assignments
  async bulkCreateAssignments(
    courseId: string,
    userIds: string[]
  ): Promise<Enrollment[]> {
    return this.request<Enrollment[]>("/assignments/bulk", {
      method: "POST",
      body: JSON.stringify({ courseId, userIds }),
    });
  }

  // Get assignment by ID
  async getAssignment(id: string): Promise<Enrollment> {
    return this.request<Enrollment>(`/assignments/${id}`);
  }

  // Update assignment
  async updateAssignment(
    id: string,
    data: UpdateEnrollmentDto
  ): Promise<Enrollment> {
    return this.request<Enrollment>(`/assignments/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  }

  // Delete assignment
  async deleteAssignment(id: string): Promise<void> {
    return this.request<void>(`/assignments/${id}`, {
      method: "DELETE",
    });
  }

  // Get enrollment statistics for course
  async getEnrollmentStatistics(courseId: string): Promise<{
    totalEnrollments: number;
    activeEnrollments: number;
    completedEnrollments: number;
    averageProgress: number;
  }> {
    return this.request<{
      totalEnrollments: number;
      activeEnrollments: number;
      completedEnrollments: number;
      averageProgress: number;
    }>(`/assignments/course/${courseId}/statistics`);
  }

  // Get assignment statistics
  async getAssignmentStats(): Promise<{
    total: number;
    active: number;
    completed: number;
    avgProgress: number;
  }> {
    return this.request<{
      total: number;
      active: number;
      completed: number;
      avgProgress: number;
    }>("/assignments/stats");
  }

  // Get assignments by candidate
  async getAssignmentsByCandidate(params?: {
    search?: string;
    status?: string;
    courseId?: string;
  }): Promise<any[]> {
    const searchParams = new URLSearchParams();
    if (params?.search) searchParams.append("search", params.search);
    if (params?.status && params.status !== "all")
      searchParams.append("status", params.status);
    if (params?.courseId && params.courseId !== "all")
      searchParams.append("courseId", params.courseId);
    const query = searchParams.toString() ? `?${searchParams.toString()}` : "";
    return this.request<any[]>(`/assignments/by-candidate${query}`);
  }

  // Get assignments by course
  async getAssignmentsByCourse(params?: {
    search?: string;
    status?: string;
    courseId?: string;
  }): Promise<any[]> {
    const searchParams = new URLSearchParams();
    if (params?.search) searchParams.append("search", params.search);
    if (params?.status && params.status !== "all")
      searchParams.append("status", params.status);
    if (params?.courseId && params.courseId !== "all")
      searchParams.append("courseId", params.courseId);
    const query = searchParams.toString() ? `?${searchParams.toString()}` : "";
    return this.request<any[]>(`/assignments/by-course${query}`);
  }

  // ===== LEARNER-SAFE COURSE METHODS =====

  /**
   * Get course hierarchy (curricula/sections/materials) for learner
   * Uses the learner-safe endpoint with enrollment verification
   */
  async getLearnerCourseHierarchy(courseId: string): Promise<Curriculum[]> {
    try {
      // Use the new learner-safe curriculum endpoint
      const response = await this.request<any>(
        `/learner/courses/${courseId}/curricula`
      );

      // Handle both response formats: direct array or object with curricula property
      const curricula = Array.isArray(response)
        ? response
        : response?.curricula || [];
      return curricula || [];
    } catch (error) {
      console.warn(
        "[curriculum] Failed to get learner course hierarchy:",
        error
      );

      // Fallback: try to get from enrollment data if available
      try {
        const enrollments = await this.request<Enrollment[]>(
          "/enrollments/my/enrollments"
        );
        const enrollment = enrollments.find(
          (e: any) => e.course?.id === courseId
        );

        if (enrollment?.course && (enrollment.course as any).curricula) {
          console.warn(
            "[curriculum] Using enrollment data fallback for course:",
            courseId
          );
          return (enrollment.course as any).curricula;
        }
      } catch (enrollmentError) {
        console.warn(
          "[curriculum] Enrollment fallback also failed:",
          enrollmentError
        );
      }

      return [];
    }
  }

  /**
   * Get course progress by courseId - soft-fails to null on 404/500
   * Uses /progress/course/{courseId} with graceful fallbacks
   */
  async getCourseProgressByCourseId(courseId: string): Promise<{
    progressPct: number;
    completed: number;
    total: number;
    lastAccessed?: Date;
    enrollmentStatus?: string;
  } | null> {
    try {
      const progress = await this.request<any>(`/progress/course/${courseId}`);
      return {
        progressPct: progress.progressPct || progress.overallProgress || 0,
        completed: progress.completed || 0,
        total: progress.total || 0,
        lastAccessed: progress.lastAccessed
          ? new Date(progress.lastAccessed)
          : undefined,
        enrollmentStatus: progress.enrollmentStatus,
      };
    } catch (error) {
      // Soft-fail: return null on any error (404/500)
      console.warn(
        "[progress] Progress API unavailable, returning null:",
        courseId
      );
      return null;
    }
  }

  // Clear all caches (useful for logout or major state changes)
  private clearAllCaches(): void {
    this._responseCache.clear();
    this._inFlightRequests.clear();
    this.clearEnrollmentsCache();
  }

  /**
   * Get my enrollments - uses built-in caching and deduplication
   */
  async getMyEnrollments(): Promise<Enrollment[]> {
    return this.request<Enrollment[]>("/enrollments/my/enrollments");
  }

  // Get specific user's course progress (for instructors/admins)
  async getUserCourseProgress(
    userId: string,
    courseId: string
  ): Promise<{
    progressPct: number;
    completed: number;
    total: number;
    lastAccessed?: Date;
    enrollmentStatus?: string;
  } | null> {
    try {
      const progress = await this.request<any>(
        `/progress/user/${userId}/course/${courseId}`
      );
      return {
        progressPct: progress.progressPct || progress.overallProgress || 0,
        completed: progress.completed || 0,
        total: progress.total || 0,
        lastAccessed: progress.lastAccessed
          ? new Date(progress.lastAccessed)
          : undefined,
        enrollmentStatus: progress.enrollmentStatus,
      };
    } catch (error) {
      // Soft-fail: return null on any error (404/500/403)
      console.warn(
        "[progress] User course progress API unavailable:",
        userId,
        courseId
      );
      return null;
    }
  }

  // Get specific user's lesson progress (for instructors/admins)
  async getUserLessonProgress(
    userId: string,
    lessonId: string
  ): Promise<{
    id: string;
    userId: string;
    lessonId: string;
    percentage: number;
    completedAt?: Date;
    lastAccessedAt: Date;
    createdAt: Date;
    lesson?: {
      id: string;
      title: string;
      type: string;
      durationSec?: number;
      order: number;
      moduleId: string;
    };
  } | null> {
    try {
      return await this.request<any>(
        `/progress/user/${userId}/lesson/${lessonId}`
      );
    } catch (error) {
      // Soft-fail: return null on any error (404/500/403)
      console.warn(
        "[progress] User lesson progress API unavailable:",
        userId,
        lessonId
      );
      return null;
    }
  }

  /**
   * Legacy method - kept for backward compatibility but uses new implementation
   */
  async getLearnerCourseProgress(courseId: string): Promise<{
    progressPct: number;
    completed: number;
    total: number;
    lastAccessed?: Date;
    enrollmentStatus?: string;
  }> {
    try {
      // Primary: try the correct progress endpoint
      const progress = await this.request<any>(`/progress/course/${courseId}`);
      return {
        progressPct: progress.progressPct || progress.overallProgress || 0,
        completed: progress.completed || 0,
        total: progress.total || 0,
        lastAccessed: progress.lastAccessed
          ? new Date(progress.lastAccessed)
          : undefined,
        enrollmentStatus: progress.enrollmentStatus,
      };
    } catch (progressError) {
      console.warn(
        "[progress] Progress API unavailable for course, using enrollment fallback:",
        courseId
      );

      try {
        // Fallback: use enrollment-based progress
        const enrollments = await this.request<Enrollment[]>(
          "/enrollments/my/enrollments"
        );
        const enrollment = enrollments.find(
          (e: any) => e.course?.id === courseId
        );

        if (enrollment) {
          return {
            progressPct: enrollment.progress || 0,
            completed: 0, // Unknown from enrollment data
            total: 0, // Unknown from enrollment data
            lastAccessed: enrollment.updatedAt
              ? new Date(enrollment.updatedAt)
              : undefined,
            enrollmentStatus: enrollment.status,
          };
        }
      } catch (enrollmentError) {
        console.warn(
          "[progress] Enrollment fallback also failed:",
          enrollmentError
        );
      }

      // Final fallback: return zero progress
      return {
        progressPct: 0,
        completed: 0,
        total: 0,
      };
    }
  }

  // ===== ADMIN USER MANAGEMENT =====

  // Get admin users (non-learners)
  async getAdminUsers(params?: {
    role?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<
    (User & {
      phone?: string;
      branch?: string;
      isActive: boolean;
      createdAt: Date;
    })[]
  > {
    const searchParams = new URLSearchParams();
    if (params?.role) searchParams.append("role", params.role);
    if (params?.search) searchParams.append("search", params.search);
    if (params?.page) searchParams.append("page", params.page.toString());
    if (params?.limit) searchParams.append("limit", params.limit.toString());

    const queryString = searchParams.toString();
    return this.request<
      (User & {
        phone?: string;
        branch?: string;
        isActive: boolean;
        createdAt: Date;
      })[]
    >(`/admin/users${queryString ? `?${queryString}` : ""}`);
  }

  // Update user role
  async updateUserRole(
    userId: string,
    role: "admin" | "instructor" | "assessor"
  ): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/admin/users/${userId}/role`, {
      method: "PATCH",
      body: JSON.stringify({ role }),
    });
  }

  // Deactivate user
  async deactivateUser(userId: string): Promise<{ message: string }> {
    return this.request<{ message: string }>(
      `/admin/users/${userId}/deactivate`,
      {
        method: "PATCH",
      }
    );
  }

  // Reactivate user
  async reactivateUser(userId: string): Promise<{ message: string }> {
    return this.request<{ message: string }>(
      `/admin/users/${userId}/activate`,
      {
        method: "PATCH",
      }
    );
  }
}

// ===== PUBLIC API CLIENT =====
// Specialized client for public/landing page endpoints

export class PublicApiClient {
  private baseURL: string;

  constructor() {
    // Use the same base URL logic as ApiClient
    if (process.env.NODE_ENV === "development") {
      this.baseURL =
        process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:3001/api";
    } else {
      this.baseURL =
        process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:3001/api";
    }
  }

  private async request<T>(endpoint: string): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
      // Don't include credentials for public endpoints
    });

    if (!response.ok) {
      throw new Error(
        `Failed to fetch ${endpoint}: ${response.status} ${response.statusText}`
      );
    }

    return response.json();
  }

  // Get featured courses for landing page
  async getFeaturedCourses(): Promise<Course[]> {
    return this.request<Course[]>("/public/courses/featured");
  }

  // Get academy statistics for landing page
  async getAcademyStats(): Promise<{
    totalStudents: string;
    coursesOffered: string;
    certifiedGraduates: string;
    successRate: string;
  }> {
    const response = await fetch("/api/public/stats");
    if (!response.ok) {
      throw new Error(`Failed to fetch academy stats: ${response.status}`);
    }

    const rawStats = await response.json();
    console.debug("Raw academy stats received:", rawStats);

    // Transform backend stats to frontend format
    const transformedStats = {
      totalStudents: rawStats.totalUsers?.toString() || "0",
      coursesOffered: rawStats.totalCourses?.toString() || "0",
      certifiedGraduates: rawStats.completedCertificates?.toString() || "0",
      successRate:
        rawStats.totalUsers > 0
          ? `${Math.round((rawStats.completedCertificates / rawStats.totalUsers) * 100)}%`
          : "0%",
    };

    console.debug("Transformed academy stats:", transformedStats);
    return transformedStats;
  }

  // Get course by slug for public viewing
  async getCourseBySlug(slug: string): Promise<Course> {
    return this.request<Course>(`/public/courses/${slug}`);
  }

  async verifyCertificate(
    serialNumber: string
  ): Promise<VerifyCertificateResponseDto> {
    const response = await fetch(
      `${this.baseURL}/certificates/public/verify/${serialNumber}`
    );
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.json();
  }

  async getPublicCourses(params: {
    page: number;
    limit: number;
    search?: string;
  }): Promise<{ courses: any[]; total: number; totalPages: number }> {
    const searchParams = new URLSearchParams({
      page: params.page.toString(),
      limit: params.limit.toString(),
      ...(params.search && { search: params.search }),
    });
    const response = await fetch(
      `${this.baseURL}/public/courses?${searchParams}`
    );
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.json();
  }
}

// Create and export default instances
export const apiClient = new ApiClient();
export const publicApiClient = new PublicApiClient();
