import { CARICATURE_PROMPT } from '../config/aiPrompts'

export { CARICATURE_PROMPT }

export type AiProviderMode = 'mock' | 'real'
export type AiProgressReporter = (progress: number) => void

export interface AiImageProvider {
  transform(
    photo: Blob,
    reportProgress: AiProgressReporter,
    signal: AbortSignal,
  ): Promise<Blob>
}

export const MOCK_CARICATURE_ASSET_URL = encodeURI('/assets/Screenshot 2026-12-08 173258.png')

const rawProviderMode = (import.meta.env.VITE_AI_PROVIDER?.trim().toLowerCase() || 'mock')

export const aiProviderMode: AiProviderMode =
  rawProviderMode === 'real' ? 'real' : 'mock'

function delay(milliseconds: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('The transformation was cancelled.', 'AbortError'))
      return
    }

    const timeout = window.setTimeout(() => {
      signal.removeEventListener('abort', cancel)
      resolve()
    }, milliseconds)

    function cancel() {
      window.clearTimeout(timeout)
      reject(new DOMException('The transformation was cancelled.', 'AbortError'))
    }

    signal.addEventListener('abort', cancel, { once: true })
  })
}

const mockAiImageProvider: AiImageProvider = {
  async transform(photo, reportProgress, signal) {
    if (photo.size <= 0) {
      throw new Error('The captured photo is empty. Please take another photo.')
    }

    const stages = [
      { progress: 12, delay: 650 },
      { progress: 30, delay: 600 },
      { progress: 52, delay: 650 },
      { progress: 74, delay: 600 },
      { progress: 92, delay: 550 },
    ]

    for (const stage of stages) {
      await delay(stage.delay, signal)
      reportProgress(stage.progress)
    }

    const response = await fetch(MOCK_CARICATURE_ASSET_URL, { signal })
    if (!response.ok) {
      throw new Error('The sample caricature could not be loaded. Please try again.')
    }

    const transformedPhoto = await response.blob()
    if (!transformedPhoto.type.startsWith('image/')) {
      throw new Error('The sample caricature returned an invalid image.')
    }

    await delay(450, signal)
    reportProgress(100)
    return transformedPhoto
  },
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunkSize = 0x8000
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize))
  }
  return btoa(binary)
}

const realAiImageProvider: AiImageProvider = {
  async transform(photo, reportProgress, signal) {
    if (photo.size <= 0) {
      throw new Error('The captured photo is empty. Please take another photo.')
    }

    reportProgress(15)

    const imageBase64 = await blobToBase64(photo)
    const contentType = photo.type === 'image/png' ? 'image/png' : 'image/jpeg'

    reportProgress(35)

    const response = await fetch('/api/ai/transform', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        imageBase64,
        contentType,
        prompt: CARICATURE_PROMPT,
      }),
      signal,
    })

    if (!response.ok) {
      let message = `AI transformation failed (HTTP ${response.status}).`
      try {
        const payload = (await response.json()) as { title?: unknown; detail?: unknown }
        if (typeof payload.detail === 'string' && payload.detail) {
          message = payload.detail
        } else if (typeof payload.title === 'string' && payload.title) {
          message = payload.title
        }
      } catch {
        // Keep fallback HTTP error message when response is not JSON.
      }
      throw new Error(message)
    }

    reportProgress(85)

    const transformedPhoto = await response.blob()
    if (!transformedPhoto.type.startsWith('image/')) {
      throw new Error('The AI service returned an invalid image.')
    }

    reportProgress(100)
    return transformedPhoto
  },
}

export class AiImageService {
  private readonly mode: AiProviderMode
  private readonly providers: Record<AiProviderMode, AiImageProvider>

  constructor(
    mode: AiProviderMode = aiProviderMode,
    providers: Record<AiProviderMode, AiImageProvider> = {
      mock: mockAiImageProvider,
      real: realAiImageProvider,
    },
  ) {
    this.mode = mode
    this.providers = providers
  }

  getMode(): AiProviderMode {
    return this.mode
  }

  getPrompt(): string {
    return CARICATURE_PROMPT
  }

  transform(
    photo: Blob,
    reportProgress: AiProgressReporter,
    signal: AbortSignal,
  ): Promise<Blob> {
    const configuredMode = rawProviderMode
    if (configuredMode !== 'mock' && configuredMode !== 'real') {
      throw new Error(
        `Unsupported VITE_AI_PROVIDER value "${configuredMode}". Use "mock" or "real".`,
      )
    }

    return this.providers[this.mode].transform(photo, reportProgress, signal)
  }
}

export const aiImageService = new AiImageService()

export function transformPhoto(
  photo: Blob,
  reportProgress: AiProgressReporter,
  signal: AbortSignal,
): Promise<Blob> {
  return aiImageService.transform(photo, reportProgress, signal)
}
