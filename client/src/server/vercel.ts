import type { IncomingMessage, ServerResponse } from 'node:http'

export type VercelRequest = IncomingMessage & {
  body?: unknown
  method?: string
  query: Record<string, string | string[] | undefined>
}

export type VercelResponse = ServerResponse & {
  json(body: unknown): VercelResponse
  status(statusCode: number): VercelResponse
}
