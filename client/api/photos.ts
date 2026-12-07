import { randomBytes } from 'node:crypto'
import type { VercelRequest, VercelResponse } from '../src/server/vercel'
import { getRequestBody, sendApiError } from '../src/server/errors.js'
import {
  createPhotoUpload,
  getPhotoStorageKey,
  maxPhotoBytes,
  type PhotoContentType,
} from '../src/server/photoStorage.js'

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
  const contentType = body?.contentType
  const size = body?.size

  if (
    !isPhotoContentType(contentType) ||
    typeof size !== 'number' ||
    !Number.isInteger(size) ||
    size <= 0 ||
    size > maxPhotoBytes
  ) {
    return response.status(400).json({
      title: 'Choose a JPEG or PNG photo that is 20 MB or smaller.',
    })
  }

  const id = randomBytes(16).toString('hex')
  const key = getPhotoStorageKey(id, contentType)

  try {
    const upload = await createPhotoUpload(key, contentType)
    return response.status(200).json({
      id,
      contentType,
      uploadUrl: upload.url,
      uploadFields: upload.fields,
    })
  } catch (error) {
    return sendApiError(response, error)
  }
}
