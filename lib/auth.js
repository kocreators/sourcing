import { SignJWT, jwtVerify } from 'jose'
import { findSourcingUser } from './users'

export { verifyLogin } from './users'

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

// Checks the database on every call, so removing someone's access or
// changing their role takes effect immediately, not when their cookie expires.
export async function getSession(cookieStore) {
  const token = cookieStore.get('session')?.value
  if (!token) return null
  let payload
  try {
    payload = await verifyToken(token)
  } catch {
    return null
  }
  const user = await findSourcingUser(payload.username)
  if (!user) return null
  return { username: user.username, role: user.role }
}

export async function requireAdmin(cookieStore) {
  const session = await getSession(cookieStore)
  return session?.role === 'admin' ? session : null
}
