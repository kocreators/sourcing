import { neon } from '@neondatabase/serverless'

// DATABASE_URI is set by hand; DATABASE_URL comes from connecting the
// Neon store in Vercel's Storage tab. Either one works.
const connectionString = () => process.env.DATABASE_URI || process.env.DATABASE_URL

// Created lazily so the app can build before the database is configured.
let client = null
export function sql(strings, ...values) {
  client ??= neon(connectionString())
  return client(strings, ...values)
}
