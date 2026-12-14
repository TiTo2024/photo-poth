import { useEffect, useState } from 'react'
import { aiProviderMode, transformPhoto } from '../services/aiImageService'
import { SonyWordmark } from './SonyWordmark'

interface ProcessingScreenProps {
  photo: Blob
  onComplete: (transformedPhoto: Blob) => void
  onCancel: () => void
}

function getProgressMessage(progress: number) {
  if (progress < 25) return 'Analyzing portrait lighting'
  if (progress < 50) return 'Mapping caricature proportions'
  if (progress < 75) return 'Sketching expressive linework'
  if (progress < 100) return 'Painting studio colour & rim light'
  return 'Your caricature is ready'
}

export function ProcessingScreen({ photo, onComplete, onCancel }: ProcessingScreenProps) {
  const [progress, setProgress] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const progressMessage = getProgressMessage(progress)

  useEffect(() => {
    const objectUrl = URL.createObjectURL(photo)
    const frameId = window.requestAnimationFrame(() => {
      setPreviewUrl(objectUrl)
    })
    return () => {
      window.cancelAnimationFrame(frameId)
      URL.revokeObjectURL(objectUrl)
    }
  }, [photo])

  useEffect(() => {
    const controller = new AbortController()

    void transformPhoto(photo, setProgress, controller.signal)
      .then((transformedPhoto) => {
        if (!controller.signal.aborted) {
          onComplete(transformedPhoto)
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : 'The caricature could not be created.')
        }
      })

    return () => controller.abort()
  }, [attempt, onComplete, photo])

  function retryTransformation() {
    setProgress(0)
    setError(null)
    setAttempt((currentAttempt) => currentAttempt + 1)
  }

  return (
    <main className="flow-screen ai-processing-screen">
      <header className="flow-header">
        <SonyWordmark className="sony-logo" />
        <span className="flow-step"><i /> AI CARICATURE STUDIO</span>
      </header>
      <div className="ai-processing-content">
        <div className="ai-processing-art">
          {previewUrl && (
            <img
              className={error ? undefined : 'ai-processing-source'}
              src={previewUrl}
              alt="Your captured portrait being transformed into a caricature"
            />
          )}
          {!error && <div className="ai-scan-line" aria-hidden="true" />}
          <span className="ai-sample-label">
            {aiProviderMode === 'mock' ? 'STUDIO PREVIEW · MOCK AI' : 'AI CARICATURE STUDIO'}
          </span>
        </div>
        <section className="flow-panel ai-processing-panel">
          <p className="eyebrow">A LITTLE ARTISTRY, COMING UP</p>
          <h1>Drawing your<br /><span>caricature.</span></h1>
          <p className="flow-description">
            {aiProviderMode === 'mock'
              ? 'Transforming your portrait into a hand-painted studio caricature.'
              : 'Your portrait is being transformed by the configured AI caricature studio.'}
          </p>
          <div className="ai-progress-header">
            <span className="ai-progress-status" role="status">{progressMessage}</span>
            <span className="ai-progress-percent">{progress}%</span>
          </div>
          <div
            className="ai-progress-track"
            role="progressbar"
            aria-label="Caricature processing progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            aria-valuetext={progressMessage}
          >
            <span className="ai-progress-bar" style={{ width: `${progress}%` }} />
          </div>
          {error ? (
            <div className="ai-processing-error">
              <p className="form-error" role="alert">{error}</p>
              <button
                className="button button-dark"
                onClick={retryTransformation}
                type="button"
              >
                Try again
              </button>
            </div>
          ) : (
            <button className="button button-light ai-cancel-button" onClick={onCancel} type="button">
              Cancel
            </button>
          )}
        </section>
      </div>
      <footer className="flow-footer">INDEPENDENT CONCEPT · NOT AFFILIATED WITH SONY</footer>
    </main>
  )
}
