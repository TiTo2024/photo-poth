import { useCallback, useState } from 'react'
import { CameraScreen } from './components/CameraScreen'
import { ProcessingScreen } from './components/ProcessingScreen'
import { ResultScreen } from './components/ResultScreen'
import { ReviewScreen } from './components/ReviewScreen'
import { SketchRevealScreen } from './components/SketchRevealScreen'
import { WelcomeScreen } from './components/WelcomeScreen'
import { DownloadScreen } from './components/DownloadScreen'
import { savePhoto, type SavedPhoto } from './services/photoApi'
import './App.css'

type BoothScreen = 'welcome' | 'camera' | 'processing' | 'sketch' | 'review' | 'result'

function App() {
  const [screen, setScreen] = useState<BoothScreen>('welcome')
  const [capturedPhoto, setCapturedPhoto] = useState<Blob | null>(null)
  const [transformedPhoto, setTransformedPhoto] = useState<Blob | null>(null)
  const [savedPhoto, setSavedPhoto] = useState<SavedPhoto | null>(null)

  const completeTransformation = useCallback((photo: Blob) => {
    setCapturedPhoto(null)
    setTransformedPhoto(photo)
    setScreen('sketch')
  }, [])

  const completeSketchReveal = useCallback(() => {
    setScreen('review')
  }, [])

  const downloadPhotoId = new URLSearchParams(window.location.search).get('photo')

  if (downloadPhotoId) {
    return <DownloadScreen photoId={downloadPhotoId} />
  }

  function choosePhoto(photo: Blob) {
    setCapturedPhoto(photo)
    setTransformedPhoto(null)
    setScreen('processing')
  }

  function retakePhoto() {
    setCapturedPhoto(null)
    setTransformedPhoto(null)
    setScreen('camera')
  }

  async function publishPhoto(photo: Blob) {
    const saved = await savePhoto(photo)
    setSavedPhoto(saved)
    setScreen('result')
  }

  function startOver() {
    setCapturedPhoto(null)
    setTransformedPhoto(null)
    setSavedPhoto(null)
    setScreen('welcome')
  }

  if (screen === 'camera') {
    return <CameraScreen onCapture={choosePhoto} onBack={startOver} />
  }

  if (screen === 'processing' && capturedPhoto) {
    return (
      <ProcessingScreen
        photo={capturedPhoto}
        onComplete={completeTransformation}
        onCancel={() => {
          setCapturedPhoto(null)
          setScreen('camera')
        }}
      />
    )
  }

  if (screen === 'sketch' && transformedPhoto) {
    return (
      <SketchRevealScreen
        photo={transformedPhoto}
        onComplete={completeSketchReveal}
        onCancel={retakePhoto}
      />
    )
  }

  if (screen === 'review' && transformedPhoto) {
    return (
      <ReviewScreen
        photo={transformedPhoto}
        onRetake={retakePhoto}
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
