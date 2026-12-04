import { scryptSync, randomBytes, timingSafeEqual } from 'crypto'

// Same format as DevBoard ("salt:hash", scrypt), so hashes are interchangeable.
export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

export function verifyPassword(password, stored) {
  const [salt, hash] = (stored || '').split(':')
  if (!salt || !hash) return false
  const hashBuffer = Buffer.from(hash, 'hex')
  const suppliedBuffer = scryptSync(password, salt, 64)
  if (hashBuffer.length !== suppliedBuffer.length) return false
  return timingSafeEqual(hashBuffer, suppliedBuffer)
}
