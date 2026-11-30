import { useEffect, useRef, useState } from 'react'

function getCameraAccessError(error: unknown) {
  const name = error instanceof DOMException ? error.name : ''

  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Camera permission is blocked. Allow camera access for this site in your browser settings, then try again.'
  }

  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No camera was found. Connect a camera or choose a photo instead.'
  }

  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'The camera is already in use or unavailable. Close other apps using it, then try again.'
  }

  if (name === 'OverconstrainedError') {
    return 'This camera cannot use the requested settings. Try another camera or choose a photo instead.'
  }

  return 'Could not start the camera. Check your camera connection and browser permissions, or choose a photo instead.'
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    let currentStream: MediaStream | null = null

    async function openCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('This browser cannot access a camera. Choose a photo instead.')
        return
      }

      try {
        currentStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        })

        if (active) {
          setStream(currentStream)
          setError(null)
        } else {
          currentStream.getTracks().forEach((track) => track.stop())
        }
      } catch (reason) {
        if (active) {
          setError(getCameraAccessError(reason))
        }
      }
    }

    void openCamera()

    return () => {
      active = false
      currentStream?.getTracks().forEach((track) => track.stop())
    }
  }, [attempt])

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream
      if (stream) {
        void videoRef.current.play().catch(() => {
          setError('The camera preview could not start. Check your camera permission or choose a photo.')
        })
      }
    }
  }, [stream])

  return {
    videoRef,
    hasCamera: stream !== null,
    error,
    retry: () => {
      setError(null)
      setStream(null)
      setAttempt((value) => value + 1)
    },
  }
}
