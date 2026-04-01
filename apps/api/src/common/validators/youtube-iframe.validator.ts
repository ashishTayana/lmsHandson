/**
 * Server-Side YouTube Iframe Validation Utility
 * Provides secure iframe validation and sanitization for YouTube embeds
 * 
 * SECURITY CRITICAL: This prevents stored XSS vulnerabilities
 */

import { Injectable, BadRequestException } from '@nestjs/common'

export interface ValidatedYouTubeEmbed {
  isValid: boolean
  sanitizedSrc?: string
  videoId?: string
  embedUrl?: string
  error?: string
}

// Allowed YouTube domains (including privacy-enhanced)
const ALLOWED_YOUTUBE_DOMAINS = [
  'www.youtube.com',
  'youtube.com', 
  'www.youtube-nocookie.com',
  'youtube-nocookie.com'
]

// YouTube embed URL patterns (including nocookie domains)
const YOUTUBE_EMBED_PATTERNS = [
  /^https:\/\/www\.youtube\.com\/embed\/[a-zA-Z0-9_-]{11}(\?[a-zA-Z0-9=&_-]*)?$/,
  /^https:\/\/youtube\.com\/embed\/[a-zA-Z0-9_-]{11}(\?[a-zA-Z0-9=&_-]*)?$/,
  /^https:\/\/www\.youtube-nocookie\.com\/embed\/[a-zA-Z0-9_-]{11}(\?[a-zA-Z0-9=&_-]*)?$/,
  /^https:\/\/youtube-nocookie\.com\/embed\/[a-zA-Z0-9_-]{11}(\?[a-zA-Z0-9=&_-]*)?$/
]

// Safe iframe attributes (whitelist only)
const SAFE_IFRAME_ATTRIBUTES = new Set([
  'src', 'width', 'height', 'title', 'frameborder', 'allowfullscreen', 'allow'
])

// Safe allow permissions for iframe
const SAFE_ALLOW_PERMISSIONS = new Set([
  'accelerometer', 'autoplay', 'clipboard-write', 'encrypted-media', 
  'gyroscope', 'picture-in-picture', 'web-share'
])

@Injectable()
export class YouTubeIframeValidator {

  /**
   * Validates and sanitizes YouTube iframe embed code
   * Returns sanitized source URL or throws validation error
   */
  validateAndSanitize(iframeCode: string): ValidatedYouTubeEmbed {
    if (!iframeCode || typeof iframeCode !== 'string') {
      return {
        isValid: false,
        error: 'YouTube iframe code is required'
      }
    }

    const trimmedCode = iframeCode.trim()

    // Basic iframe format validation
    if (!this.isValidIframeFormat(trimmedCode)) {
      return {
        isValid: false,
        error: 'Invalid iframe format. Please provide a complete YouTube iframe embed code.'
      }
    }

    try {
      // Parse iframe to extract attributes
      const iframeData = this.parseIframeAttributes(trimmedCode)
      
      if (!iframeData.src) {
        return {
          isValid: false,
          error: 'Iframe missing src attribute'
        }
      }

      // Validate YouTube embed URL
      const embedValidation = this.validateEmbedUrl(iframeData.src)
      if (!embedValidation.isValid) {
        return embedValidation
      }

      // Extract video ID for verification
      const videoId = this.extractVideoId(iframeData.src)
      if (!videoId) {
        return {
          isValid: false,
          error: 'Could not extract video ID from YouTube URL'
        }
      }

      // Return validated and sanitized data
      return {
        isValid: true,
        sanitizedSrc: iframeData.src,
        videoId,
        embedUrl: iframeData.src
      }

    } catch (error) {
      return {
        isValid: false,
        error: 'Failed to parse iframe code. Please check the format.'
      }
    }
  }

  /**
   * Validates iframe HTML format
   */
  private isValidIframeFormat(code: string): boolean {
    const lowerCode = code.toLowerCase()
    return lowerCode.includes('<iframe') && 
           lowerCode.includes('</iframe>') &&
           lowerCode.includes('src=')
  }

  /**
   * Parses iframe attributes using regex (server-safe parsing)
   */
  private parseIframeAttributes(iframeCode: string): Record<string, string> {
    const attributes: Record<string, string> = {}
    
    // Extract src attribute specifically
    const srcMatch = iframeCode.match(/src\s*=\s*["']([^"']+)["']/i)
    if (srcMatch && srcMatch[1]) {
      attributes.src = srcMatch[1]
    }

    // Extract other safe attributes
    SAFE_IFRAME_ATTRIBUTES.forEach(attr => {
      if (attr === 'src') return // Already handled above
      
      const regex = new RegExp(`${attr}\\s*=\\s*["']([^"']+)["']`, 'i')
      const match = iframeCode.match(regex)
      if (match && match[1]) {
        if (attr === 'allow') {
          // Sanitize allow attribute
          attributes[attr] = this.sanitizeAllowAttribute(match[1])
        } else {
          attributes[attr] = match[1]
        }
      }
    })

    return attributes
  }

  /**
   * Validates YouTube embed URL against whitelist patterns
   */
  private validateEmbedUrl(url: string): ValidatedYouTubeEmbed {
    if (!url || typeof url !== 'string') {
      return {
        isValid: false,
        error: 'Invalid embed URL'
      }
    }

    // Check against allowed patterns
    const isValidPattern = YOUTUBE_EMBED_PATTERNS.some(pattern => pattern.test(url))
    
    if (!isValidPattern) {
      return {
        isValid: false,
        error: 'Invalid YouTube embed URL. Only official YouTube embed URLs are allowed (youtube.com/embed/* and youtube-nocookie.com/embed/*)'
      }
    }

    // Additional protocol and domain validation
    try {
      const urlObj = new URL(url)
      
      if (urlObj.protocol !== 'https:') {
        return {
          isValid: false,
          error: 'Only HTTPS YouTube embed URLs are allowed'
        }
      }

      if (!ALLOWED_YOUTUBE_DOMAINS.includes(urlObj.hostname)) {
        return {
          isValid: false,
          error: 'Only official YouTube domains are allowed'
        }
      }

      return { isValid: true }
      
    } catch {
      return {
        isValid: false,
        error: 'Invalid URL format'
      }
    }
  }

  /**
   * Extracts YouTube video ID from embed URL
   */
  private extractVideoId(embedUrl: string): string | null {
    const match = embedUrl.match(/\/embed\/([a-zA-Z0-9_-]{11})/)
    return match ? match[1] : null
  }

  /**
   * Sanitizes the allow attribute to only include safe permissions
   */
  private sanitizeAllowAttribute(allowValue: string): string {
    const permissions = allowValue.split(';')
      .map(p => p.trim())
      .filter(p => {
        const permission = p.split(' ')[0]
        return permission && SAFE_ALLOW_PERMISSIONS.has(permission)
      })
    
    return permissions.join('; ')
  }

  /**
   * Creates a canonical YouTube embed URL with safe parameters
   */
  generateCanonicalEmbedUrl(videoId: string, useNoCookie: boolean = false): string {
    const domain = useNoCookie ? 'www.youtube-nocookie.com' : 'www.youtube.com'
    return `https://${domain}/embed/${videoId}`
  }

  /**
   * Throws BadRequestException with validation error
   * Use this in controllers for consistent error handling
   */
  throwValidationError(result: ValidatedYouTubeEmbed): never {
    throw new BadRequestException({
      message: 'YouTube iframe validation failed',
      error: result.error,
      statusCode: 400
    })
  }
}