import React, { useState, useCallback, useMemo } from 'react'
import { getBestImageSrc, markImageAsFailed } from '@/utils/imageUtils'

interface OptimizedImageProps {
  src?: string | null
  alt: string
  className?: string
  fallbackSrc?: string
  width?: number
  height?: number
  onError?: (e: React.SyntheticEvent<HTMLImageElement, Event>) => void
}

const OptimizedImage: React.FC<OptimizedImageProps> = ({
  src,
  alt,
  className = "",
  fallbackSrc = "/logo.png",
  width,
  height,
  onError
}) => {
  // Determine the best image source to use
  const imageSrc = useMemo(() => {
    return getBestImageSrc(src, fallbackSrc)
  }, [src, fallbackSrc])

  const [currentSrc, setCurrentSrc] = useState<string>(imageSrc)
  const [hasErrored, setHasErrored] = useState(false)

  const handleError = useCallback((e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    const failedSrc = e.currentTarget.src

    // Add failed URL to cache
    if (src && src !== fallbackSrc) {
      failedUrls.add(src)
    }

    // Only switch to fallback if we haven't already errored and we're not already using fallback
    if (!hasErrored && currentSrc !== fallbackSrc) {
      setHasErrored(true)
      setCurrentSrc(fallbackSrc)
      // Prevent further error events on this element
      e.currentTarget.onerror = null
    }

    if (onError) {
      onError(e)
    }
  }, [hasErrored, currentSrc, fallbackSrc, src, onError])

  return (
    <img
      src={currentSrc}
      alt={alt}
      className={className}
      width={width}
      height={height}
      onError={handleError}
      loading="lazy"
    />
  )
}

export default OptimizedImage
