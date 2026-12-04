import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { sql } from '@/lib/db'
import { getSession } from '@/lib/auth'
import { ensureTable, loadCard } from '@/lib/cards'

// Authors can delete their own messages; admins can delete any.
export async function DELETE(_req, { params }) {
  const session = await getSession(await cookies())
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  await ensureTable()
  const { id, commentId } = await params

  const comment = (await sql`SELECT author FROM sourcing_card_comments WHERE id = ${commentId} AND card_id = ${id}`)[0]
  if (!comment) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (comment.author !== session.username && session.role !== 'admin') {
    return NextResponse.json({ error: 'You can only delete your own messages' }, { status: 403 })
  }
  await sql`DELETE FROM sourcing_card_comments WHERE id = ${commentId}`
  return NextResponse.json(await loadCard(id))
}
