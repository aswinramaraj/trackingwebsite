/** The contact form's rules, shared by the form and by POST /api/inquiries. */
export const TOPICS = ['Request a demo', 'Get a price', 'Ask a question'] as const
export const VEHICLES = ['1 vehicle', '2 to 10 vehicles', '11 to 50 vehicles', 'More than 50 vehicles'] as const

export type Inquiry = { name: string; email: string; phone: string | null; topic: (typeof TOPICS)[number]; vehicles: (typeof VEHICLES)[number]; message: string }
export type InquiryErrors = Partial<Record<keyof Inquiry, string>>

/** Accepts anything. Only plain strings get through, so no database operators can be smuggled in. */
export function parseInquiry(input: unknown): { value: Inquiry; errors: null } | { value: null; errors: InquiryErrors } {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
  const text = (k: keyof Inquiry) => { const v = raw[k]; return typeof v === 'string' ? v.trim() : '' }
  const name = text('name'), email = text('email').toLowerCase(), phone = text('phone'), message = text('message')
  const topic = TOPICS.find((x) => x === raw.topic), vehicles = VEHICLES.find((x) => x === raw.vehicles)
  const errors: InquiryErrors = {}
  if (!name || name.length > 80) errors.name = name ? 'Use 80 characters or fewer.' : 'Enter your name.'
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter an email address like name@example.com.'
  if (phone && !/^[+\d][\d\s-]{6,19}$/.test(phone)) errors.phone = 'Enter a phone number using digits, spaces or dashes.'
  if (message.length < 5) errors.message = 'Tell us a little about what you need.'
  else if (message.length > 2000) errors.message = 'Use 2,000 characters or fewer.'
  if (!topic) errors.topic = 'Choose one of the options.'
  if (!vehicles) errors.vehicles = 'Choose one of the options.'
  if (!topic || !vehicles || Object.keys(errors).length) return { value: null, errors }
  return { value: { name, email, phone: phone || null, topic, vehicles, message }, errors: null }
}
