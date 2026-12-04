import { sql } from './db'
import { verifyPassword } from './passwords'

export const ROLES = ['admin', 'member']

// Who can use the Sourcing Board. Two kinds of account:
//  - linked:   password_hash is NULL; the person signs in with their DevBoard
//              password (looked up in devboard_users).
//  - sourcing: has its own password_hash; works here only, not on DevBoard.
let ready = null
export function ensureUsersTable() {
  ready ??= (async () => {
    await sql`
      CREATE TABLE IF NOT EXISTS sourcing_users (
        id BIGSERIAL PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        email TEXT,
        password_hash TEXT,
        role TEXT NOT NULL DEFAULT 'member',
        created_date TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_date TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `
    // First run only: DevBoard admins become Sourcing admins so nobody is locked out.
    await sql`
      INSERT INTO sourcing_users (username, role)
      SELECT username, 'admin' FROM devboard_users
      WHERE role = 'admin' AND NOT EXISTS (SELECT 1 FROM sourcing_users)
      ON CONFLICT (username) DO NOTHING
    `
  })().catch((err) => {
    ready = null
    throw err
  })
  return ready
}

export function toUser(row) {
  return {
    id: String(row.id),
    username: row.username,
    email: row.email,
    role: row.role,
    account: row.password_hash ? 'sourcing' : 'devboard',
    devboard_email: row.devboard_email || null,
    created_date: row.created_date,
  }
}

export async function findSourcingUser(username) {
  await ensureUsersTable()
  const rows = await sql`SELECT * FROM sourcing_users WHERE username = ${username}`
  return rows[0] || null
}

export async function findDevboardUser(username) {
  const rows = await sql`SELECT username, password_hash FROM devboard_users WHERE username = ${username}`
  return rows[0] || null
}

export async function verifyLogin(username, password) {
  const user = await findSourcingUser(username)
  if (!user) return null
  let hash = user.password_hash
  if (!hash) hash = (await findDevboardUser(username))?.password_hash
  if (!verifyPassword(password, hash)) return null
  return { username: user.username, role: user.role }
}
