import { sql } from './db'

export const STATUSES = ['pending', 'in_process', 'paid']

let ready = null
// Creates the table on first use so a fresh deploy needs no manual migration.
export function ensureTable() {
  ready ??= sql`
    CREATE TABLE IF NOT EXISTS sourcing_cards (
      id BIGSERIAL PRIMARY KEY,
      notes TEXT NOT NULL DEFAULT '',
      price NUMERIC(12, 2),
      status TEXT NOT NULL DEFAULT 'pending',
      created_by TEXT,
      created_date TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_date TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `.catch((err) => {
    ready = null
    throw err
  })
  return ready
}

export function toCard(row) {
  return {
    id: String(row.id),
    notes: row.notes,
    price: row.price == null ? null : Number(row.price),
    status: row.status,
    created_by: row.created_by,
    created_date: row.created_date,
    updated_date: row.updated_date,
  }
}

// Accepts "", null, "1,250.50", "$40" -> number or null; returns undefined when invalid.
export function parsePrice(v) {
  if (v === null || v === undefined || v === '') return null
  const n = Number(String(v).replace(/[$,\s]/g, ''))
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : undefined
}
