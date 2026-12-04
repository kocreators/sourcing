import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { sql } from '@/lib/db'
import { requireAdmin } from '@/lib/auth'
import { hashPassword } from '@/lib/passwords'
import { ROLES, toUser, findSourcingUser, findDevboardUser } from '@/lib/users'

const unauthorized = () => NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
const bad = (error, status = 400) => NextResponse.json({ error }, { status })

export async function GET() {
  if (!(await requireAdmin(await cookies()))) return unauthorized()

  const users = await sql`
    SELECT s.*, CASE WHEN s.password_hash IS NULL THEN d.email END AS devboard_email
    FROM sourcing_users s LEFT JOIN devboard_users d ON d.username = s.username
    ORDER BY s.created_date ASC
  `
  // DevBoard users who don't have Sourcing access yet, for the "existing user" picker.
  const available = await sql`
    SELECT d.username FROM devboard_users d
    WHERE NOT EXISTS (SELECT 1 FROM sourcing_users s WHERE s.username = d.username)
    ORDER BY d.username ASC
  `
  return NextResponse.json({ users: users.map(toUser), devboardUsers: available.map((r) => r.username) })
}

export async function POST(req) {
  if (!(await requireAdmin(await cookies()))) return unauthorized()

  const body = await req.json()
  const username = String(body.username || '').trim()
  const role = ROLES.includes(body.role) ? body.role : 'member'
  const email = String(body.email || '').trim() || null
  if (!username) return bad('Username is required')
  if (await findSourcingUser(username)) return bad('That user already has Sourcing Board access', 409)

  if (body.type === 'devboard') {
    if (!(await findDevboardUser(username))) return bad('No DevBoard user with that username', 404)
    const rows = await sql`
      INSERT INTO sourcing_users (username, email, role)
      VALUES (${username}, ${email}, ${role})
      RETURNING *
    `
    return NextResponse.json(toUser(rows[0]), { status: 201 })
  }

  const password = String(body.password || '')
  if (password.length < 8) return bad('Password must be at least 8 characters')
  if (await findDevboardUser(username)) {
    return bad('That username belongs to a DevBoard user. Use "Existing DevBoard user" instead.', 409)
  }
  const rows = await sql`
    INSERT INTO sourcing_users (username, email, role, password_hash)
    VALUES (${username}, ${email}, ${role}, ${hashPassword(password)})
    RETURNING *
  `
  return NextResponse.json(toUser(rows[0]), { status: 201 })
}
