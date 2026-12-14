import process from 'node:process'
import { CARICATURE_PROMPT } from '../config/aiPrompts.js'
import { ApiError } from './errors.js'

export interface ServerAiConfig {
  provider: 'mock' | 'real'
  apiUrl: string
  apiKey: string
  prompt: string
}

export function getServerAiConfig(): ServerAiConfig {
  const rawProvider = (process.env.AI_PROVIDER?.trim().toLowerCase() || 'mock')
  if (rawProvider !== 'mock' && rawProvider !== 'real') {
    throw new ApiError(`Unsupported AI_PROVIDER value "${rawProvider}". Use "mock" or "real".`, 500)
  }

  return {
    provider: rawProvider,
    apiUrl: process.env.AI_API_URL?.trim() || '',
    apiKey: process.env.AI_API_KEY?.trim() || '',
    prompt: CARICATURE_PROMPT,
  }
}

export async function transformWithRealAiProvider(
  imageBuffer: Buffer,
  contentType: string,
  promptOverride?: string,
): Promise<{ buffer: Buffer; contentType: string }> {
  const config = getServerAiConfig()

  if (config.provider === 'mock') {
    throw new ApiError(
      'Server AI endpoint is in mock mode. Set AI_PROVIDER=real along with AI_API_URL and AI_API_KEY to enable live AI generation.',
      501,
    )
  }

  if (!config.apiUrl || !config.apiKey) {
    throw new ApiError(
      'AI_API_URL and AI_API_KEY must be configured on the server when AI_PROVIDER=real.',
      503,
    )
  }

  const formData = new FormData()
  const extension = contentType === 'image/png' ? 'png' : 'jpg'
  formData.append('image', new Blob([new Uint8Array(imageBuffer)], { type: contentType }), `portrait.${extension}`)
  formData.append('prompt', promptOverride?.trim() || config.prompt)

  const upstreamResponse = await fetch(config.apiUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: formData,
  })

  if (!upstreamResponse.ok) {
    throw new ApiError(
      `Upstream AI provider returned HTTP ${upstreamResponse.status}.`,
      502,
    )
  }

  const responseContentType = upstreamResponse.headers.get('content-type') || 'image/png'
  if (!responseContentType.startsWith('image/')) {
    throw new ApiError('Upstream AI provider did not return an image.', 502)
  }

  const resultBuffer = Buffer.from(await upstreamResponse.arrayBuffer())
  if (resultBuffer.length === 0) {
    throw new ApiError('Upstream AI provider returned an empty image.', 502)
  }

  return {
    buffer: resultBuffer,
    contentType: responseContentType,
  }
}
