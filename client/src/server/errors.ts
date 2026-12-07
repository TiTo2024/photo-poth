import type { VercelResponse } from './vercel'

export class ApiError extends Error {
  readonly statusCode: number

  constructor(
    message: string,
    statusCode: number,
  ) {
    super(message)
    this.statusCode = statusCode
  }
}

export function getRequestBody(body: unknown): Record<string, unknown> | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return null
  }

  return body as Record<string, unknown>
}

export function sendApiError(response: VercelResponse, error: unknown) {
  if (error instanceof ApiError) {
    return response.status(error.statusCode).json({ title: error.message })
  }

  console.error('Photo API request failed.', error)
  return response.status(500).json({
    title: 'The photo service could not complete the request.',
  })
}
