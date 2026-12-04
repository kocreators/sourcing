import { sql } from './db'

export const STATUSES = ['pending', 'in_process', 'paid']

let ready = null
// Creates the tables on first use so a fresh deploy needs no manual migration.
export function ensureTable() {
  ready ??= (async () => {
    await sql`
      CREATE TABLE IF NOT EXISTS sourcing_cards (
        id BIGSERIAL PRIMARY KEY,
        notes TEXT NOT NULL DEFAULT '',
        price NUMERIC(12, 2),
        status TEXT NOT NULL DEFAULT 'pending',
        created_by TEXT,
        created_date TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_date TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `
    await sql`
      CREATE TABLE IF NOT EXISTS sourcing_card_images (
        id BIGSERIAL PRIMARY KEY,
        card_id BIGINT NOT NULL REFERENCES sourcing_cards(id) ON DELETE CASCADE,
        url TEXT NOT NULL,
        uploaded_by TEXT,
        created_date TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `
    await sql`
      CREATE TABLE IF NOT EXISTS sourcing_card_comments (
        id BIGSERIAL PRIMARY KEY,
        card_id BIGINT NOT NULL REFERENCES sourcing_cards(id) ON DELETE CASCADE,
        author TEXT NOT NULL,
        text TEXT NOT NULL,
        created_date TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `
  })().catch((err) => {
    ready = null
    throw err
  })
  return ready
}

export const toImage = (r) => ({ id: String(r.id), url: r.url, uploaded_by: r.uploaded_by, created_date: r.created_date })

export const toComment = (r) => ({ id: String(r.id), author: r.author, text: r.text, created_date: r.created_date })

export function toCard(row, images = [], comments = []) {
  return {
    id: String(row.id),
    notes: row.notes,
    price: row.price == null ? null : Number(row.price),
    status: row.status,
    created_by: row.created_by,
    created_date: row.created_date,
    updated_date: row.updated_date,
    images,
    comments,
  }
}

// One card with its images and comments, for responses after an edit.
export async function loadCard(id) {
  const row = (await sql`SELECT * FROM sourcing_cards WHERE id = ${id}`)[0]
  if (!row) return null
  const images = await sql`SELECT * FROM sourcing_card_images WHERE card_id = ${id} ORDER BY created_date ASC`
  const comments = await sql`SELECT * FROM sourcing_card_comments WHERE card_id = ${id} ORDER BY created_date ASC`
  return toCard(row, images.map(toImage), comments.map(toComment))
}

// Accepts "", null, "1,250.50", "$40" -> number or null; returns undefined when invalid.
export function parsePrice(v) {
  if (v === null || v === undefined || v === '') return null
  const n = Number(String(v).replace(/[$,\s]/g, ''))
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : undefined
}
