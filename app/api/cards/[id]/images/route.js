import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { put } from '@vercel/blob'
import { sql } from '@/lib/db'
import { getSession } from '@/lib/auth'
import { ensureTable, loadCard } from '@/lib/cards'

// Uploads one image (raw body) to Vercel Blob and attaches it to the card.
// The browser shrinks photos before sending, keeping requests under Vercel's 4.5 MB body limit.
export async function POST(req, { params }) {
  const session = await getSession(await cookies())
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  await ensureTable()
  const { id } = await params

  const card = (await sql`SELECT id FROM sourcing_cards WHERE id = ${id}`)[0]
  if (!card) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const contentType = req.headers.get('content-type') || ''
  if (!contentType.startsWith('image/')) return NextResponse.json({ error: 'Only images can be uploaded' }, { status: 400 })

  let filename = req.headers.get('x-filename') || 'image'
  try {
    filename = decodeURIComponent(filename)
  } catch {
    // use as sent
  }
  const buffer = Buffer.from(await req.arrayBuffer())
  const blob = await put(`cards/${id}/${filename}`, buffer, { access: 'public', contentType, addRandomSuffix: true })

  await sql`
    INSERT INTO sourcing_card_images (card_id, url, uploaded_by)
    VALUES (${id}, ${blob.url}, ${session.username})
  `
  await sql`UPDATE sourcing_cards SET updated_date = now() WHERE id = ${id}`
  return NextResponse.json(await loadCard(id), { status: 201 })
}
