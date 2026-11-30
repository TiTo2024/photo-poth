import { useEffect, useRef, useState } from 'react'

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
      } catch {
        if (active) {
          setError('Camera access is unavailable. Check your camera permission or choose a photo.')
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
