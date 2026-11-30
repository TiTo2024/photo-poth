import { useEffect, useState } from 'react'
import { getSavedPhoto, type SavedPhoto } from '../services/photoApi'
import { SonyWordmark } from './SonyWordmark'

interface DownloadScreenProps {
  photoId: string
}

export function DownloadScreen({ photoId }: DownloadScreenProps) {
  const [photo, setPhoto] = useState<SavedPhoto | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    void getSavedPhoto(photoId)
      .then((savedPhoto) => {
        if (active) {
          setPhoto(savedPhoto)
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : 'The photo could not be loaded.')
        }
      })

    return () => {
      active = false
    }
  }, [photoId])

  return (
    <main className="flow-screen result-screen">
      <header className="flow-header">
        <SonyWordmark className="sony-logo" />
      </header>
      <div className="flow-content result-content">
        <section className="result-print" aria-label="Your framed portrait">
          {photo ? (
            <img src={photo.previewUrl} alt="Your finished For The Music portrait" />
          ) : (
            <div className="print-loading" role="status">
              {error ? 'Your photo could not be loaded.' : 'Loading your photo…'}
            </div>
          )}
        </section>
        <section className="result-panel">
          <h1>Your photo<br /><span>is ready.</span></h1>
          <p className="flow-description">Download your framed photo to your phone.</p>
          {photo ? (
            <div className="result-actions">
              <a className="button button-dark" href={photo.downloadUrl}>Download photo</a>
              <a className="button button-light" href="/">Back to Photo Booth</a>
            </div>
          ) : error ? (
            <p className="form-error" role="alert">{error}</p>
          ) : null}
        </section>
      </div>
      <footer className="flow-footer">INDEPENDENT CONCEPT · NOT AFFILIATED WITH SONY</footer>
    </main>
  )
}
