'use client'

import { useEffect, useRef, useState } from 'react'
import { shrinkImage } from '@/lib/images'
import { MENTION_RE } from '@/lib/mentions'

const STATUS_LABEL = { pending: 'Pending', in_process: 'In Process', paid: 'Paid' }
const STATUS_STYLE = {
  pending: 'bg-amber-100 text-amber-800',
  in_process: 'bg-blue-100 text-blue-800',
  paid: 'bg-green-100 text-green-800',
}

const fmtWhen = (d) =>
  new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

async function request(url, method, body, headers) {
  const res = await fetch(url, {
    method,
    headers: headers || { 'Content-Type': 'application/json' },
    body: body instanceof Blob ? body : body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Something went wrong')
  return data
}

// Shrinks a photo in the browser and attaches it to a card. Returns the updated card.
export async function uploadPhoto(cardId, original) {
  const file = await shrinkImage(original)
  if (file.size > 4.4 * 1024 * 1024) throw new Error(`${original.name} is too large (max ~4 MB)`)
  return request(`/api/cards/${cardId}/images`, 'POST', file, {
    'Content-Type': file.type || 'image/jpeg',
    'x-filename': encodeURIComponent(file.name || 'photo.jpg'),
  })
}

// Renders message text with @mentions highlighted; mentions of the viewer stand out more.
function MessageText({ text, me }) {
  const parts = []
  let last = 0
  for (const m of text.matchAll(MENTION_RE)) {
    if (m.index > last) parts.push(text.slice(last, m.index))
    const isMe = m[1] === me
    parts.push(
      <span
        key={m.index}
        className={isMe ? 'bg-amber-100 text-amber-900 font-semibold rounded px-0.5' : 'text-blue-600 font-medium'}
      >
        {m[0]}
      </span>,
    )
    last = m.index + m[0].length
  }
  if (last < text.length) parts.push(text.slice(last))
  return <p className="text-sm text-gray-800 whitespace-pre-wrap break-words">{parts}</p>
}

function Photos({ card, onChange }) {
  const [uploading, setUploading] = useState(0)
  const [error, setError] = useState(null)
  const [viewing, setViewing] = useState(null)

  const add = async (fileList) => {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'))
    if (!files.length) return
    setError(null)
    setUploading(files.length)
    for (const original of files) {
      try {
        onChange(await uploadPhoto(card.id, original))
      } catch (err) {
        setError(err.message || 'Upload failed')
      }
      setUploading((n) => n - 1)
    }
  }

  const remove = async (image) => {
    if (!window.confirm('Delete this photo?')) return
    try {
      onChange(await request(`/api/cards/${card.id}/images/${image.id}`, 'DELETE'))
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <section>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold text-gray-900">
          Photos <span className="text-gray-400 font-normal">{card.images.length}</span>
        </h3>
        <label className="text-xs font-medium text-gray-700 border border-gray-300 rounded-lg px-2.5 py-1 cursor-pointer hover:bg-gray-50">
          + Add photos
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              add(e.target.files)
              e.target.value = ''
            }}
          />
        </label>
      </div>

      {card.images.length === 0 && !uploading ? (
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            add(e.dataTransfer.files)
          }}
          className="block border-2 border-dashed border-gray-200 rounded-lg py-6 text-center text-sm text-gray-400 cursor-pointer hover:border-gray-300"
        >
          Drop photos here or click to upload
          <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => add(e.target.files)} />
        </label>
      ) : (
        <div
          className="grid grid-cols-3 sm:grid-cols-4 gap-2"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            add(e.dataTransfer.files)
          }}
        >
          {card.images.map((img) => (
            <div key={img.id} className="relative group aspect-square">
              <button onClick={() => setViewing(img)} className="block w-full h-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt="" className="w-full h-full object-cover rounded-lg border border-gray-200" />
              </button>
              <button
                onClick={() => remove(img)}
                className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white text-sm leading-none opacity-0 group-hover:opacity-100"
                title="Delete photo"
              >
                ×
              </button>
            </div>
          ))}
          {Array.from({ length: uploading }).map((_, i) => (
            <div key={`up-${i}`} className="aspect-square rounded-lg bg-gray-100 animate-pulse flex items-center justify-center text-xs text-gray-400">
              Uploading…
            </div>
          ))}
        </div>
      )}
      {error && <p className="text-xs text-red-600 mt-2">{error}</p>}

      {viewing && (
        <div className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-6" onClick={() => setViewing(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={viewing.url} alt="" className="max-w-full max-h-full object-contain rounded" />
          <div className="absolute top-4 right-4 flex items-center gap-3">
            <a
              href={viewing.url}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-sm text-white/80 hover:text-white"
            >
              Open full size ↗
            </a>
            <button className="text-white text-2xl leading-none">×</button>
          </div>
          {viewing.uploaded_by && (
            <p className="absolute bottom-4 left-1/2 -translate-x-1/2 text-xs text-white/70">
              Added by {viewing.uploaded_by} · {fmtWhen(viewing.created_date)}
            </p>
          )}
        </div>
      )}
    </section>
  )
}

// Textarea with @mention suggestions. Enter calls onSubmit (when given); Shift+Enter adds a line.
export function MentionTextarea({ value, onChange, users, me, onSubmit, placeholder, rows = 2, inputRef }) {
  const [highlight, setHighlight] = useState(0)
  const ownRef = useRef(null)
  const ref = inputRef || ownRef

  // An unfinished "@word" at the end of the text is the active mention query.
  const match = value.match(/(?:^|\s)@([\w.-]*)$/)
  const query = match ? match[1].toLowerCase() : null
  const suggestions =
    query !== null ? users.filter((u) => u !== me?.username && u.toLowerCase().startsWith(query)).slice(0, 6) : []

  const applyMention = (username) => {
    onChange(value.replace(/(^|\s)@([\w.-]*)$/, `$1@${username} `))
    setHighlight(0)
    ref.current?.focus()
  }

  const onKeyDown = (e) => {
    if (suggestions.length) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const step = e.key === 'ArrowDown' ? 1 : -1
        setHighlight((h) => (h + step + suggestions.length) % suggestions.length)
        return
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        applyMention(suggestions[Math.min(highlight, suggestions.length - 1)])
        return
      }
    }
    if (onSubmit && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      onSubmit()
    }
  }

  return (
    <div className="relative flex-1">
      {suggestions.length > 0 && (
        <div className="absolute bottom-full mb-1 left-0 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden w-56 z-10">
          {suggestions.map((u, i) => (
            <button
              key={u}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                applyMention(u)
              }}
              className={`w-full text-left px-3 py-2 text-sm ${i === highlight ? 'bg-gray-100' : 'hover:bg-gray-50'}`}
            >
              @{u}
            </button>
          ))}
        </div>
      )}
      <textarea
        ref={ref}
        rows={rows}
        value={value}
        onChange={(e) => {
          onChange(e.target.value)
          setHighlight(0)
        }}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 resize-none block"
      />
    </div>
  )
}

function Messages({ card, me, users, onChange }) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' })
  }, [card.comments.length])

  const send = async () => {
    if (!text.trim() || sending) return
    setSending(true)
    setError(null)
    try {
      onChange(await request(`/api/cards/${card.id}/comments`, 'POST', { text }))
      setText('')
    } catch (err) {
      setError(err.message)
    }
    setSending(false)
  }

  const remove = async (c) => {
    if (!window.confirm('Delete this message?')) return
    try {
      onChange(await request(`/api/cards/${card.id}/comments/${c.id}`, 'DELETE'))
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <section>
      <h3 className="text-sm font-semibold text-gray-900 mb-2">
        Messages <span className="text-gray-400 font-normal">{card.comments.length}</span>
      </h3>
      <div className="space-y-2 mb-3 max-h-72 overflow-y-auto pr-1">
        {card.comments.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-4">No messages yet. Use @ to tag someone.</p>
        ) : (
          card.comments.map((c) => {
            const canDelete = c.author === me?.username || me?.role === 'admin'
            return (
              <div key={c.id} className="group flex gap-2.5">
                <span className="w-7 h-7 shrink-0 rounded-full bg-gray-200 text-gray-700 flex items-center justify-center text-xs font-bold">
                  {c.author[0]?.toUpperCase()}
                </span>
                <div className="flex-1 min-w-0 bg-gray-50 border border-gray-100 rounded-lg px-3 py-2">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-xs font-semibold text-gray-900">{c.author}</span>
                    <span className="text-[11px] text-gray-400">{fmtWhen(c.created_date)}</span>
                    {canDelete && (
                      <button
                        onClick={() => remove(c)}
                        className="ml-auto text-[11px] text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                  <MessageText text={c.text} me={me?.username} />
                </div>
              </div>
            )
          })
        )}
        <div ref={endRef} />
      </div>

      <div>
        <div className="flex gap-2 items-end">
          <MentionTextarea
            value={text}
            onChange={setText}
            users={users}
            me={me}
            onSubmit={send}
            placeholder="Write a message… type @ to tag someone"
          />
          <button
            onClick={send}
            disabled={sending || !text.trim()}
            className="bg-gray-900 text-white text-sm font-medium px-4 py-2 rounded-lg disabled:opacity-40"
          >
            {sending ? '…' : 'Send'}
          </button>
        </div>
        <p className="text-[11px] text-gray-400 mt-1">Enter to send · Shift+Enter for a new line</p>
        {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
      </div>
    </section>
  )
}

export default function CardDetails({ card, me, users, onChange, onDelete, onClose }) {
  const [notes, setNotes] = useState(card.notes)
  const [price, setPrice] = useState(card.price ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const dirty = notes !== card.notes || String(price) !== String(card.price ?? '')

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      onChange(await request(`/api/cards/${card.id}`, 'PATCH', { notes, price }))
    } catch (err) {
      setError(err.message)
    }
    setSaving(false)
  }

  const remove = async () => {
    if (!window.confirm('Delete this card, including its photos and messages?')) return
    try {
      await request(`/api/cards/${card.id}`, 'DELETE')
      onDelete()
    } catch (err) {
      setError(err.message)
    }
  }

  const close = () => {
    if (dirty && !window.confirm('You have unsaved changes to the notes or price. Close anyway?')) return
    onClose()
  }

  return (
    <div>
      <div className="flex items-center gap-2 px-5 py-4 border-b border-gray-100">
        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${STATUS_STYLE[card.status]}`}>
          {STATUS_LABEL[card.status]}
        </span>
        <span className="text-xs text-gray-400">
          {card.created_by ? `Added by ${card.created_by} · ` : ''}
          {fmtWhen(card.created_date)}
        </span>
        <button onClick={close} className="ml-auto text-gray-400 hover:text-gray-700 text-2xl leading-none">
          ×
        </button>
      </div>

      <div className="p-5 space-y-6">
        <section className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Notes</label>
            <textarea
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Supplier, item, quantity, details…"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900"
            />
          </div>
          <div className="flex items-end gap-3">
            <div className="flex-1 max-w-[12rem]">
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
            {dirty && (
              <button
                onClick={save}
                disabled={saving}
                className="bg-gray-900 text-white text-sm font-medium px-4 py-2 rounded-lg disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save changes'}
              </button>
            )}
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </section>

        <Photos card={card} onChange={onChange} />
        <Messages card={card} me={me} users={users} onChange={onChange} />

        <div className="pt-2 border-t border-gray-100 flex justify-end">
          <button onClick={remove} className="text-sm text-red-500 hover:underline">
            Delete card
          </button>
        </div>
      </div>
    </div>
  )
}
