import { neon } from '@neondatabase/serverless'

// Created lazily so the app can build before DATABASE_URI is configured.
let client = null
export function sql(strings, ...values) {
  client ??= neon(process.env.DATABASE_URI)
  return client(strings, ...values)
}
