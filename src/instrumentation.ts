/** Runs once when the server starts: every 5 minutes, retry enquiry emails that have not gone out. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { sendPending } = await import('@/lib/server/mail')
  const g = globalThis as typeof globalThis & { fleetindiaMailTimer?: NodeJS.Timeout }
  let busy = false
  const run = async () => { if (busy) return; busy = true; try { await sendPending() } finally { busy = false } }
  clearInterval(g.fleetindiaMailTimer)
  g.fleetindiaMailTimer = setInterval(run, 5 * 60_000)
  setTimeout(run, 10_000).unref()
}
