import { QRCodeSVG } from 'qrcode.react'
import { SonyWordmark } from './SonyWordmark'

interface ResultScreenProps {
  photo: {
    id: string
    previewUrl: string
    downloadUrl: string
  }
  onStartOver: () => void
}

export function ResultScreen({ photo, onStartOver }: ResultScreenProps) {
  const downloadPageUrl = new URL(window.location.origin)
  downloadPageUrl.searchParams.set('photo', photo.id)

  return (
    <main className="flow-screen result-screen">
      <header className="flow-header">
        <SonyWordmark className="sony-logo" />
      </header>
      <div className="flow-content result-content">
        <section className="result-print" aria-label="Your framed portrait">
          <img src={photo.previewUrl} alt="Your finished For The Music portrait" />
        </section>
        <section className="result-panel">
          <h1>Your photo<br /><span>is ready.</span></h1>
          <a className="qr-card" href={downloadPageUrl.toString()} aria-label="Open your portrait download page">
            <QRCodeSVG value={downloadPageUrl.toString()} size={220} level="H" marginSize={2} />
            <span>SCAN TO DOWNLOAD</span>
          </a>
          <div className="result-actions">
            <a className="button button-dark" href={photo.downloadUrl}>Download photo</a>
            <button className="button button-dark" onClick={() => window.print()} type="button">
              Print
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
