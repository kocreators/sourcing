import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { del } from '@vercel/blob'
import { sql } from '@/lib/db'
import { getSession } from '@/lib/auth'
import { ensureTable, loadCard } from '@/lib/cards'

export async function DELETE(_req, { params }) {
  if (!(await getSession(await cookies()))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  await ensureTable()
  const { id, imageId } = await params

  const rows = await sql`DELETE FROM sourcing_card_images WHERE id = ${imageId} AND card_id = ${id} RETURNING url`
  if (!rows[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await del(rows[0].url).catch((err) => console.error('Blob delete failed:', err))
  return NextResponse.json(await loadCard(id))
}
