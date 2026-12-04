import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { sql } from '@/lib/db'
import { getSession } from '@/lib/auth'

// Everyone with Sourcing Board access, for @mentions. No emails or roles beyond what's needed.
export async function GET() {
  if (!(await getSession(await cookies()))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const rows = await sql`SELECT username FROM sourcing_users ORDER BY username ASC`
  return NextResponse.json(rows.map((r) => r.username))
}
