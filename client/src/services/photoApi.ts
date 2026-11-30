export interface SavedPhoto {
  id: string
  previewUrl: string
  downloadUrl: string
}

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? ''

async function requestPhoto(url: string, init?: RequestInit): Promise<SavedPhoto> {
  let response: Response
  try {
    response = await fetch(url, init)
  } catch (reason) {
    if (reason instanceof TypeError) {
      throw new Error('Could not reach the photo service. Make sure the API server is running, then try again.', {
        cause: reason,
      })
    }

    throw reason
  }

  const responseText = await response.text()
  let payload: (Partial<SavedPhoto> & { detail?: string; title?: string }) | undefined

  if (responseText.trim()) {
    try {
      payload = JSON.parse(responseText) as Partial<SavedPhoto> & { detail?: string; title?: string }
    } catch {
      if (response.ok) {
        throw new Error('The photo service returned an invalid response. Please try again.')
      }
    }
  }

  if (!response.ok) {
    throw new Error(
      payload?.detail
      ?? payload?.title
      ?? `The photo service is unavailable (HTTP ${response.status}). Please try again.`,
    )
  }

  if (!payload?.id || !payload.previewUrl || !payload.downloadUrl) {
    throw new Error('The photo service returned incomplete photo links.')
  }

  return {
    id: payload.id,
    previewUrl: payload.previewUrl,
    downloadUrl: payload.downloadUrl,
  }
}

export async function savePhoto(photo: Blob): Promise<SavedPhoto> {
  const formData = new FormData()
  formData.append('photo', photo, 'for-the-music.jpg')

  return requestPhoto(`${apiBaseUrl}/api/photos`, {
    method: 'POST',
    body: formData,
  })
}

export async function getSavedPhoto(id: string): Promise<SavedPhoto> {
  return requestPhoto(`${apiBaseUrl}/api/photos/${encodeURIComponent(id)}`)
}
