'use client'
import { useState, type FormEvent } from 'react'
import { buttonClass } from '@/components/ui'
import { parseInquiry, TOPICS, VEHICLES, type InquiryErrors } from '@/lib/inquiry'
import { site } from '@/lib/site'

const field = 'mt-2 block min-h-12 w-full rounded-[3px] border border-line bg-coal px-4 py-3 text-white placeholder:text-mute/70 focus:border-signal'
type Reply = { error?: { message?: string; fields?: InquiryErrors } }

export function ContactForm({ connected }: { connected: boolean }) {
  const [errors, setErrors] = useState<InquiryErrors>({}), [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle'), [problem, setProblem] = useState('')

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const show = (bad: InquiryErrors) => { setErrors(bad); form.querySelector<HTMLElement>(`[name=${Object.keys(bad)[0]}]`)?.focus() }
    const { value, errors: bad } = parseInquiry(Object.fromEntries(new FormData(form)))
    setErrors({}); setProblem('')
    if (bad) return show(bad)
    setState('sending')
    try {
      const res = await fetch('/api/inquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value), signal: AbortSignal.timeout(20_000) })
      if (res.ok) return setState('sent')
      const { error } = (await res.json().catch(() => ({}))) as Reply
      if (error?.fields) show(error.fields)
      setProblem(error?.message ?? 'Your message was not accepted. Please try again.')
    } catch {
      setProblem('We could not confirm that your message was sent. Check your connection and try again.')
    }
    setState('idle')
  }

  if (state === 'sent') return <div role="status" className="border border-signal/50 p-8"><h2 className="text-3xl">Message sent</h2><p className="mt-3 text-mute">Thank you. We will reply to the email address you gave.</p></div>

  const input = (name: 'name' | 'email' | 'phone', label: string, props: React.ComponentProps<'input'>) => (
    <div><label htmlFor={name}>{label}</label><input id={name} name={name} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-e` : undefined} className={field} {...props} />{errors[name] && <p id={`${name}-e`} className="mt-2 text-alert">{errors[name]}</p>}</div>
  )
  return (
    <form noValidate onSubmit={submit} className="grid gap-6">
      {!connected && <p role="note" className="border border-amber/50 p-4 text-amber">This form is not connected yet, so messages cannot be sent from this preview.{site.email && ` Please email ${site.email}.`}</p>}
      {input('name', 'Name', { autoComplete: 'name', maxLength: 80 })}
      <div className="grid gap-6 sm:grid-cols-2">{input('email', 'Email', { type: 'email', autoComplete: 'email' })}{input('phone', 'Phone (optional)', { type: 'tel', autoComplete: 'tel' })}</div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div><label htmlFor="topic">I want to</label><select id="topic" name="topic" className={field}>{TOPICS.map((x) => <option key={x}>{x}</option>)}</select></div>
        <div><label htmlFor="vehicles">Vehicles</label><select id="vehicles" name="vehicles" className={field}>{VEHICLES.map((x) => <option key={x}>{x}</option>)}</select></div>
      </div>
      <div><label htmlFor="message">Message</label><textarea id="message" name="message" rows={5} maxLength={2000} aria-invalid={!!errors.message} aria-describedby={errors.message ? 'message-e' : undefined} className={field} />{errors.message && <p id="message-e" className="mt-2 text-alert">{errors.message}</p>}</div>
      {problem && <p role="alert" className="border border-alert/60 p-4 text-alert">{problem}</p>}
      <button type="submit" disabled={state === 'sending' || !connected} className={`${buttonClass()} justify-self-start disabled:cursor-not-allowed disabled:opacity-50`}>{state === 'sending' ? 'Sending' : 'Send message'}</button>
    </form>
  )
}
