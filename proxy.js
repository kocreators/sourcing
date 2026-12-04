import { NextResponse } from 'next/server'
import { jwtVerify } from 'jose'

const secret = () => new TextEncoder().encode(process.env.AUTH_SECRET)
const PUBLIC_PATHS = ['/login']

export async function proxy(req) {
  const { pathname } = req.nextUrl
  if (PUBLIC_PATHS.includes(pathname) || pathname.startsWith('/api/auth/') || pathname.startsWith('/_next')) {
    return NextResponse.next()
  }

  const token = req.cookies.get('session')?.value
  let payload = null
  if (token) {
    try {
      ;({ payload } = await jwtVerify(token, secret()))
    } catch {
      // invalid/expired
    }
  }

  if (!payload && pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!payload) {
    // Remember where they were going (e.g. a card linked from an email).
    const login = new URL('/login', req.url)
    const next = pathname + req.nextUrl.search
    if (next !== '/') login.searchParams.set('next', next)
    return NextResponse.redirect(login)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
