// Pending gym sets. The same idempotencyKey is sent on every retry.

const STORAGE_KEY = 'gymstatsOutbox'

let api = null
let flushing = false
let listening = false
let timer = null
let keySeq = 0
const subscribers = new Set()

function read() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const items = raw ? JSON.parse(raw) : []
    return Array.isArray(items) ? items : []
  } catch (error) {
    console.error('gymstats outbox is not valid JSON', error)
    return []
  }
}

function write(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
}

function patch(key, fn) {
  const items = read()
  const item = items.find((row) => row.idempotencyKey === key)
  if (!item) return null
  fn(item)
  write(items)
  return item
}

function drop(key) {
  write(read().filter((row) => row.idempotencyKey !== key))
}

export function newKey() {
  const webCrypto = typeof window !== 'undefined' ? window.crypto : undefined
  if (typeof webCrypto?.randomUUID === 'function') return webCrypto.randomUUID()
  if (typeof webCrypto?.getRandomValues === 'function') {
    const bytes = new Uint8Array(16)
    webCrypto.getRandomValues(bytes)
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  }
  keySeq += 1
  return `k-${Date.now()}-${keySeq}`
}

export function localTimestamp(date = new Date()) {
  const pad = (n, width = 2) => String(n).padStart(width, '0')
  const tz = -date.getTimezoneOffset()
  const sign = tz >= 0 ? '+' : '-'
  const abs = Math.abs(tz)
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
      date.getSeconds()
    )}` +
    `.${pad(date.getMilliseconds(), 3)}${sign}${pad(
      Math.floor(abs / 60)
    )}:${pad(abs % 60)}`
  )
}

export function plainExerciseName(name, fallback) {
  if (!name) return fallback
  const trimmed = name.trimEnd()
  const open = trimmed.lastIndexOf('(')
  if (open > 0 && trimmed.endsWith('%)')) return trimmed.slice(0, open).trimEnd()
  return name
}

export function toLogRow(item) {
  const metadata = item.payload.metadata || {}
  return {
    id: item.serverId || item.idempotencyKey,
    local: true,
    pending: !item.failed,
    failed: !!item.failed,
    idempotencyKey: item.idempotencyKey,
    exerciseId: item.payload.exerciseId,
    exerciseName: item.exerciseName || item.payload.exerciseId,
    muscleGroup: item.payload.muscleGroup,
    kilos: item.payload.kilos,
    reps: item.payload.reps,
    createdAt: item.payload.createdAt,
    metadata,
    metadataJson: JSON.stringify(metadata),
    isTesting: metadata.testing === 'true' ? 'yes' : 'no',
  }
}

export function queuedMessage(rows, added) {
  const at = new Date(added.createdAt)
  const sameDay = (value) => {
    const date = new Date(value)
    return (
      date.getFullYear() === at.getFullYear() &&
      date.getMonth() === at.getMonth() &&
      date.getDate() === at.getDate()
    )
  }
  const today = rows.filter(
    (row) =>
      row.exerciseId === added.exerciseId &&
      row.muscleGroup === added.muscleGroup &&
      sameDay(row.createdAt)
  ).length
  const previous = rows
    .filter(
      (row) =>
        row !== added &&
        row.idempotencyKey !== added.idempotencyKey &&
        new Date(row.createdAt) < at &&
        sameDay(row.createdAt)
    )
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0]
  let since = 'no previous set found'
  if (previous) {
    const seconds = Math.floor((at - new Date(previous.createdAt)) / 1000)
    since = `${Math.floor(seconds / 60)}m${seconds % 60}s`
  }
  return `Queued ${added.exerciseId} [today: ${today}] [since last: ${since}]`
}

export function enqueueSet({ payload, exerciseName }) {
  const idempotencyKey = newKey()
  const item = {
    idempotencyKey,
    exerciseName,
    payload: { ...payload, idempotencyKey },
    attempted: false,
    cancel: false,
    failed: false,
  }
  write([...read(), item])
  armTimer()
  return item
}

export function updateSet(key, payload, exerciseName) {
  return patch(key, (item) => {
    item.payload = { ...payload, idempotencyKey: key }
    if (exerciseName) item.exerciseName = exerciseName
    item.failed = false
  })
}

export function cancelSet(key) {
  const item = read().find((row) => row.idempotencyKey === key)
  if (!item) return
  if (!item.attempted && !item.serverId) {
    drop(key)
    return
  }
  patch(key, (row) => {
    row.cancel = true
  })
}

export function pendingSets() {
  return read().filter((item) => !item.cancel)
}

export function onOutbox(fn) {
  subscribers.add(fn)
  return () => subscribers.delete(fn)
}

function emit(event) {
  subscribers.forEach((fn) => fn(event))
}

function reportFlushFailure(err) {
  console.error('gymstats outbox flush failed', err)
}

function armTimer() {
  if (process.env.NODE_ENV === 'test') return
  if (timer || read().length === 0 || typeof window === 'undefined') return
  timer = setInterval(() => {
    if (read().length === 0) {
      clearInterval(timer)
      timer = null
      return
    }
    flushOutbox().catch(reportFlushFailure)
  }, 20000)
}

function permanentFailure(err) {
  const status = err && err.response && err.response.status
  if (!status || status === 401 || status === 408 || status === 429) {
    return false
  }
  return status >= 400 && status < 500
}

function nextPending() {
  return read().find((item) => {
    if (item.cancel) return item.attempted || item.serverId
    return !item.failed
  })
}

function putBody(item) {
  const payload = item.payload
  return {
    id: item.serverId,
    muscleGroup: payload.muscleGroup,
    exerciseId: payload.exerciseId,
    kilos: payload.kilos,
    reps: payload.reps,
    createdAt: payload.createdAt,
    metadata: payload.metadata,
  }
}

export function startOutbox(impl) {
  api = impl
  if (typeof window !== 'undefined' && !listening) {
    window.addEventListener('online', () => {
      flushOutbox().catch(reportFlushFailure)
    })
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        flushOutbox().catch(reportFlushFailure)
      }
    })
    listening = true
  }
  armTimer()
  return flushOutbox()
}

export async function flushOutbox() {
  if (flushing || !api) return
  flushing = true
  try {
    let next = nextPending()
    while (next) {
      const key = next.idempotencyKey
      patch(key, (item) => {
        item.attempted = true
      })
      const sent = JSON.stringify(next.payload)
      try {
        await sendOne(next, sent)
      } catch (err) {
        if (!permanentFailure(err)) return
        patch(key, (item) => {
          item.failed = true
        })
        emit({ type: 'failed', key, message: err.message })
      }
      next = nextPending()
    }
  } finally {
    flushing = false
    armTimer()
  }
}

async function sendOne(next, sent) {
  const key = next.idempotencyKey
  if (next.cancel) {
    const data = next.serverId
      ? { id: next.serverId }
      : await api.post(next.payload)
    if (data && data.id) await api.del(data.id)
    drop(key)
    emit({ type: 'dropped', key })
    return
  }
  if (next.serverId) {
    const current = read().find((item) => item.idempotencyKey === key)
    await api.put(putBody(current))
    drop(key)
    emit({ type: 'synced', key, id: next.serverId })
    return
  }

  const data = await api.post(next.payload)
  const current = read().find((item) => item.idempotencyKey === key)
  if (!current || current.cancel) {
    if (data && data.id) await api.del(data.id)
    drop(key)
    emit({ type: 'dropped', key })
    return
  }
  if (JSON.stringify(current.payload) !== sent) {
    patch(key, (item) => {
      item.serverId = data.id
    })
    const edited = read().find((item) => item.idempotencyKey === key)
    await api.put(putBody(edited))
  }
  drop(key)
  emit({
    type: 'synced',
    key,
    id: data.id,
    createdAt: data.createdAt,
  })
}
