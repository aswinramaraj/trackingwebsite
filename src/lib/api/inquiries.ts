/**
 * Typed client for the one public endpoint this site uses:
 *   POST /api/v1/inquiries   (tracker-app/src/api/routes/inquiries.js)
 * The browser calls it directly so the backend's per-visitor rate limit works.
 */
import { site } from '@/lib/site'

export type ContactInquiry = { kind: 'contact'; name: string; email: string; phone?: string; message: string }

type ApiError = { error?: { code?: string; message?: string } }
export type InquiryResult = { ok: true; id: string } | { ok: false; reason: 'unconfigured' | 'network' | 'limited' | 'rejected'; message: string }

export const inquiriesEnabled = site.apiUrl !== null

export async function sendInquiry(body: ContactInquiry): Promise<InquiryResult> {
  if (!site.apiUrl) return { ok: false, reason: 'unconfigured', message: 'This form is not connected yet.' }
  try {
    const res = await fetch(`${site.apiUrl}/api/v1/inquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    })
    const json = (await res.json().catch(() => ({}))) as { data?: { id?: string } } & ApiError
    if (res.ok) return { ok: true, id: String(json.data?.id ?? '') }
    if (res.status === 429) return { ok: false, reason: 'limited', message: 'Too many messages from this connection. Please try again in an hour.' }
    return { ok: false, reason: 'rejected', message: json.error?.message ?? 'The message was not accepted. Check the fields and try again.' }
  } catch {
    return { ok: false, reason: 'network', message: 'We could not reach the server. Your message was not sent. Please try again.' }
  }
}
