'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Modal from '@/components/Modal'

const COLUMNS = [
  { key: 'pending', label: 'Pending', dot: 'bg-amber-500' },
  { key: 'in_process', label: 'In Process', dot: 'bg-blue-500' },
  { key: 'paid', label: 'Paid', dot: 'bg-green-500' },
]

const money = (n) =>
  n == null ? null : n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 })

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '')

function CardForm({ initial, submitLabel, onSubmit, onCancel, onDelete }) {
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [price, setPrice] = useState(initial?.price ?? '')
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await onSubmit({ notes, price })
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Notes</label>
        <textarea
          autoFocus
          rows={5}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Supplier, item, quantity, details…"
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Price</label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">$</span>
          <input
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="0.00"
            className="w-full border border-gray-300 rounded-lg pl-7 pr-3 py-2 text-sm text-gray-900"
          />
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={saving}
          className="bg-gray-900 text-white text-sm font-medium px-4 py-2 rounded-lg disabled:opacity-60"
        >
          {saving ? 'Saving…' : submitLabel}
        </button>
        <button type="button" onClick={onCancel} className="text-sm text-gray-500 hover:text-gray-800 px-2">
          Cancel
        </button>
        {onDelete && (
          <button type="button" onClick={onDelete} className="ml-auto text-sm text-red-500 hover:underline">
            Delete
          </button>
        )}
      </div>
    </form>
  )
}

function Card({ card, onDragStart, onOpen, onMove }) {
  const idx = COLUMNS.findIndex((c) => c.key === card.status)
  const prev = COLUMNS[idx - 1]
  const next = COLUMNS[idx + 1]

  return (
    <div
      draggable
      onDragStart={() => onDragStart(card.id)}
      className="bg-white border border-gray-200 rounded-lg p-3 cursor-grab active:cursor-grabbing"
    >
      <button onClick={() => onOpen(card)} className="block w-full text-left">
        {card.notes ? (
          <p className="text-sm text-gray-900 whitespace-pre-wrap break-words line-clamp-4">{card.notes}</p>
        ) : (
          <p className="text-sm text-gray-400 italic">No notes</p>
        )}
        <div className="flex items-center justify-between mt-2">
          <span className={`text-sm font-semibold ${card.price == null ? 'text-gray-300' : 'text-gray-900'}`}>
            {card.price == null ? 'No price' : money(card.price)}
          </span>
          <span className="text-[11px] text-gray-400">{fmtDate(card.created_date)}</span>
        </div>
      </button>
      <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100">
        {prev ? (
          <button onClick={() => onMove(card, prev.key)} className="text-[11px] text-gray-500 hover:text-gray-900">
            ← {prev.label}
          </button>
        ) : (
          <span />
        )}
        {next && (
          <button onClick={() => onMove(card, next.key)} className="text-[11px] font-medium text-gray-700 hover:text-gray-900">
            {next.label} →
          </button>
        )}
      </div>
    </div>
  )
}

export default function SourcingBoard() {
  const [cards, setCards] = useState(null)
  const [me, setMe] = useState(null)
  const [search, setSearch] = useState('')
  const [dragId, setDragId] = useState(null)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState(null)
  const [loadError, setLoadError] = useState(null)

  const load = () =>
    fetch('/api/cards')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Could not load cards'))))
      .then(setCards)
      .catch((e) => setLoadError(e.message))

  useEffect(() => {
    load()
    fetch('/api/auth/me').then((r) => r.json()).then(setMe)
  }, [])

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    window.location.href = '/login'
  }

  const request = async (url, method, body) => {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || 'Something went wrong')
    return data
  }

  const replace = (card) => setCards((prev) => prev.map((c) => (c.id === card.id ? card : c)))

  const move = async (card, status) => {
    if (card.status === status) return
    replace({ ...card, status })
    try {
      replace(await request(`/api/cards/${card.id}`, 'PATCH', { status }))
    } catch {
      replace(card)
    }
  }

  const create = async (fields) => {
    const card = await request('/api/cards', 'POST', { ...fields, status: 'pending' })
    setCards((prev) => [card, ...prev])
    setAdding(false)
  }

  const save = async (fields) => {
    replace(await request(`/api/cards/${editing.id}`, 'PATCH', fields))
    setEditing(null)
  }

  const remove = async () => {
    if (!window.confirm('Delete this card?')) return
    await request(`/api/cards/${editing.id}`, 'DELETE')
    setCards((prev) => prev.filter((c) => c.id !== editing.id))
    setEditing(null)
  }

  const grouped = useMemo(() => {
    const q = search.toLowerCase()
    const list = (cards || []).filter((c) => !q || c.notes.toLowerCase().includes(q) || String(c.price ?? '').includes(q))
    return Object.fromEntries(COLUMNS.map((col) => [col.key, list.filter((c) => c.status === col.key)]))
  }, [cards, search])

  const total = (key) => grouped[key]?.reduce((sum, c) => sum + (c.price || 0), 0) || 0

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-gray-900 text-white px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-lg">📦</span>
          <h1 className="text-lg font-bold">Sourcing Board</h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setAdding(true)}
            className="bg-white text-gray-900 text-sm font-medium px-3 py-1.5 rounded-lg"
          >
            + New Card
          </button>
          {me?.role === 'admin' && (
            <Link href="/admin" className="text-sm text-gray-300 hover:text-white">
              ⚙️ Admin
            </Link>
          )}
          {me?.username && (
            <div className="flex items-center gap-2 bg-gray-800 rounded-full pl-1 pr-3 py-1">
              <span className="w-6 h-6 rounded-full bg-gray-600 flex items-center justify-center text-xs font-bold">
                {me.username[0].toUpperCase()}
              </span>
              <span className="text-sm">{me.username}</span>
            </div>
          )}
          <button onClick={logout} className="text-sm text-gray-300 hover:text-white">
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 w-full">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search cards..."
          className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm bg-white text-gray-900 mb-6"
        />

        {loadError ? (
          <p className="text-red-600 text-sm">{loadError}</p>
        ) : !cards ? (
          <p className="text-gray-500">Loading…</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {COLUMNS.map((col) => (
              <div
                key={col.key}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  const card = cards.find((c) => c.id === dragId)
                  if (card) move(card, col.key)
                  setDragId(null)
                }}
                className="bg-gray-100 rounded-xl p-3 min-h-[200px] min-w-0"
              >
                <div className="flex items-center gap-2 px-1 mb-3">
                  <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                  <h2 className="text-xs font-bold uppercase tracking-wide text-gray-700">{col.label}</h2>
                  <span className="text-xs text-gray-400">{grouped[col.key].length}</span>
                  <span className="text-xs font-medium text-gray-500 ml-auto">{money(total(col.key))}</span>
                </div>
                <div className="space-y-2">
                  {grouped[col.key].map((card) => (
                    <Card key={card.id} card={card} onDragStart={setDragId} onOpen={setEditing} onMove={move} />
                  ))}
                  {col.key === 'pending' && (
                    <button
                      onClick={() => setAdding(true)}
                      className="w-full text-sm text-gray-500 hover:text-gray-900 hover:bg-gray-200 rounded-lg py-2"
                    >
                      + Add card
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {adding && (
        <Modal onClose={() => setAdding(false)}>
          <div className="p-5">
            <h2 className="font-semibold text-lg text-gray-900 mb-4">New card</h2>
            <CardForm submitLabel="Add to Pending" onSubmit={create} onCancel={() => setAdding(false)} />
          </div>
        </Modal>
      )}

      {editing && (
        <Modal onClose={() => setEditing(null)}>
          <div className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-lg text-gray-900">Edit card</h2>
              <span className="text-xs text-gray-400">
                {editing.created_by ? `Added by ${editing.created_by} · ` : ''}
                {fmtDate(editing.created_date)}
              </span>
            </div>
            <CardForm
              initial={editing}
              submitLabel="Save"
              onSubmit={save}
              onCancel={() => setEditing(null)}
              onDelete={remove}
            />
          </div>
        </Modal>
      )}
    </div>
  )
}
