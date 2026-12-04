import { scryptSync, timingSafeEqual } from 'crypto'

export function verifyPassword(password, stored) {
  const [salt, hash] = (stored || '').split(':')
  if (!salt || !hash) return false
  const hashBuffer = Buffer.from(hash, 'hex')
  const suppliedBuffer = scryptSync(password, salt, 64)
  if (hashBuffer.length !== suppliedBuffer.length) return false
  return timingSafeEqual(hashBuffer, suppliedBuffer)
}
