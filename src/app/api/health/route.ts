/** GET /api/health   200 when the database answers, 503 when it does not or is not configured. `mail` says only whether the settings are filled in. */
import { connection } from 'next/server'
import { mailConfigured } from '@/lib/server/mail'
import { databaseConfigured, failure, store } from '@/lib/server/mongo'

export async function GET() {
  await connection()
  const mail = mailConfigured() ? 'configured' : 'not configured'
  if (!databaseConfigured()) return Response.json({ database: 'not configured', mail }, { status: 503 })
  try {
    await (await store()).client.db().command({ ping: 1 })
    return Response.json({ database: 'ok', mail })
  } catch (e) {
    console.error('database check failed:', failure(e))
    return Response.json({ database: 'unreachable', mail }, { status: 503 })
  }
}
