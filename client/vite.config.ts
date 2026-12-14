import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

interface StoredDevPhoto {
  buffer: Buffer
  contentType: string
}

async function readRequestBuffer(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
  }
  return Buffer.concat(chunks)
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(payload))
}

function localPhotoBoothDevPlugin(): Plugin {
  const photos = new Map<string, StoredDevPhoto>()
  const sampleId = 'sample-caricature'
  const samplePath = path.resolve(
    import.meta.dirname,
    'public',
    'assets',
    'Screenshot 2026-12-08 173258.png',
  )

  return {
    name: 'local-photo-booth-dev-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url
        if (!rawUrl || !rawUrl.startsWith('/api/')) {
          next()
          return
        }

        const url = new URL(rawUrl, 'http://localhost')
        const pathname = url.pathname

        if (pathname === '/api/health' && req.method === 'GET') {
          sendJson(res, 200, { status: 'ok', mode: 'local-dev-mock' })
          return
        }

        if (pathname === '/api/ai/transform' && req.method === 'POST') {
          sendJson(res, 503, {
            title: 'The real AI provider is not configured in local dev. Keep VITE_AI_PROVIDER=mock or configure AI_PROVIDER=real, AI_API_URL, and AI_API_KEY.',
          })
          return
        }

        if (pathname === '/api/photos' && req.method === 'POST') {
          const bodyBuffer = await readRequestBuffer(req)
          let contentType = 'image/jpeg'
          try {
            const parsed = JSON.parse(bodyBuffer.toString('utf8')) as { contentType?: unknown }
            if (parsed.contentType === 'image/png' || parsed.contentType === 'image/jpeg') {
              contentType = parsed.contentType
            }
          } catch {
            // Use default JPEG content type.
          }

          const id = randomBytes(8).toString('hex')
          sendJson(res, 200, {
            id,
            contentType,
            uploadUrl: `/api/local-upload/${id}`,
            uploadFields: {},
          })
          return
        }

        if (pathname.startsWith('/api/local-upload/') && req.method === 'POST') {
          const id = decodeURIComponent(pathname.slice('/api/local-upload/'.length))
          const bodyBuffer = await readRequestBuffer(req)
          const contentTypeHeader = req.headers['content-type'] || 'multipart/form-data'
          const form = await new Response(new Uint8Array(bodyBuffer), {
            headers: { 'content-type': contentTypeHeader },
          }).formData()
          const uploadedFile = form.get('file')

          if (!(uploadedFile instanceof Blob)) {
            sendJson(res, 400, { title: 'Missing uploaded photo file.' })
            return
          }

          const fileBuffer = Buffer.from(await uploadedFile.arrayBuffer())
          photos.set(id, {
            buffer: fileBuffer,
            contentType: uploadedFile.type || 'image/jpeg',
          })
          res.statusCode = 204
          res.end()
          return
        }

        if (pathname === '/api/photos/complete' && req.method === 'POST') {
          const bodyBuffer = await readRequestBuffer(req)
          let id = ''
          try {
            const parsed = JSON.parse(bodyBuffer.toString('utf8')) as { id?: unknown }
            if (typeof parsed.id === 'string') {
              id = parsed.id
            }
          } catch {
            // Handled below.
          }

          if (!id || !photos.has(id)) {
            sendJson(res, 404, { title: 'Uploaded photo not found in local dev store.' })
            return
          }

          sendJson(res, 200, {
            id,
            previewUrl: `/api/local-file/${encodeURIComponent(id)}`,
            downloadUrl: `/api/local-file/${encodeURIComponent(id)}?download=1`,
          })
          return
        }

        if (pathname.startsWith('/api/photos/') && req.method === 'GET') {
          const id = decodeURIComponent(pathname.slice('/api/photos/'.length))
          if (id === sampleId && !photos.has(sampleId)) {
            try {
              const sampleBuffer = await readFile(samplePath)
              photos.set(sampleId, { buffer: sampleBuffer, contentType: 'image/png' })
            } catch {
              // Handled below as 404.
            }
          }

          if (!photos.has(id)) {
            sendJson(res, 404, { title: 'Photo not found.' })
            return
          }

          sendJson(res, 200, {
            id,
            previewUrl: `/api/local-file/${encodeURIComponent(id)}`,
            downloadUrl: `/api/local-file/${encodeURIComponent(id)}?download=1`,
          })
          return
        }

        if (pathname.startsWith('/api/local-file/') && req.method === 'GET') {
          const id = decodeURIComponent(pathname.slice('/api/local-file/'.length))
          const stored = photos.get(id)
          if (!stored) {
            sendJson(res, 404, { title: 'Photo not found.' })
            return
          }

          const isDownload = url.searchParams.get('download') === '1'
          const ext = stored.contentType === 'image/png' ? 'png' : 'jpg'
          res.statusCode = 200
          res.setHeader('Content-Type', stored.contentType)
          if (isDownload) {
            res.setHeader('Content-Disposition', `attachment; filename="sony-caricature-${id}.${ext}"`)
          }
          res.end(stored.buffer)
          return
        }

        next()
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localPhotoBoothDevPlugin()],
  server: {
    host: '0.0.0.0',
  },
})
