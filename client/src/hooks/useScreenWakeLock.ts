import { useEffect, useState } from 'react'

export function useScreenWakeLock() {
  const [wakeLockError, setWakeLockError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    let sentinel: WakeLockSentinel | null = null

    async function requestWakeLock() {
      if (!active || document.visibilityState !== 'visible') {
        return
      }

      if (!('wakeLock' in navigator)) {
        setWakeLockError('Screen sleep prevention is unavailable. Disable auto-lock in the kiosk settings.')
        return
      }

      try {
        const nextSentinel = await navigator.wakeLock.request('screen')
        if (!active) {
          await nextSentinel.release()
          return
        }

        sentinel = nextSentinel
        setWakeLockError(null)
        nextSentinel.addEventListener('release', () => {
          if (sentinel === nextSentinel) {
            sentinel = null
          }
        }, { once: true })
      } catch {
        if (active) {
          setWakeLockError('Keep this device awake in its kiosk settings while the camera is open.')
        }
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible' && !sentinel) {
        void requestWakeLock()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    void requestWakeLock()

    return () => {
      active = false
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      if (sentinel) {
        void sentinel.release()
        sentinel = null
      }
    }
  }, [])

  return wakeLockError
}
