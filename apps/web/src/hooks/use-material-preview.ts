'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { useAuth } from '@/contexts/msal-auth-provider';
import { apiClient } from '@/lib/api-client';

interface MaterialPreview {
  materialId: string;
  signedUrl: string;
  previewUrl?: string;
  expiresAt: Date;
  materialType: string;
  fileName: string;
  fileSize?: number;
  mimeType?: string;
  isSecure: boolean;
}

interface MaterialAnalytics {
  materialId: string;
  event: 'material_opened' | 'material_previewed' | 'material_downloaded' | 'material_completed';
  timestamp: Date;
  userId: string;
  sessionId: string;
  metadata?: {
    timeSpent?: number;
    scrollPercentage?: number;
    interactionCount?: number;
  };
}

interface UseMaterialPreviewReturn {
  previews: Map<string, MaterialPreview>;
  isLoading: boolean;
  error: string | null;
  getPreviewUrl: (materialId: string, materialType: string) => Promise<string | null>;
  preloadMaterial: (materialId: string, materialType: string) => Promise<void>;
  trackAnalytics: (analytics: Omit<MaterialAnalytics, 'timestamp' | 'userId' | 'sessionId'>) => void;
  clearCache: () => void;
  getCachedPreview: (materialId: string) => MaterialPreview | null;
}

/**
 * Hook for managing material previews with signed URLs and analytics tracking
 */
export function useMaterialPreview(): UseMaterialPreviewReturn {
  const [previews, setPreviews] = useState<Map<string, MaterialPreview>>(new Map());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { user } = useAuth();
  const loadingRef = useRef<Set<string>>(new Set());
  const sessionIdRef = useRef<string>(`session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`);

  /**
   * Generate signed URL for material preview
   */
  const getPreviewUrl = useCallback(async (materialId: string, materialType: string): Promise<string | null> => {
    if (!user) {
      setError('User not authenticated');
      return null;
    }

    // Check if already loading
    if (loadingRef.current.has(materialId)) {
      return null;
    }

    // Check cache first
    const cached = previews.get(materialId);
    if (cached && cached.expiresAt > new Date()) {
      // Track analytics for cached access
      trackAnalytics({
        materialId,
        event: 'material_opened',
        metadata: { interactionCount: 1 }
      });
      return cached.signedUrl;
    }

    loadingRef.current.add(materialId);
    setIsLoading(true);
    setError(null);

    try {
      const response = await apiClient.getMaterialSignedUrl(materialId);
      
      if (!response.signedUrl) {
        throw new Error('No signed URL received');
      }

      const preview: MaterialPreview = {
        materialId,
        signedUrl: response.signedUrl,
        previewUrl: response.signedUrl, // Use signedUrl as preview if no separate preview
        expiresAt: new Date(response.expiresAt || Date.now() + 3600000), // 1 hour default
        materialType: materialType.toLowerCase(),
        fileName: response.material?.fileName || 'Unknown',
        fileSize: response.material?.sizeBytes,
        mimeType: response.material?.contentType,
        isSecure: true
      };

      // Update cache
      setPreviews(prev => new Map(prev.set(materialId, preview)));

      // Track analytics for new access
      trackAnalytics({
        materialId,
        event: 'material_opened',
        metadata: { interactionCount: 1 }
      });

      return preview.signedUrl;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to get material preview';
      setError(errorMessage);
      console.error('[useMaterialPreview] Error getting preview URL:', err);
      return null;
    } finally {
      loadingRef.current.delete(materialId);
      setIsLoading(false);
    }
  }, [user, previews]);

  /**
   * Preload material for faster access
   */
  const preloadMaterial = useCallback(async (materialId: string, materialType: string): Promise<void> => {
    try {
      await getPreviewUrl(materialId, materialType);
    } catch (err) {
      console.warn(`[useMaterialPreview] Failed to preload material ${materialId}:`, err);
    }
  }, [getPreviewUrl]);

  /**
   * Track material analytics
   */
  const trackAnalytics = useCallback((analytics: Omit<MaterialAnalytics, 'timestamp' | 'userId' | 'sessionId'>) => {
    if (!user) return;

    const analyticsData: MaterialAnalytics = {
      ...analytics,
      timestamp: new Date(),
      userId: user.id,
      sessionId: sessionIdRef.current
    };

    // Send analytics to backend (fire-and-forget)
    try {
      // Note: You might want to implement a batch analytics API endpoint
      // For now, we'll just log the analytics
      console.log('[MaterialAnalytics]', analyticsData);
      
      // TODO: Implement actual analytics tracking
      // apiClient.trackMaterialAnalytics(analyticsData);
    } catch (err) {
      console.warn('[useMaterialPreview] Failed to track analytics:', err);
    }
  }, [user]);

  /**
   * Get cached preview if available and not expired
   */
  const getCachedPreview = useCallback((materialId: string): MaterialPreview | null => {
    const cached = previews.get(materialId);
    if (cached && cached.expiresAt > new Date()) {
      return cached;
    }
    return null;
  }, [previews]);

  /**
   * Clear preview cache
   */
  const clearCache = useCallback(() => {
    setPreviews(new Map());
    loadingRef.current.clear();
  }, []);

  // Cleanup expired previews
  useEffect(() => {
    const cleanupInterval = setInterval(() => {
      const now = new Date();
      setPreviews(prev => {
        const updated = new Map(prev);
        let hasExpired = false;

        for (const [materialId, preview] of updated.entries()) {
          if (preview.expiresAt <= now) {
            updated.delete(materialId);
            hasExpired = true;
          }
        }

        return hasExpired ? updated : prev;
      });
    }, 60000); // Check every minute

    return () => clearInterval(cleanupInterval);
  }, []);

  // Advanced analytics tracking for common events
  const trackMaterialPreview = useCallback((materialId: string) => {
    trackAnalytics({
      materialId,
      event: 'material_previewed',
      metadata: { interactionCount: 1 }
    });
  }, [trackAnalytics]);

  const trackMaterialCompletion = useCallback((materialId: string, timeSpent: number) => {
    trackAnalytics({
      materialId,
      event: 'material_completed',
      metadata: { timeSpent, interactionCount: 1 }
    });
  }, [trackAnalytics]);

  // Expose additional tracking methods
  const enhancedReturn = {
    previews,
    isLoading,
    error,
    getPreviewUrl,
    preloadMaterial,
    trackAnalytics,
    clearCache,
    getCachedPreview,
    // Enhanced analytics methods
    trackMaterialPreview,
    trackMaterialCompletion,
    // Cache management
    cacheSize: previews.size,
    hasCache: previews.size > 0
  };

  return enhancedReturn;
}