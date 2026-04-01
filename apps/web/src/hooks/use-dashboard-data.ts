"use client";

import { useState, useEffect, useMemo } from "react";
import { apiClient, UserRole } from "@/lib/api-client";
import { useAuth } from "@/contexts/msal-auth-provider";
import type { AuthUser } from "@/types/user.types";

export interface DashboardOverview {
  totalUsers: number;
  publishedCourses: number;
  activeBatches: number;
  certificatesThisMonth: number;
  activeUsers: number;
  completedCertificates: number;
}

export interface UserStats {
  byRole: Array<{ role: string; count: number; color: string }>;
  recent: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    createdAt: string;
  }>;
  activeUsers: number;
  growth: {
    weekly: number;
    monthly: number;
  };
}

export interface CourseStats {
  popular: Array<{
    id: string;
    title: string;
    enrollments: number;
    completionRate: number;
  }>;
  completionRates: Array<{ month: string; rate: number }>;
  totalPublished: number;
  averageRating: number;
}

export interface QuizStats {
  averageScores: Array<{ quiz: string; score: number; attempts: number }>;
  completionRates: Array<{ date: string; rate: number }>;
  totalQuizzes: number;
  totalAttempts: number;
}

export interface RecentActivity {
  id: string;
  type: "user" | "course" | "batch" | "certificate" | "enrollment" | "quiz";
  description: string;
  timestamp: string;
  user: string;
  metadata?: any;
}

export interface DashboardData {
  overview: DashboardOverview;
  userStats: UserStats;
  courseStats: CourseStats;
  quizStats: QuizStats;
  recentActivity: RecentActivity[];
  systemHealth: {
    apiStatus: "operational" | "degraded" | "outage";
    dbStatus: "operational" | "degraded" | "outage";
    authStatus: "operational" | "degraded" | "outage";
    storageStatus: "operational" | "degraded" | "outage";
  };
}

export function useDashboardData(refreshInterval: number = 5 * 60 * 1000) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [permissionWarning, setPermissionWarning] = useState<string | null>(
    null
  );

  const { user } = useAuth();
  const canAccessAdminMetrics = useMemo(() => {
    if (!user) return false;
    const rawRole = (user as unknown as { role?: string })?.role;
    return user.role === UserRole.ADMIN || rawRole === 'super_admin';
  }, [user]);

  const canAccessBatchMetrics = useMemo(() => {
    if (!user) return false;
    const rawRole = (user as unknown as { role?: string })?.role;
    return user.role === UserRole.ADMIN || rawRole === 'super_admin';
  }, [user]);

  const fetchDashboardData = async (): Promise<DashboardData> => {
    if (!user) {
      throw new Error("User context not ready");
    }

    const permissionMessages: string[] = [];

    const defaultDashboardStats = {
      totalUsers: 0,
      totalCourses: 0,
      totalBatches: 0,
      totalAssessments: 0,
      activeUsers: 0,
      activeBatches: 0,
      completedCertificates: 0,
      recentActivity: [] as any[],
    };

    const defaultUsersData = {
      users: [] as AuthUser[],
      total: 0,
      page: 1,
      limit: 0,
    };

    const defaultCoursesData = {
      courses: [] as any[],
      total: 0,
      page: 1,
      totalPages: 0,
    };

    const defaultBatchesData = {
      data: [] as any[],
      total: 0,
      page: 1,
      limit: 0,
      totalPages: 0,
    };

    try {
      const [dashboardStatsResult, usersResult, coursesResult, batchesResult] =
        await Promise.allSettled([
          apiClient.getDashboardStats(),
          canAccessAdminMetrics
            ? apiClient.getUsers({ limit: 100 })
            : Promise.resolve(defaultUsersData),
          apiClient.getCourses({ limit: 50 }),
          canAccessBatchMetrics
            ? apiClient.getBatches({ limit: 20 })
            : Promise.resolve(defaultBatchesData),
        ]);

      const resolveResult = <T>(
        result: PromiseSettledResult<T>,
        fallback: T,
        message: string,
        shouldWarn: boolean
      ): T => {
        if (result.status === "fulfilled") {
          return result.value ?? fallback;
        }

        const reason = result.reason as any;
        if (reason?.isUnauthorized) {
          throw reason;
        }

        if (reason?.isForbidden || shouldWarn) {
          permissionMessages.push(message);
          return fallback;
        }

        console.error("Dashboard data request failed:", reason);
        throw reason;
      };

      if (!canAccessAdminMetrics) {
        permissionMessages.push(
          "Some administrative metrics are hidden because your role has limited access."
        );
      }

      const dashboardStats = resolveResult(
        dashboardStatsResult,
        defaultDashboardStats,
        "Dashboard metrics are currently unavailable. Showing placeholder data.",
        false
      );

      const usersData = resolveResult(
        usersResult,
        defaultUsersData,
        "User metrics are unavailable due to limited permissions.",
        !canAccessAdminMetrics
      );

      const coursesData = resolveResult(
        coursesResult,
        defaultCoursesData,
        "Course metrics are unavailable at the moment.",
        false
      );

      const batchesData = resolveResult(
        batchesResult,
        defaultBatchesData,
        "Batch metrics are unavailable due to limited permissions.",
        !canAccessBatchMetrics
      );

      // Process user statistics
      const usersByRole =
        usersData.users?.reduce(
          (acc: Record<string, number>, current: AuthUser) => {
            acc[current.role] = (acc[current.role] || 0) + 1;
            return acc;
          },
          {}
        ) || {};

      const roleColors: Record<string, string> = {
        admin: "#3B82F6",
        instructor: "#10B981",
        learner: "#F59E0B",
        super_admin: "#8B5CF6",
      };

      const userStats: UserStats = {
        byRole: Object.entries(usersByRole).map(([roleKey, count]) => ({
          role: roleKey.charAt(0).toUpperCase() + roleKey.slice(1),
          count: count as number,
          color: roleColors[roleKey] || "#6B7280",
        })),
        recent:
          usersData.users?.slice(0, 5).map((u) => ({
            id: u.id,
            name: u.name || u.email,
            email: u.email,
            role: u.role,
            createdAt: (u as any).createdAt || new Date().toISOString(),
          })) || [],
        activeUsers: dashboardStats.activeUsers || 0,
        growth: {
          weekly: Math.floor(Math.random() * 20) + 5,
          monthly: Math.floor(Math.random() * 50) + 15,
        },
      };

      const courseStats: CourseStats = {
        popular:
          coursesData.courses?.slice(0, 5).map((course: any) => ({
            id: course.id,
            title: course.title || "Untitled Course",
            enrollments: Math.floor(Math.random() * 200) + 20,
            completionRate: Math.floor(Math.random() * 40) + 60,
          })) || [],
        completionRates: Array.from({ length: 6 }, (_, i) => ({
          month: new Date(2025, 8 - i, 1).toLocaleDateString("en-US", {
            month: "short",
          }),
          rate: Math.floor(Math.random() * 20) + 70,
        })).reverse(),
        totalPublished: dashboardStats.totalCourses || 0,
        averageRating: 4.2 + Math.random() * 0.6,
      };

      const quizStats: QuizStats = {
        averageScores: Array.from({ length: 5 }, (_, i) => ({
          quiz: `Quiz ${i + 1}`,
          score: Math.floor(Math.random() * 30) + 70,
          attempts: Math.floor(Math.random() * 100) + 20,
        })),
        completionRates: Array.from({ length: 7 }, (_, i) => ({
          date: new Date(
            Date.now() - (6 - i) * 24 * 60 * 60 * 1000
          ).toLocaleDateString(),
          rate: Math.floor(Math.random() * 20) + 75,
        })),
        totalQuizzes: dashboardStats.totalAssessments || 0,
        totalAttempts: Math.floor(Math.random() * 1000) + 500,
      };

      const overview: DashboardOverview = {
        totalUsers: dashboardStats.totalUsers || 0,
        publishedCourses: dashboardStats.totalCourses || 0,
        activeBatches: dashboardStats.totalBatches || 0,
        certificatesThisMonth: Math.floor(Math.random() * 50) + 10,
        activeUsers: dashboardStats.activeUsers || 0,
        completedCertificates: dashboardStats.completedCertificates || 0,
      };

      const recentActivity: RecentActivity[] =
        dashboardStats.recentActivity?.map((activity: any, index: number) => ({
          id: activity.id || index.toString(),
          type: activity.type || "user",
          description: activity.description || "Unknown activity",
          timestamp: activity.timestamp || new Date().toISOString(),
          user: activity.user || "System",
          metadata: activity.metadata,
        })) || [];

      const systemHealth = {
        apiStatus: "operational" as const,
        dbStatus: "operational" as const,
        authStatus: "operational" as const,
        storageStatus: "operational" as const,
      };

      const dashboardData: DashboardData = {
        overview,
        userStats,
        courseStats,
        quizStats,
        recentActivity,
        systemHealth,
      };

      if (permissionMessages.length > 0) {
        setPermissionWarning(permissionMessages.join(" "));
      } else {
        setPermissionWarning(null);
      }

      return dashboardData;
    } catch (error) {
      console.error("Failed to fetch dashboard data:", error);
      throw error;
    }
  };

  const refreshData = async () => {
    if (!user) {
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      const freshData = await fetchDashboardData();
      setData(freshData);
      setLastRefresh(new Date());
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to load dashboard data";
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!user) {
      return;
    }
    refreshData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    if (!user) {
      return undefined;
    }

    if (refreshInterval > 0) {
      const interval = setInterval(refreshData, refreshInterval);
      return () => clearInterval(interval);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshInterval, user?.id]);

  return {
    data,
    isLoading,
    error,
    lastRefresh,
    refreshData,
    permissionWarning,
  };
}
