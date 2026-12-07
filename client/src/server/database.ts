import process from 'node:process'
import { neon } from '@neondatabase/serverless'

function getDatabase() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured.')
  }

  return neon(connectionString)
}

async function ensurePhotoSessionsTable() {
  const sql = getDatabase()
  await sql`
    CREATE TABLE IF NOT EXISTS photo_sessions (
      session_code text PRIMARY KEY,
      photo_url text NOT NULL,
      storage_key text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );
  `
}

export async function savePhotoSession(
  id: string,
  photoUrl: string,
  storageKey: string,
) {
  await ensurePhotoSessionsTable()
  const sql = getDatabase()
  await sql`
    INSERT INTO photo_sessions (session_code, photo_url, storage_key)
    VALUES (${id}, ${photoUrl}, ${storageKey})
    ON CONFLICT (session_code) DO NOTHING;
  `
}

export async function getPhotoStorageKey(id: string): Promise<string | null> {
  await ensurePhotoSessionsTable()
  const sql = getDatabase()
  const rows = await sql`
    SELECT storage_key
    FROM photo_sessions
    WHERE session_code = ${id}
    LIMIT 1;
  `
  const storageKey = rows[0]?.storage_key
  return typeof storageKey === 'string' ? storageKey : null
}
