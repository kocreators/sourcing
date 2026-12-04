import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { del } from '@vercel/blob'
import { sql } from '@/lib/db'
import { getSession } from '@/lib/auth'
import { ensureTable, loadCard, parsePrice, STATUSES } from '@/lib/cards'

export async function PATCH(req, { params }) {
  if (!(await getSession(await cookies()))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  await ensureTable()
  const { id } = await params
  const body = await req.json()

  const current = (await sql`SELECT * FROM sourcing_cards WHERE id = ${id}`)[0]
  if (!current) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const notes = 'notes' in body ? String(body.notes ?? '').trim() : current.notes
  const price = 'price' in body ? parsePrice(body.price) : current.price
  const status = 'status' in body ? body.status : current.status
  if (price === undefined) return NextResponse.json({ error: 'Price must be a number' }, { status: 400 })
  if (!STATUSES.includes(status)) return NextResponse.json({ error: 'Invalid status' }, { status: 400 })

  await sql`
    UPDATE sourcing_cards
    SET notes = ${notes}, price = ${price}, status = ${status}, updated_date = now()
    WHERE id = ${id}
  `
  return NextResponse.json(await loadCard(id))
}

export async function DELETE(_req, { params }) {
  if (!(await getSession(await cookies()))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  await ensureTable()
  const { id } = await params
  const images = await sql`SELECT url FROM sourcing_card_images WHERE card_id = ${id}`
  await sql`DELETE FROM sourcing_cards WHERE id = ${id}`
  if (images.length) await del(images.map((i) => i.url)).catch((err) => console.error('Blob delete failed:', err))
  return NextResponse.json({ success: true })
}
