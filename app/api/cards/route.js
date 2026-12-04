import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { sql } from '@/lib/db'
import { getSession } from '@/lib/auth'
import { ensureTable, toCard, parsePrice, STATUSES } from '@/lib/cards'

export async function GET() {
  if (!(await getSession(await cookies()))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  await ensureTable()
  const rows = await sql`SELECT * FROM sourcing_cards ORDER BY created_date DESC`
  return NextResponse.json(rows.map(toCard))
}

export async function POST(req) {
  const session = await getSession(await cookies())
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  await ensureTable()

  const body = await req.json()
  const notes = String(body.notes ?? '').trim()
  const price = parsePrice(body.price)
  const status = STATUSES.includes(body.status) ? body.status : 'pending'
  if (!notes && price == null) return NextResponse.json({ error: 'Add notes or a price' }, { status: 400 })
  if (price === undefined) return NextResponse.json({ error: 'Price must be a number' }, { status: 400 })

  const rows = await sql`
    INSERT INTO sourcing_cards (notes, price, status, created_by)
    VALUES (${notes}, ${price}, ${status}, ${session.username})
    RETURNING *
  `
  return NextResponse.json(toCard(rows[0]), { status: 201 })
}
