/**
 * MongoDB connection. Server only: nothing here may be imported by a client component.
 *
 *   inquiries        one document per contact form message
 *   inquiry_limits   short-lived counters for the rate limit, deleted by MongoDB after an hour or so
 */
import { MongoClient, type Collection } from 'mongodb'
import type { Inquiry } from '@/lib/inquiry'

/** `nextAt`: when the email job may try (again). While one attempt runs it lies ahead, so nobody else picks the message up. */
export type MailState = { state: 'pending' | 'sent' | 'failed'; attempts: number; nextAt: Date; sentAt?: Date; error?: string }
export type InquiryDoc = Inquiry & { status: 'new' | 'done'; createdAt: Date; mail: MailState }
type LimitDoc = { _id: string; count: number; createdAt: Date }
type Store = { client: MongoClient; inquiries: Collection<InquiryDoc>; limits: Collection<LimitDoc> }

export const databaseConfigured = () => !!process.env.MONGODB_URI?.trim()

// One pool per process. Kept on globalThis so `next dev` reloads do not open a new one each time.
const cache = globalThis as typeof globalThis & { fleetindiaStore?: Promise<Store> }

async function connect(): Promise<Store> {
  const client = new MongoClient(process.env.MONGODB_URI!.trim(), { appName: 'fleetindia-website', maxPoolSize: 10, serverSelectionTimeoutMS: 6000, connectTimeoutMS: 6000, socketTimeoutMS: 15_000 })
  try {
    await client.connect()
    const db = client.db(process.env.MONGODB_DB?.trim() || 'fleetindia'), inquiries = db.collection<InquiryDoc>('inquiries'), limits = db.collection<LimitDoc>('inquiry_limits')
    await Promise.all([inquiries.createIndex({ status: 1, createdAt: -1 }), inquiries.createIndex({ 'mail.state': 1, 'mail.nextAt': 1 }), limits.createIndex({ createdAt: 1 }, { expireAfterSeconds: 3600 })])
    return { client, inquiries, limits }
  } catch (e) {
    await client.close().catch(() => {})
    throw e
  }
}

export function store(): Promise<Store> {
  if (!databaseConfigured()) return Promise.reject(new Error('MONGODB_URI is not set'))
  // a failed attempt is forgotten, so the next request tries again
  return (cache.fleetindiaStore ??= connect().catch((e) => { cache.fleetindiaStore = undefined; throw e }))
}

/** For logs: the kind of failure only. Driver messages can contain the server address. */
export const failure = (e: unknown) => (e instanceof Error ? `${e.name}${'code' in e ? ` ${String(e.code)}` : ''}` : 'unknown error')
