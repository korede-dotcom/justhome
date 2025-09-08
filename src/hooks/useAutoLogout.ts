"use client"

import { useEffect, useRef, useCallback } from 'react'
import { toast } from 'sonner'

interface UseAutoLogoutOptions {
  timeout?: number // Timeout in milliseconds (default: 30 minutes)
  warningTime?: number // Warning time before logout in milliseconds (default: 5 minutes)
  onLogout: () => void // Callback function to handle logout
  onWarning?: () => void // Optional callback for warning
}

export const useAutoLogout = ({
  timeout = 30 * 60 * 1000, // 30 minutes default
  warningTime = 5 * 60 * 1000, // 5 minutes warning default
  onLogout,
  onWarning
}: UseAutoLogoutOptions) => {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)
  const warningTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const lastActivityRef = useRef<number>(Date.now())
  const warningShownRef = useRef<boolean>(false)

  // Clear all timeouts
  const clearTimeouts = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
    if (warningTimeoutRef.current) {
      clearTimeout(warningTimeoutRef.current)
      warningTimeoutRef.current = null
    }
  }, [])

  // Reset the activity timer
  const resetTimer = useCallback(() => {
    clearTimeouts()
    lastActivityRef.current = Date.now()
    warningShownRef.current = false

    // Set warning timeout
    warningTimeoutRef.current = setTimeout(() => {
      if (!warningShownRef.current) {
        warningShownRef.current = true
        const remainingTime = Math.ceil(warningTime / 60000) // Convert to minutes
        
        toast.warning(
          `You will be logged out in ${remainingTime} minutes due to inactivity. Move your mouse or click anywhere to stay logged in.`,
          {
            duration: warningTime,
            action: {
              label: 'Stay Logged In',
              onClick: () => {
                resetTimer()
                toast.success('Session extended successfully!')
              }
            }
          }
        )

        if (onWarning) {
          onWarning()
        }
      }
    }, timeout - warningTime)

    // Set logout timeout
    timeoutRef.current = setTimeout(() => {
      console.log('🔒 Auto-logout triggered due to inactivity')
      toast.error('You have been logged out due to inactivity')
      onLogout()
    }, timeout)
  }, [timeout, warningTime, onLogout, onWarning, clearTimeouts])

  // Activity event handler
  const handleActivity = useCallback(() => {
    const now = Date.now()
    const timeSinceLastActivity = now - lastActivityRef.current

    // Only reset timer if enough time has passed to avoid excessive resets
    if (timeSinceLastActivity > 1000) { // 1 second threshold
      resetTimer()
    }
  }, [resetTimer])

  // Initialize and setup event listeners
  useEffect(() => {
    // List of events to track for user activity
    const events = [
      'mousedown',
      'mousemove', 
      'keypress',
      'scroll',
      'touchstart',
      'click',
      'focus',
      'blur'
    ]

    // Add event listeners
    events.forEach(event => {
      document.addEventListener(event, handleActivity, true)
    })

    // Start the timer
    resetTimer()

    // Cleanup function
    return () => {
      events.forEach(event => {
        document.removeEventListener(event, handleActivity, true)
      })
      clearTimeouts()
    }
  }, [handleActivity, resetTimer, clearTimeouts])

  // Return utility functions
  return {
    resetTimer,
    clearTimeouts,
    getLastActivity: () => lastActivityRef.current,
    getRemainingTime: () => {
      const elapsed = Date.now() - lastActivityRef.current
      return Math.max(0, timeout - elapsed)
    },
    isWarningShown: () => warningShownRef.current
  }
}

export default useAutoLogout
