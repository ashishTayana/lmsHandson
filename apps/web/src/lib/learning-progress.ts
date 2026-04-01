/**
 * Learning progress utilities for client-side progress derivation and tracking
 * Handles local storage persistence and fallback calculations when server data is empty
 */

import type { Curriculum, Material } from '@/lib/api-client';

const STORAGE_PREFIX = 'orion:progress';

/**
 * Generate storage key for material completion
 */
function getMaterialKey(userId: string, courseId: string, materialId: string): string {
  return `${STORAGE_PREFIX}:${userId}:${courseId}:${materialId}`;
}

/**
 * Generate storage key for last accessed material
 */
export function getLastMaterialKey(userId: string, courseId: string): string {
  return `orion:lastMaterial:${courseId}`;
}

/**
 * Mark a material as completed locally
 */
export function markMaterialCompletedLocally(
  userId: string, 
  courseId: string, 
  materialId: string
): void {
  try {
    const key = getMaterialKey(userId, courseId, materialId);
    localStorage.setItem(key, JSON.stringify({
      completed: true,
      completedAt: new Date().toISOString(),
      userId,
      courseId,
      materialId
    }));
    
    console.debug('[progress] Marked material completed locally:', { userId, courseId, materialId });
  } catch (error) {
    console.warn('[progress] Failed to save completion to localStorage:', error);
  }
}

/**
 * Check if a material is completed locally
 */
export function isMaterialCompletedLocally(
  userId: string, 
  courseId: string, 
  materialId: string
): boolean {
  try {
    const key = getMaterialKey(userId, courseId, materialId);
    const stored = localStorage.getItem(key);
    if (!stored) return false;
    
    const data = JSON.parse(stored);
    return data.completed === true;
  } catch (error) {
    console.warn('[progress] Failed to read completion from localStorage:', error);
    return false;
  }
}

/**
 * Set the last accessed material for continue learning functionality
 */
export function setLastAccessedMaterial(
  userId: string,
  courseId: string, 
  materialId: string
): void {
  try {
    const key = getLastMaterialKey(userId, courseId);
    localStorage.setItem(key, materialId);
    
    console.debug('[progress] Set last accessed material:', { userId, courseId, materialId });
  } catch (error) {
    console.warn('[progress] Failed to save last material to localStorage:', error);
  }
}

/**
 * Get the last accessed material ID
 */
export function getLastAccessedMaterial(userId: string, courseId: string): string | null {
  try {
    const key = getLastMaterialKey(userId, courseId);
    return localStorage.getItem(key);
  } catch (error) {
    console.warn('[progress] Failed to read last material from localStorage:', error);
    return null;
  }
}

/**
 * Flatten all materials from curricula into a single ordered array
 */
export function flattenMaterials(curricula: Curriculum[]): Material[] {
  if (!Array.isArray(curricula)) return [];
  
  return curricula.flatMap(curriculum => 
    curriculum.sections?.flatMap(section => 
      section.materials || []
    ) || []
  );
}

/**
 * Find the first incomplete material in the course
 */
export function findFirstIncompleteMaterial(
  userId: string,
  courseId: string,
  curricula: Curriculum[]
): Material | null {
  const allMaterials = flattenMaterials(curricula);
  
  for (const material of allMaterials) {
    const isCompleted = isMaterialCompletedLocally(userId, courseId, material.id);
    if (!isCompleted) {
      return material;
    }
  }
  
  // All materials completed, return null
  return null;
}

/**
 * Derive progress statistics from curricula when server data is empty
 */
export function deriveProgressFromCurricula(
  userId: string,
  courseId: string,
  curricula: Curriculum[]
): {
  totalMaterials: number;
  completedMaterials: number;
  completionPct: number;
} {
  const allMaterials = flattenMaterials(curricula);
  const totalMaterials = allMaterials.length;
  
  if (totalMaterials === 0) {
    return { totalMaterials: 0, completedMaterials: 0, completionPct: 0 };
  }
  
  const completedMaterials = allMaterials.filter(material =>
    isMaterialCompletedLocally(userId, courseId, material.id)
  ).length;
  
  const completionPct = Math.round((completedMaterials / totalMaterials) * 100);
  
  console.debug('[progress] Derived progress:', {
    totalMaterials,
    completedMaterials,
    completionPct,
    courseId
  });
  
  return { totalMaterials, completedMaterials, completionPct };
}

/**
 * Get next material after current one in the flattened order
 */
export function getNextMaterial(
  currentMaterialId: string,
  curricula: Curriculum[]
): Material | null {
  const allMaterials = flattenMaterials(curricula);
  const currentIndex = allMaterials.findIndex(m => m.id === currentMaterialId);
  
  if (currentIndex === -1 || currentIndex === allMaterials.length - 1) {
    return null; // Not found or last material
  }
  
  return allMaterials[currentIndex + 1] || null;
}

/**
 * Get previous material before current one in the flattened order
 */
export function getPreviousMaterial(
  currentMaterialId: string,
  curricula: Curriculum[]
): Material | null {
  const allMaterials = flattenMaterials(curricula);
  const currentIndex = allMaterials.findIndex(m => m.id === currentMaterialId);
  
  if (currentIndex <= 0) {
    return null; // Not found or first material
  }
  
  return allMaterials[currentIndex - 1] || null;
}

/**
 * Clear all progress data for a course (useful for testing)
 */
export function clearCourseProgress(userId: string, courseId: string): void {
  try {
    const keysToRemove: string[] = [];
    
    // Find all keys for this user/course combination
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(`${STORAGE_PREFIX}:${userId}:${courseId}:`)) {
        keysToRemove.push(key);
      }
    }
    
    // Remove all found keys
    keysToRemove.forEach(key => localStorage.removeItem(key));
    
    // Also clear last material
    const lastMaterialKey = getLastMaterialKey(userId, courseId);
    localStorage.removeItem(lastMaterialKey);
    
    console.debug('[progress] Cleared course progress:', { userId, courseId, clearedKeys: keysToRemove.length });
  } catch (error) {
    console.warn('[progress] Failed to clear course progress:', error);
  }
}