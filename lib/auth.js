import { SignJWT, jwtVerify } from 'jose'
import { sql } from './db'
import { verifyPassword } from './passwords'

const secret = () => new TextEncoder().encode(process.env.AUTH_SECRET)

export async function signToken(payload, expiresIn) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(secret())
}

export async function verifyToken(token) {
  const { payload } = await jwtVerify(token, secret())
  return payload
}

export async function getSession(cookieStore) {
  const token = cookieStore.get('session')?.value
  if (!token) return null
  try {
    const payload = await verifyToken(token)
    return { username: payload.username, role: payload.role }
  } catch {
    return null
  }
}

// Logins are shared with DevBoard: same database, same users table.
export async function findUser(username) {
  const rows = await sql`SELECT id, username, password_hash, role FROM devboard_users WHERE username = ${username}`
  return rows[0] || null
}

export async function verifyLogin(username, password) {
  const user = await findUser(username)
  if (!user) return null
  if (!verifyPassword(password, user.password_hash)) return null
  return { id: user.id, username: user.username, role: user.role }
}
