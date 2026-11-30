import { useEffect, useState } from 'react'
import { createFramedPhoto } from '../lib/photoFrame'
import { SonyWordmark } from './SonyWordmark'

interface ReviewScreenProps {
  photo: Blob
  onRetake: () => void
  onSave: (photo: Blob) => Promise<void>
}

export function ReviewScreen({ photo, onRetake, onSave }: ReviewScreenProps) {
  const [framedPhoto, setFramedPhoto] = useState<Blob | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    let objectUrl: string | null = null

    void createFramedPhoto(photo)
      .then((framed) => {
        if (active) {
          objectUrl = URL.createObjectURL(framed)
          setFramedPhoto(framed)
          setPreviewUrl(objectUrl)
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : 'Your photo could not be prepared.')
        }
      })

    return () => {
      active = false
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [photo])

  async function confirmPhoto() {
    if (!framedPhoto || isSaving) {
      return
    }

    setIsSaving(true)
    setError(null)
    try {
      await onSave(framedPhoto)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your photo could not be saved. Please try again.')
      setIsSaving(false)
    }
  }

  return (
    <main className="flow-screen review-screen">
      <header className="flow-header">
        <SonyWordmark className="sony-logo" />
        <span className="flow-step"><i /> YOUR PORTRAIT</span>
      </header>
      <div className="flow-content review-content">
        <section className="review-print" aria-label="Framed photo preview">
          {previewUrl ? (
            <img src={previewUrl} alt="Preview of your portrait in the For The Music photo frame" />
          ) : (
            <div className="print-loading" role="status">Preparing your portrait…</div>
          )}
          <p>ONE PHOTO · FRAMED FOR YOU</p>
        </section>
        <section className="flow-panel review-panel">
          <p className="flow-description">
            Your portrait is framed in the spirit of For The Music. Take another look before we make your download ready.
          </p>
          <div className="review-actions">
            <button className="button button-dark" onClick={() => void confirmPhoto()} disabled={!framedPhoto || isSaving} type="button">
              {isSaving ? 'Preparing your download…' : 'Looks good — save it'}
              {!isSaving && <span className="button-arrow" aria-hidden="true">→</span>}
            </button>
            <button className="button button-light" onClick={onRetake} disabled={isSaving} type="button">
              Take it again
            </button>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <p className="privacy-note">Your framed photo is stored so you can download it on your phone.</p>
        </section>
      </div>
      <footer className="flow-footer">INDEPENDENT CONCEPT · NOT AFFILIATED WITH SONY</footer>
    </main>
  )
}
