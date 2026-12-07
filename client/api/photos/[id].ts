import type { VercelRequest, VercelResponse } from '../../src/server/vercel'
import { getPhotoStorageKey as getSavedPhotoStorageKey } from '../../src/server/database.js'
import { sendApiError } from '../../src/server/errors.js'
import { createPhotoUrls } from '../../src/server/photoStorage.js'

const photoIdPattern = /^[a-f0-9]{32}$/

export default async function handler(
  request: VercelRequest,
  response: VercelResponse,
) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return response.status(405).json({ title: 'Method not allowed.' })
  }

  const id = request.query.id
  if (typeof id !== 'string' || !photoIdPattern.test(id)) {
    return response.status(400).json({ title: 'Invalid photo ID.' })
  }

  try {
    const key = await getSavedPhotoStorageKey(id)
    if (!key) {
      return response.status(404).json({ title: 'Photo not found.' })
    }

    const urls = await createPhotoUrls(id, key)
    return response.status(200).json({ id, ...urls })
  } catch (error) {
    return sendApiError(response, error)
  }
}
