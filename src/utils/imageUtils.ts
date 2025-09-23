// Image utility functions to prevent placeholder.svg requests

// Cache for image validation
const imageCache = new Map<string, boolean>()
const failedImages = new Set<string>()

/**
 * Validates if an image URL is likely to work
 * @param url - Image URL to validate
 * @returns boolean indicating if URL is valid
 */
export const isValidImageUrl = (url: string | null | undefined): boolean => {
  if (!url || typeof url !== 'string' || url.trim() === '') {
    return false
  }

  // Check cache first
  if (imageCache.has(url)) {
    return imageCache.get(url)!
  }

  // Check if URL has failed before
  if (failedImages.has(url)) {
    imageCache.set(url, false)
    return false
  }

  // Check for placeholder.svg patterns
  if (url.includes('placeholder.svg')) {
    imageCache.set(url, false)
    failedImages.add(url)
    return false
  }

  // Check for common invalid patterns
  const invalidPatterns = [
    'data:image/svg+xml',
    'blob:',
    'javascript:',
    'about:blank'
  ]

  for (const pattern of invalidPatterns) {
    if (url.includes(pattern)) {
      imageCache.set(url, false)
      failedImages.add(url)
      return false
    }
  }

  // Assume valid for now
  imageCache.set(url, true)
  return true
}

/**
 * Gets the best image source, falling back to logo.png if needed
 * @param src - Original image source
 * @param fallback - Fallback image (default: /logo.png)
 * @returns Best image source to use
 */
export const getBestImageSrc = (
  src: string | null | undefined, 
  fallback: string = '/logo.png'
): string => {
  if (isValidImageUrl(src)) {
    return src!
  }
  return fallback
}

/**
 * Marks an image URL as failed to prevent future requests
 * @param url - Failed image URL
 */
export const markImageAsFailed = (url: string): void => {
  failedImages.add(url)
  imageCache.set(url, false)
}

/**
 * Preloads critical images to improve performance
 * @param urls - Array of image URLs to preload
 */
export const preloadImages = (urls: string[]): void => {
  urls.forEach(url => {
    if (isValidImageUrl(url)) {
      const img = new Image()
      img.onload = () => imageCache.set(url, true)
      img.onerror = () => markImageAsFailed(url)
      img.src = url
    }
  })
}

/**
 * Clears the image cache (useful for testing or memory management)
 */
export const clearImageCache = (): void => {
  imageCache.clear()
  failedImages.clear()
}

/**
 * Gets cache statistics for debugging
 */
export const getImageCacheStats = () => ({
  totalCached: imageCache.size,
  failedImages: failedImages.size,
  successfulImages: Array.from(imageCache.entries()).filter(([, isValid]) => isValid).length
})
