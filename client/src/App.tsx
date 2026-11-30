import { useState } from 'react'
import { CameraScreen } from './components/CameraScreen'
import { ResultScreen } from './components/ResultScreen'
import { ReviewScreen } from './components/ReviewScreen'
import { WelcomeScreen } from './components/WelcomeScreen'
import { DownloadScreen } from './components/DownloadScreen'
import { savePhoto, type SavedPhoto } from './services/photoApi'
import './App.css'

type BoothScreen = 'welcome' | 'camera' | 'review' | 'result'

function App() {
  const [screen, setScreen] = useState<BoothScreen>('welcome')
  const [capturedPhoto, setCapturedPhoto] = useState<Blob | null>(null)
  const [savedPhoto, setSavedPhoto] = useState<SavedPhoto | null>(null)
  const downloadPhotoId = new URLSearchParams(window.location.search).get('photo')

  if (downloadPhotoId) {
    return <DownloadScreen photoId={downloadPhotoId} />
  }

  function choosePhoto(photo: Blob) {
    setCapturedPhoto(photo)
    setScreen('review')
  }

  async function publishPhoto(photo: Blob) {
    const saved = await savePhoto(photo)
    setSavedPhoto(saved)
    setScreen('result')
  }

  function startOver() {
    setCapturedPhoto(null)
    setSavedPhoto(null)
    setScreen('welcome')
  }

  if (screen === 'camera') {
    return <CameraScreen onCapture={choosePhoto} onBack={startOver} />
  }

  if (screen === 'review' && capturedPhoto) {
    return (
      <ReviewScreen
        photo={capturedPhoto}
        onRetake={() => setScreen('camera')}
        onSave={publishPhoto}
      />
    )
  }

  if (screen === 'result' && savedPhoto) {
    return <ResultScreen photo={savedPhoto} onStartOver={startOver} />
  }

  return <WelcomeScreen onStart={() => setScreen('camera')} />
}

export default App
