'use client'
import { useState, type FormEvent } from 'react'
import { buttonClass } from '@/components/ui'
import { inquiriesEnabled, sendInquiry } from '@/lib/api/inquiries'
import { site } from '@/lib/site'

const field = 'mt-2 block min-h-12 w-full rounded-[3px] border border-line bg-midnight px-4 py-3 text-white placeholder:text-mute/70 focus:border-cyan'
const PHONE = /^[+\d][\d\s-]{6,19}$/
type Errors = Partial<Record<'name' | 'email' | 'phone' | 'message', string>>

export function ContactForm() {
  const [errors, setErrors] = useState<Errors>({}), [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle'), [problem, setProblem] = useState('')

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget, d = new FormData(form), get = (k: string) => String(d.get(k) ?? '').trim()
    const name = get('name'), email = get('email'), phone = get('phone'), message = get('message')
    const bad: Errors = {}
    if (!name) bad.name = 'Enter your name.'
    if (!/^\S+@\S+\.\S+$/.test(email)) bad.email = 'Enter an email address like name@example.com.'
    if (phone && !PHONE.test(phone)) bad.phone = 'Enter a phone number using digits, spaces or dashes.'
    if (message.length < 5) bad.message = 'Tell us a little about what you need.'
    setErrors(bad); setProblem('')
    const first = Object.keys(bad)[0]
    if (first) { form.querySelector<HTMLElement>(`[name=${first}]`)?.focus(); return }
    setState('sending')
    const res = await sendInquiry({ kind: 'contact', name, email, ...(phone && { phone }), message: `[Website: ${get('topic')}, ${get('vehicles')}]\n${message}` })
    if (res.ok) setState('sent'); else { setState('idle'); setProblem(res.message) }
  }

  if (state === 'sent') return <div role="status" className="border border-cyan/50 p-8"><h2 className="text-3xl">Message sent</h2><p className="mt-3 text-mute">Thank you. We will reply to the email address you gave.</p></div>

  const input = (name: keyof Errors, label: string, props: React.ComponentProps<'input'>) => (
    <div><label htmlFor={name}>{label}</label><input id={name} name={name} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-e` : undefined} className={field} {...props} />{errors[name] && <p id={`${name}-e`} className="mt-2 text-alert">{errors[name]}</p>}</div>
  )
  return (
    <form noValidate onSubmit={submit} className="grid gap-6">
      {!inquiriesEnabled && <p role="note" className="border border-amber/50 p-4 text-amber">This form is not connected yet, so messages cannot be sent from this preview.{site.email && ` Please email ${site.email}.`}</p>}
      {input('name', 'Name', { autoComplete: 'name', maxLength: 80 })}
      <div className="grid gap-6 sm:grid-cols-2">{input('email', 'Email', { type: 'email', autoComplete: 'email' })}{input('phone', 'Phone (optional)', { type: 'tel', autoComplete: 'tel' })}</div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div><label htmlFor="topic">I want to</label><select id="topic" name="topic" className={field}><option>Request a demo</option><option>Get a price</option><option>Ask a question</option></select></div>
        <div><label htmlFor="vehicles">Vehicles</label><select id="vehicles" name="vehicles" className={field}><option>1 vehicle</option><option>2 to 10 vehicles</option><option>11 to 50 vehicles</option><option>More than 50 vehicles</option></select></div>
      </div>
      <div><label htmlFor="message">Message</label><textarea id="message" name="message" rows={5} maxLength={1800} aria-invalid={!!errors.message} aria-describedby={errors.message ? 'message-e' : undefined} className={field} />{errors.message && <p id="message-e" className="mt-2 text-alert">{errors.message}</p>}</div>
      {problem && <p role="alert" className="border border-alert/60 p-4 text-alert">{problem}</p>}
      <button type="submit" disabled={state === 'sending' || !inquiriesEnabled} className={`${buttonClass()} justify-self-start disabled:cursor-not-allowed disabled:opacity-50`}>{state === 'sending' ? 'Sending' : 'Send message'}</button>
    </form>
  )
}
