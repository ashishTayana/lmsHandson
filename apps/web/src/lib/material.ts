/**
 * Material type normalization and utilities for learner course experience
 * Handles case mismatches between API responses and UI expectations
 */

export type NormalizedMaterialType = 
  | 'video'
  | 'audio' 
  | 'pdf'
  | 'doc'
  | 'docx'
  | 'image'
  | 'youtube'
  | 'link'
  | 'html'
  | null;

/**
 * Normalize material type to consistent lowercase format
 * Handles case variations from different API endpoints
 */
export function normalizeMaterialType(input: string | null | undefined): NormalizedMaterialType {
  if (!input || typeof input !== 'string') {
    return null;
  }

  const normalized = input.toLowerCase().trim();

  switch (normalized) {
    case 'video':
    case 'mp4':
    case 'mov':
    case 'avi':
      return 'video';
      
    case 'audio':
    case 'mp3':
    case 'wav':
    case 'ogg':
      return 'audio';
      
    case 'pdf':
      return 'pdf';
      
    case 'doc':
      return 'doc';
      
    case 'docx':
    case 'document':
      return 'docx';
      
    case 'image':
    case 'img':
    case 'jpg':
    case 'jpeg':
    case 'png':
    case 'gif':
    case 'svg':
      return 'image';
      
    case 'youtube':
    case 'youtube_embed':
      return 'youtube';
      
    case 'link':
    case 'url':
      return 'link';
      
    case 'html':
    case 'embed':
      return 'html';
      
    default:
      console.warn('[material] Unknown material type:', input);
      return null;
  }
}

/**
 * Get human-readable display name for material type
 */
export function getMaterialTypeLabel(type: NormalizedMaterialType): string {
  switch (type) {
    case 'video': return 'Video';
    case 'audio': return 'Audio';
    case 'pdf': return 'PDF Document';
    case 'doc': return 'Document';
    case 'docx': return 'Word Document';
    case 'image': return 'Image';
    case 'youtube': return 'YouTube Video';
    case 'link': return 'External Link';
    case 'html': return 'Interactive Content';
    default: return 'Material';
  }
}

/**
 * Check if material type requires signed URL for secure access
 */
export function requiresSignedUrl(type: NormalizedMaterialType): boolean {
  return ['video', 'audio', 'pdf', 'doc', 'docx', 'image'].includes(type || '');
}

/**
 * Get appropriate file extension for material type
 */
export function getDefaultExtension(type: NormalizedMaterialType): string {
  switch (type) {
    case 'video': return '.mp4';
    case 'audio': return '.mp3';
    case 'pdf': return '.pdf';
    case 'doc': return '.doc';
    case 'docx': return '.docx';
    case 'image': return '.jpg';
    case 'html': return '.html';
    default: return '';
  }
}

/**
 * Check if two material types are equivalent (case-insensitive)
 */
export function isMaterialType(actual: string | null | undefined, expected: NormalizedMaterialType): boolean {
  return normalizeMaterialType(actual) === expected;
}

/**
 * Create a normalized material interface from API response
 */
export function createNormalizedMaterial(apiMaterial: any) {
  return {
    ...apiMaterial,
    normalizedType: normalizeMaterialType(apiMaterial.type),
  };
}