import { QRCodeSVG } from 'qrcode.react'
import { SonyWordmark } from './SonyWordmark'

interface ResultScreenProps {
  photo: {
    id: string
    downloadUrl: string
  }
  onStartOver: () => void
  onTakeAnother: () => void
}

export function ResultScreen({ photo, onStartOver, onTakeAnother }: ResultScreenProps) {
  return (
    <main className="flow-screen result-screen">
      <header className="flow-header">
        <SonyWordmark className="sony-logo" />
      </header>
      <div className="flow-content result-content">
        <section className="result-print" aria-label="Your framed portrait">
          <img src={photo.downloadUrl} alt="Your finished For The Music portrait" />
        </section>
        <section className="result-panel">
          <h1>Your photo<br /><span>is ready.</span></h1>
          <a className="qr-card" href={photo.downloadUrl} target="_blank" rel="noreferrer" aria-label="Open your portrait download">
            <QRCodeSVG value={photo.downloadUrl} size={220} level="H" marginSize={2} />
            <span>SCAN TO DOWNLOAD</span>
          </a>
          <div className="result-actions">
            <button className="button button-dark" onClick={onTakeAnother} type="button">
              Take another photo <span className="button-arrow" aria-hidden="true">→</span>
            </button>
            <button className="button button-light" onClick={onStartOver} type="button">
              Start over
            </button>
          </div>
        </section>
      </div>
      <footer className="flow-footer">INDEPENDENT CONCEPT · NOT AFFILIATED WITH SONY</footer>
    </main>
  )
}
