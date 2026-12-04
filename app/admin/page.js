'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

const ROLES = ['member', 'admin']

function generatePassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  const bytes = new Uint32Array(12)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => chars[b % chars.length]).join('')
}

async function request(url, method = 'GET', body) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Something went wrong')
  return data
}

const input = 'border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 bg-white min-w-0'

function AddUser({ devboardUsers, onAdded }) {
  const [type, setType] = useState('new')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState(generatePassword)
  const [role, setRole] = useState('member')
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const user = await request('/api/admin/users', 'POST', { type, username, email, password, role })
      onAdded(user, type === 'new' ? password : null)
      setUsername('')
      setEmail('')
      setPassword(generatePassword())
      setRole('member')
    } catch (err) {
      setError(err.message)
    }
    setSaving(false)
  }

  return (
    <form onSubmit={submit} className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold text-gray-900">Add user</h2>
        <div className="flex bg-gray-100 rounded-lg p-0.5 text-sm">
          {[
            { key: 'new', label: 'New account' },
            { key: 'devboard', label: 'Existing DevBoard user' },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setType(t.key)
                setUsername('')
                setError(null)
              }}
              className={`px-3 py-1.5 rounded-md ${type === t.key ? 'bg-white shadow-sm text-gray-900 font-medium' : 'text-gray-500'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs text-gray-500">
        {type === 'new'
          ? 'Creates a login that works on the Sourcing Board only. It does not give access to DevBoard.'
          : 'Gives a DevBoard user access here. They sign in with their existing DevBoard password.'}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {type === 'new' ? (
          <input required placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} className={input} />
        ) : (
          <select required value={username} onChange={(e) => setUsername(e.target.value)} className={input}>
            <option value="">{devboardUsers.length ? 'Choose a DevBoard user…' : 'All DevBoard users already have access'}</option>
            {devboardUsers.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        )}
        <input type="email" placeholder="Email (for @mention alerts)" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
        <select value={role} onChange={(e) => setRole(e.target.value)} className={input}>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r === 'admin' ? 'Admin (can manage users)' : 'Member'}
            </option>
          ))}
        </select>
        {type === 'new' && (
          <div className="flex gap-2 min-w-0">
            <input required value={password} onChange={(e) => setPassword(e.target.value)} className={`${input} flex-1 font-mono`} />
            <button
              type="button"
              onClick={() => setPassword(generatePassword())}
              className="shrink-0 text-xs text-gray-600 border border-gray-300 rounded-lg px-2 hover:bg-gray-50"
              title="Generate a new password"
            >
              ↻
            </button>
          </div>
        )}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={saving || !username}
        className="bg-gray-900 text-white text-sm font-medium px-4 py-2 rounded-lg disabled:opacity-50"
      >
        {saving ? 'Adding…' : 'Add user'}
      </button>
    </form>
  )
}

// Email used for @mention alerts. Linked DevBoard accounts fall back to their DevBoard email.
function EmailField({ user, onSave }) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(user.email || '')
  const effective = user.email || user.devboard_email

  if (editing) {
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          await onSave(value.trim())
          setEditing(false)
        }}
        className="flex gap-1.5 mt-1"
      >
        <input
          autoFocus
          type="email"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="name@company.com"
          className="border border-gray-300 rounded px-2 py-1 text-xs text-gray-900 w-48"
        />
        <button className="text-xs font-medium text-gray-900">Save</button>
        <button type="button" onClick={() => setEditing(false)} className="text-xs text-gray-400">
          Cancel
        </button>
      </form>
    )
  }

  return (
    <button onClick={() => setEditing(true)} className="text-xs text-left mt-0.5 hover:underline">
      {effective ? (
        <span className="text-gray-500">
          {effective}
          {!user.email && <span className="text-gray-400"> (from DevBoard)</span>}
        </span>
      ) : (
        <span className="text-amber-700">+ Add email for @mention alerts</span>
      )}
    </button>
  )
}

function UserRow({ user, isMe, onChange, onRemove, onPasswordReset }) {
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const run = async (fn) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }

  const changeRole = (role) => run(async () => onChange(await request(`/api/admin/users/${user.id}`, 'PATCH', { role })))

  const resetPassword = () =>
    run(async () => {
      const password = generatePassword()
      await request(`/api/admin/users/${user.id}`, 'PATCH', { password })
      onPasswordReset(user.username, password)
    })

  const remove = () =>
    run(async () => {
      if (!window.confirm(`Remove ${user.username}'s access to the Sourcing Board?`)) return
      await request(`/api/admin/users/${user.id}`, 'DELETE')
      onRemove(user.id)
    })

  return (
    <tr className="border-t border-gray-100 align-top">
      <td className="py-3 pr-3">
        <div className="font-medium text-gray-900">
          {user.username}
          {isMe && <span className="ml-1.5 text-[10px] text-gray-400">(you)</span>}
        </div>
        <EmailField user={user} onSave={(email) => run(async () => onChange(await request(`/api/admin/users/${user.id}`, 'PATCH', { email })))} />
        {error && <div className="text-xs text-red-600 mt-1">{error}</div>}
      </td>
      <td className="py-3 pr-3">
        <span
          className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
            user.account === 'devboard' ? 'bg-violet-50 text-violet-700' : 'bg-gray-100 text-gray-600'
          }`}
        >
          {user.account === 'devboard' ? 'DevBoard login' : 'Sourcing only'}
        </span>
      </td>
      <td className="py-3 pr-3">
        <select
          value={user.role}
          disabled={busy}
          onChange={(e) => changeRole(e.target.value)}
          className="border border-gray-300 rounded-lg px-2 py-1 text-sm text-gray-900 bg-white"
        >
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </td>
      <td className="py-3 text-right whitespace-nowrap">
        {user.account === 'sourcing' ? (
          <button onClick={resetPassword} disabled={busy} className="text-xs text-gray-600 hover:text-gray-900 mr-3">
            Reset password
          </button>
        ) : (
          <span className="text-xs text-gray-400 mr-3" title="Change this password in DevBoard">
            Password set in DevBoard
          </span>
        )}
        {!isMe && (
          <button onClick={remove} disabled={busy} className="text-xs text-red-500 hover:underline">
            Remove
          </button>
        )}
      </td>
    </tr>
  )
}

export default function Admin() {
  const [me, setMe] = useState(null)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [credentials, setCredentials] = useState(null)

  const load = () =>
    request('/api/admin/users')
      .then(setData)
      .catch((e) => setError(e.message))

  useEffect(() => {
    request('/api/auth/me')
      .then((session) => {
        setMe(session)
        if (session.role === 'admin') load()
      })
      .catch(() => (window.location.href = '/login'))
  }, [])

  const showCredentials = (username, password) => setCredentials({ username, password })

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-gray-900 text-white px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-lg">⚙️</span>
          <h1 className="text-lg font-bold">Sourcing Board Admin</h1>
        </div>
        <Link href="/" className="text-sm text-gray-300 hover:text-white">
          ← Back to board
        </Link>
      </header>

      <main className="max-w-4xl mx-auto p-6 w-full space-y-6">
        {me && me.role !== 'admin' ? (
          <p className="text-gray-600">Only admins can manage users.</p>
        ) : error ? (
          <p className="text-sm text-red-600">{error}</p>
        ) : !data ? (
          <p className="text-gray-500">Loading…</p>
        ) : (
          <>
            {credentials && (
              <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-sm">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-medium text-green-900 mb-1">Send these login details to {credentials.username}:</p>
                    <p className="font-mono text-green-900">
                      sourcing.kocreators.com · {credentials.username} · {credentials.password}
                    </p>
                    <p className="text-xs text-green-700 mt-1">This password isn&apos;t shown again.</p>
                  </div>
                  <button onClick={() => setCredentials(null)} className="text-green-700 hover:text-green-900">
                    ×
                  </button>
                </div>
              </div>
            )}

            <AddUser
              devboardUsers={data.devboardUsers}
              onAdded={(user, password) => {
                setData((d) => ({
                  users: [...d.users, user],
                  devboardUsers: d.devboardUsers.filter((u) => u !== user.username),
                }))
                if (password) showCredentials(user.username, password)
              }}
            />

            <div className="bg-white border border-gray-200 rounded-xl p-5">
              <h2 className="font-semibold text-gray-900 mb-2">
                Users with access <span className="text-gray-400 font-normal">{data.users.length}</span>
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-gray-500">
                      <th className="py-2 font-medium">User</th>
                      <th className="py-2 font-medium">Login</th>
                      <th className="py-2 font-medium">Role</th>
                      <th className="py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {data.users.map((u) => (
                      <UserRow
                        key={u.id}
                        user={u}
                        isMe={u.username === me?.username}
                        onChange={(updated) => setData((d) => ({ ...d, users: d.users.map((x) => (x.id === updated.id ? updated : x)) }))}
                        onRemove={() => load()}
                        onPasswordReset={showCredentials}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
