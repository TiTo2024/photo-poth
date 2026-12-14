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
    <main className="flow-screen download-screen">
      <header className="flow-header">
        <SonyWordmark className="sony-logo" />
      </header>
      <section className="download-content" aria-label="Your photo download">
        <div className="download-photo">
          {photo ? (
            <img
              src={photo.previewUrl}
              alt="Your finished caricature portrait"
              decoding="async"
            />
          ) : (
            <div className="download-photo-placeholder" role={error ? 'alert' : 'status'}>
              {error ? 'Your photo could not be loaded.' : 'Loading your photo…'}
            </div>
          )}
        </div>
        {(photo || error) && (
          <div className="download-actions">
            {photo && (
              <a className="button button-dark download-button" href={photo.downloadUrl}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 3v12" />
                  <path d="m7 10 5 5 5-5" />
                  <path d="M4 19h16" />
                </svg>
                Download photo
              </a>
            )}
            <a className="download-back" href="/">Back to Photo Booth</a>
          </div>
        )}
      </section>
      <footer className="flow-footer">INDEPENDENT CONCEPT · NOT AFFILIATED WITH SONY</footer>
    </main>
  )
}
