import type { VercelRequest, VercelResponse } from '../../src/server/vercel'
import { getServerAiConfig, transformWithRealAiProvider } from '../../src/server/aiImageService.js'
import { ApiError, sendApiError } from '../../src/server/errors.js'

export default async function handler(
  request: VercelRequest,
  response: VercelResponse,
) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    return response.status(405).json({ title: 'Method not allowed.' })
  }

  try {
    const config = getServerAiConfig()

    if (config.provider !== 'real' || !config.apiUrl || !config.apiKey) {
      throw new ApiError(
        'The real AI provider is not configured yet. Set AI_PROVIDER=real, AI_API_URL, and AI_API_KEY on the server.',
        503,
      )
    }

    const body = request.body
    if (!body || typeof body !== 'object') {
      throw new ApiError('Missing image payload for AI transformation.', 400)
    }

    const imageBase64 = (body as { imageBase64?: unknown }).imageBase64
    const contentType = (body as { contentType?: unknown }).contentType

    if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
      throw new ApiError(
        'Send JSON with imageBase64 and contentType (or adapt this handler for multipart parsing when connecting your AI provider).',
        400,
      )
    }

    const normalizedType = contentType === 'image/png' ? 'image/png' : 'image/jpeg'
    const imageBuffer = Buffer.from(imageBase64, 'base64')
    const result = await transformWithRealAiProvider(imageBuffer, normalizedType)

    response.setHeader('Content-Type', result.contentType)
    response.setHeader('Cache-Control', 'no-store')
    return response.status(200).end(result.buffer)
  } catch (error) {
    return sendApiError(response, error)
  }
}
