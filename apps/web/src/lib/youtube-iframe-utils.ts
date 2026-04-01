/**
 * YouTube Iframe Sanitization and Validation Utilities
 * Provides secure handling of YouTube iframe embed codes
 */

import DOMPurify from 'dompurify'

export interface SanitizedIframe {
  isValid: boolean
  sanitizedHtml?: string
  originalSrc?: string
  videoId?: string
  error?: string
  attributes?: Record<string, string>
}

// Allowed iframe attributes for YouTube embeds
const ALLOWED_IFRAME_ATTRIBUTES = [
  'src',
  'width',
  'height',
  'title',
  'frameborder',
  'allowfullscreen',
  'allow',
  'loading',
  'style'  // Only for width/height styles
]

// YouTube domain patterns (including privacy-enhanced nocookie domains)
const YOUTUBE_EMBED_PATTERNS = [
  /^https:\/\/www\.youtube\.com\/embed\/[a-zA-Z0-9_-]{11}(\?.*)?$/,
  /^https:\/\/youtube\.com\/embed\/[a-zA-Z0-9_-]{11}(\?.*)?$/,
  /^https:\/\/www\.youtube-nocookie\.com\/embed\/[a-zA-Z0-9_-]{11}(\?.*)?$/,
  /^https:\/\/youtube-nocookie\.com\/embed\/[a-zA-Z0-9_-]{11}(\?.*)?$/,
]

/**
 * Extracts video ID from YouTube embed URL
 */
export function extractVideoIdFromEmbedUrl(embedUrl: string): string | null {
  const match = embedUrl.match(/\/embed\/([a-zA-Z0-9_-]{11})/)
  return match ? (match[1] ?? null) : null
}

/**
 * Validates if a URL is a legitimate YouTube embed URL
 */
export function isValidYouTubeEmbedUrl(url: string): boolean {
  return YOUTUBE_EMBED_PATTERNS.some(pattern => pattern.test(url))
}

/**
 * Sanitizes and validates YouTube iframe embed code
 */
export function sanitizeYouTubeIframe(iframeCode: string): SanitizedIframe {
  if (!iframeCode || typeof iframeCode !== 'string') {
    return {
      isValid: false,
      error: 'No iframe code provided'
    }
  }

  // Trim whitespace
  const trimmedCode = iframeCode.trim()

  // Check if it looks like an iframe tag
  if (!trimmedCode.toLowerCase().startsWith('<iframe') || !trimmedCode.toLowerCase().includes('</iframe>')) {
    return {
      isValid: false,
      error: 'Invalid iframe format. Please provide a complete iframe embed code.'
    }
  }

  try {
    // Create a temporary DOM element to parse the iframe
    const tempDiv = document.createElement('div')
    tempDiv.innerHTML = trimmedCode
    
    const iframeElement = tempDiv.querySelector('iframe')
    if (!iframeElement) {
      return {
        isValid: false,
        error: 'No iframe element found in the provided code'
      }
    }

    // Get the src attribute
    const src = iframeElement.getAttribute('src')
    if (!src) {
      return {
        isValid: false,
        error: 'Iframe is missing src attribute'
      }
    }

    // Validate YouTube embed URL
    if (!isValidYouTubeEmbedUrl(src)) {
      return {
        isValid: false,
        error: 'Invalid YouTube embed URL. Please use official YouTube embed URLs only (youtube.com/embed/* or youtube-nocookie.com/embed/*).'
      }
    }

    // Extract video ID
    const videoId = extractVideoIdFromEmbedUrl(src)
    if (!videoId) {
      return {
        isValid: false,
        error: 'Could not extract video ID from YouTube URL'
      }
    }

    // Collect safe attributes
    const safeAttributes: Record<string, string> = {}
    for (const attr of ALLOWED_IFRAME_ATTRIBUTES) {
      const value = iframeElement.getAttribute(attr)
      if (value !== null) {
        // Additional validation for specific attributes
        if (attr === 'src') {
          safeAttributes[attr] = src // Already validated above
        } else if (attr === 'style') {
          // Only allow width/height styles for security
          const cleanStyle = value.replace(/[^width:height;0-9px%\s]/g, '')
          if (cleanStyle) {
            safeAttributes[attr] = cleanStyle
          }
        } else if (attr === 'allow') {
          // Sanitize the allow attribute to only include safe permissions
          const safePermissions = value.split(';')
            .map(p => p.trim())
            .filter(p => /^(accelerometer|autoplay|clipboard-write|encrypted-media|gyroscope|picture-in-picture|web-share)(\s.*)?$/.test(p))
            .join('; ')
          if (safePermissions) {
            safeAttributes[attr] = safePermissions
          }
        } else {
          safeAttributes[attr] = value
        }
      }
    }

    // Build sanitized iframe HTML
    const attributeString = Object.entries(safeAttributes)
      .map(([key, value]) => `${key}="${value.replace(/"/g, '&quot;')}"`)
      .join(' ')

    const sanitizedHtml = `<iframe ${attributeString}></iframe>`

    // Final sanitization with DOMPurify
    const finalSanitized = DOMPurify.sanitize(sanitizedHtml, {
      ALLOWED_TAGS: ['iframe'],
      ALLOWED_ATTR: ALLOWED_IFRAME_ATTRIBUTES,
      KEEP_CONTENT: false
    })

    // Verify DOMPurify didn't remove the iframe
    if (!finalSanitized.includes('<iframe')) {
      return {
        isValid: false,
        error: 'Iframe failed final security validation'
      }
    }

    return {
      isValid: true,
      sanitizedHtml: finalSanitized,
      originalSrc: src,
      videoId,
      attributes: safeAttributes
    }

  } catch (error) {
    return {
      isValid: false,
      error: 'Failed to parse iframe code. Please check the format.'
    }
  }
}

/**
 * Generates a preview-safe iframe with responsive wrapper
 */
export function generateResponsiveYouTubeIframe(sanitizedResult: SanitizedIframe, className: string = ''): string {
  if (!sanitizedResult.isValid || !sanitizedResult.sanitizedHtml) {
    return ''
  }

  // Add responsive attributes
  const updatedIframe = sanitizedResult.sanitizedHtml.replace(
    '<iframe',
    '<iframe class="w-full h-full" frameborder="0" allowfullscreen'
  )

  return `<div class="relative aspect-video bg-gray-900 rounded-lg overflow-hidden ${className}">${updatedIframe}</div>`
}

/**
 * Validates iframe code format without full sanitization (for quick validation)
 */
export function quickValidateYouTubeIframe(iframeCode: string): { isValid: boolean; error?: string } {
  if (!iframeCode || typeof iframeCode !== 'string') {
    return { isValid: false, error: 'No iframe code provided' }
  }

  const trimmed = iframeCode.trim()
  
  if (!trimmed.toLowerCase().startsWith('<iframe')) {
    return { isValid: false, error: 'Must start with <iframe tag' }
  }

  if (!trimmed.toLowerCase().includes('</iframe>')) {
    return { isValid: false, error: 'Must include closing </iframe> tag' }
  }

  if (!trimmed.includes('youtube.com/embed/') && !trimmed.includes('youtube-nocookie.com/embed/')) {
    return { isValid: false, error: 'Must contain YouTube embed URL (youtube.com/embed/* or youtube-nocookie.com/embed/*)' }
  }

  return { isValid: true }
}

/**
 * Example usage instructions
 */
export const IFRAME_EXAMPLE = `<iframe width="560" height="315" src="https://www.youtube.com/embed/dQw4w9WgXcQ" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`

export const IFRAME_INSTRUCTIONS = `Paste your YouTube iframe embed code here. To get the embed code:
1. Go to your YouTube video
2. Click "Share" below the video
3. Click "Embed"
4. Copy the entire iframe code

Note: Both youtube.com and youtube-nocookie.com (privacy-enhanced) embeds are supported.`