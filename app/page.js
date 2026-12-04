'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import Modal from '@/components/Modal'
import CardDetails, { MentionTextarea, uploadPhoto } from '@/components/CardDetails'
import { mentions } from '@/lib/mentions'

const COLUMNS = [
  { key: 'pending', label: 'Pending', dot: 'bg-amber-500' },
  { key: 'in_process', label: 'In Process', dot: 'bg-blue-500' },
  { key: 'paid', label: 'Paid', dot: 'bg-green-500' },
]

const money = (n) =>
  n == null ? null : n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 })

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '')

async function request(url, method, body) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Something went wrong')
  return data
}

function NewCardForm({ me, users, onCreate, onCancel }) {
  const [notes, setNotes] = useState('')
  const [price, setPrice] = useState('')
  const [photos, setPhotos] = useState([]) // { file, preview }
  const [message, setMessage] = useState('')
  const [error, setError] = useState(null)
  const [progress, setProgress] = useState(null)

  // Free the preview URLs when the form closes.
  const photosRef = useRef(photos)
  photosRef.current = photos
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.preview)), [])

  const addPhotos = (fileList) => {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'))
    setPhotos((prev) => [...prev, ...files.map((file) => ({ file, preview: URL.createObjectURL(file) }))])
  }

  const removePhoto = (i) =>
    setPhotos((prev) => {
      URL.revokeObjectURL(prev[i].preview)
      return prev.filter((_, j) => j !== i)
    })

  const submit = async (e) => {
    e.preventDefault()
    if (!notes.trim() && !price && !photos.length && !message.trim()) {
      setError('The card is empty. Add a note, price, photo, or message.')
      return
    }
    setError(null)
    setProgress('Saving card…')
    try {
      await onCreate({ notes, price, message, photos: photos.map((p) => p.file) }, setProgress)
    } catch (err) {
      setError(err.message)
      setProgress(null)
    }
  }

  const busy = progress !== null

  return (
    <form
      onSubmit={submit}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        addPhotos(e.dataTransfer.files)
      }}
      className="space-y-4"
    >
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Notes</label>
        <textarea
          autoFocus
          rows={4}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Supplier, item, quantity, details…"
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900"
        />
      </div>

      <div className="max-w-[12rem]">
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

      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Photos</label>
        <div className="grid grid-cols-4 gap-2">
          {photos.map((p, i) => (
            <div key={p.preview} className="relative aspect-square">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.preview} alt="" className="w-full h-full object-cover rounded-lg border border-gray-200" />
              {!busy && (
                <button
                  type="button"
                  onClick={() => removePhoto(i)}
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white text-sm leading-none"
                  title="Remove"
                >
                  ×
                </button>
              )}
            </div>
          ))}
          <label
            className={`aspect-square border-2 border-dashed border-gray-200 rounded-lg flex flex-col items-center justify-center text-center text-xs text-gray-400 ${
              busy ? 'opacity-50' : 'cursor-pointer hover:border-gray-300 hover:text-gray-600'
            }`}
          >
            <span className="text-xl leading-none mb-1">+</span>
            {photos.length ? 'More' : 'Add photos'}
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={busy}
              className="hidden"
              onChange={(e) => {
                addPhotos(e.target.files)
                e.target.value = ''
              }}
            />
          </label>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Message (optional)</label>
        <MentionTextarea
          value={message}
          onChange={setMessage}
          users={users}
          me={me}
          rows={2}
          placeholder="Start the conversation… type @ to tag someone"
        />
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={busy}
          className="bg-gray-900 text-white text-sm font-medium px-4 py-2 rounded-lg disabled:opacity-60"
        >
          {busy ? progress : 'Add to Pending'}
        </button>
        {!busy && (
          <button type="button" onClick={onCancel} className="text-sm text-gray-500 hover:text-gray-800 px-2">
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}

function Card({ card, me, onDragStart, onOpen, onMove }) {
  const idx = COLUMNS.findIndex((c) => c.key === card.status)
  const prev = COLUMNS[idx - 1]
  const next = COLUMNS[idx + 1]
  const cover = card.images[0]
  const taggedMe = mentions(card, me?.username)

  return (
    <div
      draggable
      onDragStart={() => onDragStart(card.id)}
      className={`bg-white border rounded-lg overflow-hidden cursor-grab active:cursor-grabbing ${
        taggedMe ? 'border-amber-300 ring-1 ring-amber-200' : 'border-gray-200'
      }`}
    >
      <button onClick={() => onOpen(card.id)} className="block w-full text-left">
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover.url} alt="" draggable={false} className="w-full h-32 object-cover bg-gray-100" />
        )}
        <div className="p-3">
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
          {(card.images.length > 0 || card.comments.length > 0 || taggedMe) && (
            <div className="flex items-center gap-3 mt-2 text-[11px] text-gray-500">
              {card.images.length > 0 && <span>📷 {card.images.length}</span>}
              {card.comments.length > 0 && <span>💬 {card.comments.length}</span>}
              {taggedMe && (
                <span className="ml-auto bg-amber-100 text-amber-800 font-semibold px-1.5 py-0.5 rounded">@ you</span>
              )}
            </div>
          )}
        </div>
      </button>
      <div className="flex items-center justify-between px-3 py-2 border-t border-gray-100">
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
  const [users, setUsers] = useState([])
  const [search, setSearch] = useState('')
  const [onlyMine, setOnlyMine] = useState(false)
  const [dragId, setDragId] = useState(null)
  const [adding, setAdding] = useState(false)
  const [openId, setOpenId] = useState(null)
  const [loadError, setLoadError] = useState(null)

  const load = useCallback(
    () =>
      fetch('/api/cards')
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Could not load cards'))))
        .then(setCards)
        .catch((e) => setLoadError(e.message)),
    [],
  )

  useEffect(() => {
    const linked = new URLSearchParams(window.location.search).get('card')
    if (linked) {
      setOpenId(linked)
      window.history.replaceState(null, '', '/')
    }
    load()
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then(setMe)
    fetch('/api/users')
      .then((r) => r.json())
      .then((list) => Array.isArray(list) && setUsers(list))
      .catch(() => {})
  }, [load])

  // Pick up teammates' new cards and messages without a manual refresh
  // (paused while a card is open so it doesn't shift under you).
  useEffect(() => {
    const refresh = () => document.visibilityState === 'visible' && !openId && load()
    const timer = setInterval(refresh, 30000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [load, openId])

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    window.location.href = '/login'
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

  // Creates the card, then attaches photos and the first message. If a photo
  // fails, the card still exists: open it so the rest can be added from there.
  const create = async ({ notes, price, message, photos }, setProgress) => {
    let card = await request('/api/cards', 'POST', { notes, price, status: 'pending' })
    setCards((prev) => [card, ...prev])
    const failed = []
    for (const [i, file] of photos.entries()) {
      setProgress(`Uploading photo ${i + 1} of ${photos.length}…`)
      try {
        card = await uploadPhoto(card.id, file)
      } catch {
        failed.push(file.name)
      }
    }
    if (message.trim()) {
      setProgress('Posting message…')
      card = await request(`/api/cards/${card.id}/comments`, 'POST', { text: message })
    }
    replace(card)
    setAdding(false)
    if (failed.length) {
      setOpenId(card.id)
      window.alert(`The card was saved, but ${failed.length} photo(s) didn't upload: ${failed.join(', ')}. You can add them from the card.`)
    }
  }

  const mineCount = useMemo(() => (cards || []).filter((c) => mentions(c, me?.username)).length, [cards, me])

  const grouped = useMemo(() => {
    const q = search.toLowerCase()
    const list = (cards || []).filter((c) => {
      if (onlyMine && !mentions(c, me?.username)) return false
      if (!q) return true
      return (
        c.notes.toLowerCase().includes(q) ||
        String(c.price ?? '').includes(q) ||
        c.comments.some((m) => m.text.toLowerCase().includes(q))
      )
    })
    return Object.fromEntries(COLUMNS.map((col) => [col.key, list.filter((c) => c.status === col.key)]))
  }, [cards, search, onlyMine, me])

  const total = (key) => grouped[key]?.reduce((sum, c) => sum + (c.price || 0), 0) || 0
  const openCard = cards?.find((c) => c.id === openId)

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
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes, prices, messages..."
            className="flex-1 min-w-[12rem] border border-gray-300 rounded-lg px-4 py-2.5 text-sm bg-white text-gray-900"
          />
          <div className="flex shrink-0 bg-white border border-gray-300 rounded-lg overflow-hidden">
            <button
              onClick={() => setOnlyMine(false)}
              className={`px-3 py-2 text-sm font-medium ${!onlyMine ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-50'}`}
            >
              All cards
            </button>
            <button
              onClick={() => setOnlyMine(true)}
              className={`px-3 py-2 text-sm font-medium flex items-center gap-1.5 ${
                onlyMine ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              @ Tagged me
              {mineCount > 0 && (
                <span className={`text-[11px] px-1.5 rounded-full ${onlyMine ? 'bg-white/20' : 'bg-amber-100 text-amber-800'}`}>
                  {mineCount}
                </span>
              )}
            </button>
          </div>
        </div>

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
                    <Card key={card.id} card={card} me={me} onDragStart={setDragId} onOpen={setOpenId} onMove={move} />
                  ))}
                  {col.key === 'pending' && !onlyMine && (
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
        <Modal wide onClose={() => setAdding(false)}>
          <div className="p-5">
            <h2 className="font-semibold text-lg text-gray-900 mb-4">New card</h2>
            <NewCardForm me={me} users={users} onCreate={create} onCancel={() => setAdding(false)} />
          </div>
        </Modal>
      )}

      {openCard && (
        <Modal wide onClose={() => setOpenId(null)}>
          <CardDetails
            key={openCard.id}
            card={openCard}
            me={me}
            users={users}
            onChange={replace}
            onDelete={() => {
              setCards((prev) => prev.filter((c) => c.id !== openCard.id))
              setOpenId(null)
            }}
            onClose={() => setOpenId(null)}
          />
        </Modal>
      )}
    </div>
  )
}
