import type { VercelRequest, VercelResponse } from '../../src/server/vercel'
import { savePhotoSession } from '../../src/server/database.js'
import { getRequestBody, sendApiError } from '../../src/server/errors.js'
import {
  createPhotoUrls,
  getPhotoStorageKey,
  isMissingPhotoError,
  verifyPhotoUpload,
  type PhotoContentType,
} from '../../src/server/photoStorage.js'

const photoIdPattern = /^[a-f0-9]{32}$/

function isPhotoContentType(value: unknown): value is PhotoContentType {
  return value === 'image/jpeg' || value === 'image/png'
}

export default async function handler(
  request: VercelRequest,
  response: VercelResponse,
) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    return response.status(405).json({ title: 'Method not allowed.' })
  }

  const body = getRequestBody(request.body)
  const id = body?.id
  const contentType = body?.contentType
  if (
    typeof id !== 'string' ||
    !photoIdPattern.test(id) ||
    !isPhotoContentType(contentType)
  ) {
    return response.status(400).json({ title: 'Invalid photo upload details.' })
  }

  const key = getPhotoStorageKey(id, contentType)

  try {
    await verifyPhotoUpload(key, contentType)
    const { previewUrl, downloadUrl } = await createPhotoUrls(id, key)
    await savePhotoSession(id, previewUrl, key)

    return response.status(201).json({ id, previewUrl, downloadUrl })
  } catch (error) {
    if (isMissingPhotoError(error)) {
      return response.status(400).json({
        title: 'The photo upload was not found or is incomplete.',
      })
    }

    return sendApiError(response, error)
  }
}
