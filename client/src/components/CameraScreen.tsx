import { useRef, useState, type ChangeEvent } from 'react'
import { useCamera } from '../hooks/useCamera'
import { useScreenWakeLock } from '../hooks/useScreenWakeLock'
import { SonyWordmark } from './SonyWordmark'

interface CameraScreenProps {
  onCapture: (photo: Blob) => void
  onBack: () => void
}

function captureVideo(video: HTMLVideoElement): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  const context = canvas.getContext('2d')

  if (!context || canvas.width === 0 || canvas.height === 0) {
    return Promise.reject(new Error('The camera is not ready yet. Please try again.'))
  }

  context.drawImage(video, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) => {
    canvas.toBlob((photo) => {
      if (photo) {
        resolve(photo)
      } else {
        reject(new Error('Your photo could not be captured. Please try again.'))
      }
    }, 'image/jpeg', 0.94)
  })
}

export function CameraScreen({ onCapture, onBack }: CameraScreenProps) {
  const { videoRef, hasCamera, error, retry } = useCamera()
  const wakeLockError = useScreenWakeLock()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [isCapturing, setIsCapturing] = useState(false)
  const [captureError, setCaptureError] = useState<string | null>(null)

  async function takePhoto() {
    const video = videoRef.current
    if (!video || !hasCamera || isCapturing) {
      return
    }

    setIsCapturing(true)
    setCaptureError(null)

    try {
      for (let count = 3; count > 0; count -= 1) {
        setCountdown(count)
        await new Promise((resolve) => window.setTimeout(resolve, 1000))
      }

      setCountdown(null)
      onCapture(await captureVideo(video))
    } catch (reason) {
      setCountdown(null)
      setCaptureError(reason instanceof Error ? reason.message : 'The photo could not be captured.')
    } finally {
      setIsCapturing(false)
    }
  }

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const photo = input.files?.[0]
    input.value = ''
    if (photo) {
      onCapture(photo)
    }
  }

  return (
    <main className="camera-screen">
      <div className="camera-portrait-frame">
        <video
          ref={videoRef}
          className={`camera-feed${hasCamera ? ' is-live' : ''}`}
          autoPlay
          muted
          playsInline
          aria-label="Live camera preview"
        />
        {!hasCamera && <div className="camera-placeholder" aria-hidden="true" />}
        <div className="camera-vignette" aria-hidden="true" />
      </div>

      <header className="camera-header">
        <button className="icon-button camera-back" onClick={onBack} type="button" aria-label="Return to welcome screen">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="m15 18-6-6 6-6" stroke="currentColor" strokeWidth="1.7" />
          </svg>
        </button>
        <div className="camera-brand">
          <SonyWordmark reversed className="sony-logo sony-logo-light" />
          <span>FOR THE MUSIC</span>
        </div>
        <span className="camera-step"><i /> {hasCamera ? 'CAMERA READY' : 'CAMERA UNAVAILABLE'}</span>
      </header>

      {wakeLockError && (
        <p className="wake-lock-warning" role="status">
          {wakeLockError}
        </p>
      )}

      <div className="viewfinder" aria-hidden="true">
        <span className="viewfinder-corner corner-tl" />
        <span className="viewfinder-corner corner-tr" />
        <span className="viewfinder-corner corner-bl" />
        <span className="viewfinder-corner corner-br" />
      </div>

      {countdown !== null && (
        <div key={countdown} className="countdown" aria-live="assertive">
          {countdown}
        </div>
      )}

      {!hasCamera && (
        <div className="camera-message" role="status">
          <span className="camera-message-icon">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 8.5h3l1.5-2h7L17 8.5h3v10H4v-10Z" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="12" cy="13.5" r="3" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </span>
          <p>{error ?? 'Connecting to the camera…'}</p>
          {error && <button className="button button-outline" onClick={retry} type="button">Try camera again</button>}
        </div>
      )}

      <footer className="camera-controls">
        <div className="camera-side-action">
          <button className="text-button" onClick={() => fileInputRef.current?.click()} type="button">
            Choose a photo
          </button>
          <input
            ref={fileInputRef}
            className="visually-hidden"
            type="file"
            accept="image/*"
            capture="user"
            onChange={chooseFile}
            aria-label="Choose a photo"
          />
        </div>
        <button
          className="shutter-button"
          onClick={() => void takePhoto()}
          disabled={!hasCamera || isCapturing}
          type="button"
          aria-label="Take photo"
        >
          <span className="shutter-ring"><span /></span>
        </button>
        <div className="camera-side-action camera-instruction">
          <p>{captureError ?? (hasCamera ? 'Find your light. We’ll take it from here.' : 'Stand in front of the camera')}</p>
          <span>3 SECOND COUNTDOWN</span>
        </div>
      </footer>
    </main>
  )
}
