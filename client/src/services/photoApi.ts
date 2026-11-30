export interface SavedPhoto {
  id: string
  downloadUrl: string
}

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? ''

export async function savePhoto(photo: Blob): Promise<SavedPhoto> {
  const formData = new FormData()
  formData.append('photo', photo, 'for-the-music.jpg')

  let response: Response
  try {
    response = await fetch(`${apiBaseUrl}/api/photos`, {
      method: 'POST',
      body: formData,
    })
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

  if (!payload?.id || !payload.downloadUrl) {
    throw new Error('The photo was saved, but the download link is missing.')
  }

  return { id: payload.id, downloadUrl: payload.downloadUrl }
}
