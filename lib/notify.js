import { sql } from './db'
import { mentionsIn } from './mentions'

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// Emails everyone @mentioned in a message (except the author). Uses the email on their
// Sourcing Board account, or their DevBoard email for linked accounts. Best-effort:
// a failed email never blocks the message from saving. Returns who was emailed.
export async function notifyMentions({ text, author, card, origin }) {
  const key = process.env.RESEND_API_KEY
  const tagged = mentionsIn(text).filter((u) => u !== author)
  if (!key || !tagged.length) return []

  const rows = await sql`
    SELECT s.username, COALESCE(NULLIF(s.email, ''), d.email) AS email
    FROM sourcing_users s
    LEFT JOIN devboard_users d ON d.username = s.username
    WHERE s.username = ANY(${tagged})
  `
  const recipients = rows.filter((r) => r.email)
  if (!recipients.length) return []

  const link = `${origin}/?card=${card.id}`
  const summary = (card.notes || '').split('\n')[0].slice(0, 80) || `Card #${card.id}`
  const from = process.env.RESEND_FROM_EMAIL || 'Sourcing Board <onboarding@resend.dev>'

  const results = await Promise.allSettled(
    recipients.map(async (r) => {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from,
          to: r.email,
          subject: `${author} tagged you on the Sourcing Board: ${summary}`,
          html: `
            <div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:14px;color:#111">
              <p><b>${escapeHtml(author)}</b> tagged you on a Sourcing Board card:</p>
              <p style="color:#555;margin:0 0 8px">${escapeHtml(summary)}</p>
              <blockquote style="border-left:3px solid #ddd;margin:0;padding:4px 12px;color:#333;white-space:pre-wrap">${escapeHtml(text)}</blockquote>
              <p style="margin-top:16px"><a href="${link}" style="background:#111;color:#fff;padding:8px 14px;border-radius:6px;text-decoration:none">Open the card</a></p>
            </div>`,
          text: `${author} tagged you on a Sourcing Board card (${summary}):\n\n${text}\n\nOpen it: ${link}`,
        }),
      })
      if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`)
      return r.username
    }),
  )
  results.filter((r) => r.status === 'rejected').forEach((r) => console.error('Mention email failed:', r.reason))
  return results.filter((r) => r.status === 'fulfilled').map((r) => r.value)
}
