import headphoneImage from '../assets/headphone-cutout-hq.png'
import { SonyWordmark } from './SonyWordmark'

interface WelcomeScreenProps {
  onStart: () => void
}

export function WelcomeScreen({ onStart }: WelcomeScreenProps) {
  return (
    <main className="welcome-screen welcome-screen--immersive">
      <section className="welcome-experience">
        <SonyWordmark reversed className="welcome-logo" />
        <div className="welcome-headphones">
          <img
            src={headphoneImage}
            alt="Sony headphones"
          />
        </div>
        <button className="button start-button" onClick={onStart} type="button">
          <span>Go to Camera</span>
          <span className="button-arrow" aria-hidden="true">→</span>
        </button>
        <p className="welcome-independent">INDEPENDENT CONCEPT · NOT AFFILIATED WITH SONY</p>
      </section>
    </main>
  )
}
