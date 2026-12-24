/**
 * POST /api/inquiries   { name, email, phone?, topic, vehicles, message }
 *   201 { id } · 400 not JSON · 413 too large · 415 wrong type · 422 { fields } · 429 too many · 503 database not reachable
 * There is deliberately no way to read messages here: they hold personal details.
 */
import { createHmac } from 'node:crypto'
import { after } from 'next/server'
import { parseInquiry } from '@/lib/inquiry'
import { deliver } from '@/lib/server/mail'
import { databaseConfigured, failure, store } from '@/lib/server/mongo'

const MAX_BYTES = 16_000, PER_HOUR = 5
const fail = (status: number, message: string, extra?: object) => Response.json({ error: { message, ...extra } }, { status })

/**
 * The visitor's address as a keyed hash, so the address itself is never stored.
 * Render is always reached through Cloudflare, which sets CF-Connecting-IP itself. Elsewhere the last X-Forwarded-For entry is the one our own proxy added.
 */
function visitor(request: Request) {
  const ip = (process.env.RENDER && request.headers.get('cf-connecting-ip')) || request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'unknown'
  return createHmac('sha256', process.env.MONGODB_URI!).update(ip).digest('base64url').slice(0, 22)
}

export async function POST(request: Request) {
  // Requiring JSON also stops other websites from posting here: browsers must ask first, and we never allow it.
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return fail(415, 'Send the message as JSON.')
  if (Number(request.headers.get('content-length')) > MAX_BYTES) return fail(413, 'The message is too long.')
  const text = await request.text()
  if (text.length > MAX_BYTES) return fail(413, 'The message is too long.')
  let body: unknown
  try { body = JSON.parse(text) } catch { return fail(400, 'The message could not be read.') }

  const { value, errors } = parseInquiry(body)
  if (errors) return fail(422, 'Check the fields and try again.', { fields: errors })
  if (!databaseConfigured()) return fail(503, 'This form is not connected yet. Your message was not sent.')

  try {
    const { inquiries, limits } = await store(), now = new Date()
    const used = await limits.findOneAndUpdate({ _id: `${visitor(request)}:${Math.floor(now.getTime() / 3_600_000)}` }, { $inc: { count: 1 }, $setOnInsert: { createdAt: now } }, { upsert: true, returnDocument: 'after' })
    if (used && used.count > PER_HOUR) return fail(429, 'Too many messages from this connection. Please try again in an hour.')
    const { insertedId } = await inquiries.insertOne({ ...value, status: 'new', createdAt: now, mail: { state: 'pending', attempts: 0, nextAt: now } }, { writeConcern: { w: 'majority' } })
    after(() => deliver(insertedId)) // the visitor does not wait for the email; if it fails, the timer in instrumentation.ts retries
    return Response.json({ id: insertedId.toHexString() }, { status: 201 })
  } catch (e) {
    console.error('inquiry not saved:', failure(e))
    return fail(503, 'We could not save your message. It was not sent. Please try again in a moment.')
  }
}
