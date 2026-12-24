/**
 * Emails new enquiries to the business through Brevo. Server only.
 * Brevo has two kinds of key and either works: an API key (xkeysib-...) uses its web API, an SMTP key (xsmtpsib-...) its mail server,
 * which also needs the login shown beside the key.
 */
import nodemailer from 'nodemailer'
import type { ObjectId, WithId } from 'mongodb'
import { databaseConfigured, failure, store, type InquiryDoc } from './mongo'

const MINUTE = 60_000, LEASE = 2 * MINUTE
/** Waits after each failed attempt, in minutes. After the last one the message is marked failed. */
const WAITS = [5, 10, 20, 60, 120, 240, 480, 960, 960]

const settings = () => ({ key: process.env.BREVO_API_KEY?.trim(), from: process.env.MAIL_FROM?.trim(), to: process.env.MAIL_TO?.trim(), login: process.env.BREVO_SMTP_LOGIN?.trim() })
const isSmtp = (key?: string) => !!key?.startsWith('xsmtpsib-')
export const mailConfigured = () => { const { key, from, to, login } = settings(); return !!(key && from && to && (login || !isSmtp(key))) }

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const when = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })

async function send(doc: WithId<InquiryDoc>) {
  const { key, from, to, login } = settings()
  const rows = [['Name', doc.name], ['Email', doc.email], ['Phone', doc.phone ?? 'Not given'], ['Wants to', doc.topic], ['Vehicles', doc.vehicles], ['Received', `${when.format(doc.createdAt)} IST`]] as const
  const sender = 'FleetIndia website', subject = `${doc.topic}: ${doc.name} (${doc.vehicles})`.replace(/\s+/g, ' ')
  const text = `${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${doc.message}\n`
  const html = `<div style="font:16px/1.5 Arial,sans-serif;color:#0f0f10;max-width:600px"><h1 style="font-size:20px">New enquiry from the website</h1><table style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="padding:4px 20px 4px 0;color:#5e5e5e">${k}</td><td style="padding:4px 0">${escape(v)}</td></tr>`).join('')}</table><p style="white-space:pre-wrap;border-left:3px solid #2fb46d;padding-left:14px">${escape(doc.message)}</p></div>`
  // "Reply" in the mailbox answers the customer
  if (isSmtp(key)) {
    const mailer = nodemailer.createTransport({ host: 'smtp-relay.brevo.com', port: 2525 /* 587 is blocked on Render's free plan */, requireTLS: true, auth: { user: login!, pass: key! }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 })
    try {
      await mailer.sendMail({ from: { name: sender, address: from! }, to: to!, replyTo: { name: doc.name, address: doc.email }, subject, text, html })
    } catch (e) {
      const { code, responseCode } = e as { code?: string; responseCode?: number }
      throw new Error(`Brevo SMTP ${[code, responseCode].filter(Boolean).join(' ')}`)
    } finally { mailer.close() }
    return
  }
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key!, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: sender, email: from }, to: [{ email: to }], replyTo: { email: doc.email, name: doc.name }, subject, textContent: text, htmlContent: html,
    }),
    signal: AbortSignal.timeout(20_000),
  })
  if (!res.ok) throw new Error(`Brevo ${res.status} ${String(((await res.json().catch(() => null)) as { code?: unknown } | null)?.code ?? '')}`.trim())
  await res.body?.cancel()
}

/** Sends one waiting message: the given one, or the one waiting longest. False when there was nothing to send or sending failed. */
export async function deliver(id?: ObjectId): Promise<boolean> {
  if (!databaseConfigured() || !mailConfigured()) return false // messages wait in the database until the settings are there
  try {
    const { inquiries } = await store(), now = Date.now()
    // claiming and counting in one step, so two processes never send the same message
    const doc = await inquiries.findOneAndUpdate({ ...(id && { _id: id }), 'mail.state': 'pending', 'mail.nextAt': { $lte: new Date(now) } }, { $set: { 'mail.nextAt': new Date(now + LEASE) }, $inc: { 'mail.attempts': 1 } }, { sort: { 'mail.nextAt': 1 }, returnDocument: 'after' })
    if (!doc) return false
    try {
      await send(doc)
    } catch (e) {
      const error = e instanceof Error && e.message.startsWith('Brevo ') ? e.message : failure(e), wait = WAITS[doc.mail.attempts - 1]
      console.error(`enquiry ${doc._id.toHexString()} not emailed (attempt ${doc.mail.attempts}):`, error)
      await inquiries.updateOne({ _id: doc._id }, { $set: { 'mail.error': error, ...(wait ? { 'mail.nextAt': new Date(Date.now() + wait * MINUTE) } : { 'mail.state': 'failed' as const }) } })
      return false
    }
    await inquiries.updateOne({ _id: doc._id }, { $set: { 'mail.state': 'sent', 'mail.sentAt': new Date() }, $unset: { 'mail.error': '' } })
    return true
  } catch (e) {
    console.error('email job stopped:', failure(e))
    return false
  }
}

/** Sends what is waiting, up to 50 a run. Stops at the first failure: the rest would most likely fail the same way. */
export async function sendPending() {
  for (let i = 0; i < 50 && (await deliver()); i++);
}
