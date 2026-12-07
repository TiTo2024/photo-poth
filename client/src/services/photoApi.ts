export interface SavedPhoto {
  id: string
  previewUrl: string
  downloadUrl: string
}

interface UploadSession {
  id: string
  contentType: 'image/jpeg' | 'image/png'
  uploadUrl: string
  uploadFields: Record<string, string>
}

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')
const maxPhotoBytes = 20 * 1024 * 1024

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isPhotoContentType(value: unknown): value is UploadSession['contentType'] {
  return value === 'image/jpeg' || value === 'image/png'
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value)
    && Object.values(value).every((item) => typeof item === 'string')
}

async function requestJson(url: string, init?: RequestInit): Promise<Record<string, unknown>> {
  let response: Response
  try {
    response = await fetch(url, init)
  } catch (reason) {
    if (reason instanceof TypeError) {
      throw new Error('Could not reach the photo service. Please check your connection and try again.', {
        cause: reason,
      })
    }

    throw reason
  }

  const responseText = await response.text()
  let payload: Record<string, unknown> | undefined

  if (responseText.trim()) {
    try {
      const parsed: unknown = JSON.parse(responseText)
      if (isRecord(parsed)) {
        payload = parsed
      }
    } catch {
      if (response.ok) {
        throw new Error('The photo service returned an invalid response. Please try again.')
      }
    }
  }

  if (!response.ok) {
    const detail = typeof payload?.detail === 'string' ? payload.detail : undefined
    const title = typeof payload?.title === 'string' ? payload.title : undefined
    throw new Error(
      detail
      || title
      || `The photo service is unavailable (HTTP ${response.status}). Please try again.`,
    )
  }

  if (!payload) {
    throw new Error('The photo service returned an invalid response. Please try again.')
  }

  return payload
}

function readSavedPhoto(payload: Record<string, unknown>): SavedPhoto {
  if (
    typeof payload.id !== 'string' ||
    typeof payload.previewUrl !== 'string' ||
    typeof payload.downloadUrl !== 'string'
  ) {
    throw new Error('The photo service returned incomplete photo links.')
  }

  return {
    id: payload.id,
    previewUrl: payload.previewUrl,
    downloadUrl: payload.downloadUrl,
  }
}

export async function savePhoto(photo: Blob): Promise<SavedPhoto> {
  if (!['image/jpeg', 'image/png'].includes(photo.type)) {
    throw new Error('Only JPEG and PNG photos are supported.')
  }
  if (photo.size <= 0 || photo.size > maxPhotoBytes) {
    throw new Error('Photos must be between 1 byte and 20 MB.')
  }

  const sessionPayload = await requestJson(`${apiBaseUrl}/api/photos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contentType: photo.type, size: photo.size }),
  })
  if (
    typeof sessionPayload.id !== 'string' ||
    !isPhotoContentType(sessionPayload.contentType) ||
    typeof sessionPayload.uploadUrl !== 'string' ||
    !isStringRecord(sessionPayload.uploadFields)
  ) {
    throw new Error('The photo service returned invalid upload details.')
  }

  const uploadSession: UploadSession = {
    id: sessionPayload.id,
    contentType: sessionPayload.contentType,
    uploadUrl: sessionPayload.uploadUrl,
    uploadFields: sessionPayload.uploadFields,
  }
  const formData = new FormData()
  for (const [key, value] of Object.entries(uploadSession.uploadFields)) {
    formData.append(key, value)
  }
  const extension = uploadSession.contentType === 'image/png' ? '.png' : '.jpg'
  formData.append('file', photo, `For-The-Music-${uploadSession.id}${extension}`)

  let uploadResponse: Response
  try {
    uploadResponse = await fetch(uploadSession.uploadUrl, {
      method: 'POST',
      body: formData,
    })
  } catch (reason) {
    if (reason instanceof TypeError) {
      throw new Error('Could not upload the photo to storage. Please try again.', {
        cause: reason,
      })
    }
    throw reason
  }

  if (!uploadResponse.ok) {
    throw new Error(`Photo storage rejected the upload (HTTP ${uploadResponse.status}).`)
  }

  const savedPhoto = await requestJson(`${apiBaseUrl}/api/photos/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: uploadSession.id,
      contentType: uploadSession.contentType,
    }),
  })

  return readSavedPhoto(savedPhoto)
}

export async function getSavedPhoto(id: string): Promise<SavedPhoto> {
  return readSavedPhoto(
    await requestJson(`${apiBaseUrl}/api/photos/${encodeURIComponent(id)}`),
  )
}
