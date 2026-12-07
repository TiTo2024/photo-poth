import type { VercelRequest, VercelResponse } from '../src/server/vercel'

export default function handler(request: VercelRequest, response: VercelResponse) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return response.status(405).json({ title: 'Method not allowed.' })
  }

  return response.status(200).json({ status: 'ok' })
}
