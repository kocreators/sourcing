import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { sql } from '@/lib/db'
import { requireAdmin } from '@/lib/auth'
import { hashPassword } from '@/lib/passwords'
import { ROLES, toUser } from '@/lib/users'

const unauthorized = () => NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
const bad = (error, status = 400) => NextResponse.json({ error }, { status })

async function adminCount() {
  const rows = await sql`SELECT count(*)::int AS n FROM sourcing_users WHERE role = 'admin'`
  return rows[0].n
}

export async function PATCH(req, { params }) {
  if (!(await requireAdmin(await cookies()))) return unauthorized()
  const { id } = await params
  const body = await req.json()

  const target = (await sql`SELECT * FROM sourcing_users WHERE id = ${id}`)[0]
  if (!target) return bad('Not found', 404)

  if ('role' in body) {
    if (!ROLES.includes(body.role)) return bad('Invalid role')
    if (target.role === 'admin' && body.role !== 'admin' && (await adminCount()) <= 1) {
      return bad('There must be at least one admin')
    }
    await sql`UPDATE sourcing_users SET role = ${body.role}, updated_date = now() WHERE id = ${id}`
  }
  if ('email' in body) {
    const email = String(body.email || '').trim() || null
    await sql`UPDATE sourcing_users SET email = ${email}, updated_date = now() WHERE id = ${id}`
  }
  if ('password' in body) {
    if (!target.password_hash) return bad('This person signs in with their DevBoard password. Change it in DevBoard.')
    const password = String(body.password || '')
    if (password.length < 8) return bad('Password must be at least 8 characters')
    await sql`UPDATE sourcing_users SET password_hash = ${hashPassword(password)}, updated_date = now() WHERE id = ${id}`
  }

  const rows = await sql`
    SELECT s.*, CASE WHEN s.password_hash IS NULL THEN d.email END AS devboard_email
    FROM sourcing_users s LEFT JOIN devboard_users d ON d.username = s.username
    WHERE s.id = ${id}
  `
  return NextResponse.json(toUser(rows[0]))
}

export async function DELETE(_req, { params }) {
  const admin = await requireAdmin(await cookies())
  if (!admin) return unauthorized()
  const { id } = await params

  const target = (await sql`SELECT * FROM sourcing_users WHERE id = ${id}`)[0]
  if (!target) return bad('Not found', 404)
  if (target.username === admin.username) return bad("You can't remove your own access")
  if (target.role === 'admin' && (await adminCount()) <= 1) return bad('There must be at least one admin')

  // Only removes Sourcing Board access; a linked DevBoard account is untouched.
  await sql`DELETE FROM sourcing_users WHERE id = ${id}`
  return NextResponse.json({ success: true })
}
