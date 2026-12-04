import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { sql } from '@/lib/db'
import { getSession } from '@/lib/auth'
import { ensureTable, loadCard } from '@/lib/cards'
import { notifyMentions } from '@/lib/notify'

export async function POST(req, { params }) {
  const session = await getSession(await cookies())
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  await ensureTable()
  const { id } = await params

  const { text } = await req.json()
  const message = String(text || '').trim()
  if (!message) return NextResponse.json({ error: 'Write a message first' }, { status: 400 })

  const card = (await sql`SELECT id, notes FROM sourcing_cards WHERE id = ${id}`)[0]
  if (!card) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  await sql`INSERT INTO sourcing_card_comments (card_id, author, text) VALUES (${id}, ${session.username}, ${message})`
  await sql`UPDATE sourcing_cards SET updated_date = now() WHERE id = ${id}`
  try {
    const origin = `https://${req.headers.get('host')}`
    await notifyMentions({ text: message, author: session.username, card, origin })
  } catch (err) {
    console.error('Mention emails failed:', err)
  }
  return NextResponse.json(await loadCard(id), { status: 201 })
}
