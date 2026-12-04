import { NextResponse } from 'next/server'
import { signToken, verifyLogin } from '@/lib/auth'

export async function POST(req) {
  const { username, password } = await req.json()
  if (!username || !password) {
    return NextResponse.json({ error: 'Username and password required' }, { status: 400 })
  }
  const user = await verifyLogin(username, password)
  if (!user) {
    return NextResponse.json({ error: 'Invalid username or password' }, { status: 401 })
  }

  const session = await signToken({ username: user.username, role: user.role }, '30d')
  const res = NextResponse.json({ success: true })
  res.cookies.set('session', session, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.VERCEL_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
  return res
}
