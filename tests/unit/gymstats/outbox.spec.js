import {
  cancelSet,
  enqueueSet,
  flushOutbox,
  localTimestamp,
  pendingSets,
  queuedMessage,
  startOutbox,
  updateSet,
} from '@/gymstats/outbox'

function memoryStorage() {
  const store = {}
  return {
    getItem: (key) =>
      Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null,
    setItem: (key, value) => {
      store[key] = value
    },
    removeItem: (key) => {
      delete store[key]
    },
  }
}

function payload(overrides) {
  return {
    muscleGroup: 'biceps',
    exerciseId: 'plank',
    kilos: 0,
    reps: 10,
    createdAt: '2026-11-08T10:00:00.000+01:00',
    metadata: { env: 'prod', testing: 'false' },
    ...overrides,
  }
}

describe('gymstats outbox', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'localStorage', {
      value: memoryStorage(),
      writable: true,
    })
  })

  test('local timestamp keeps the clock time and an offset', () => {
    const stamp = localTimestamp(new Date(2026, 10, 8, 10, 30, 4))
    expect(stamp.startsWith('2026-11-08T10:30:04')).toBe(true)
    expect(stamp.endsWith('Z')).toBe(false)
  })

  test('queued message uses the set time, not a server reply', () => {
    const previous = {
      exerciseId: 'curl',
      muscleGroup: 'biceps',
      createdAt: '2026-11-08T09:58:30.000+01:00',
      idempotencyKey: 'older',
    }
    const added = {
      exerciseId: 'plank',
      muscleGroup: 'other',
      createdAt: '2026-11-08T10:00:00.000+01:00',
      idempotencyKey: 'new',
    }
    const yesterday = {
      exerciseId: 'plank',
      muscleGroup: 'other',
      createdAt: '2026-11-07T10:00:00.000+01:00',
    }
    const message = queuedMessage([yesterday, previous, added], added)
    expect(message).toBe('Queued plank [today: 1] [since last: 1m30s]')
  })

  test('retry sends the same key and does not drop the set', async () => {
    const item = enqueueSet({
      payload: payload(),
      exerciseName: 'Plank',
    })
    const post = jest
      .fn()
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockResolvedValueOnce({ id: 5, createdAt: item.payload.createdAt })
    await startOutbox({ post, put: jest.fn(), del: jest.fn() })
    expect(pendingSets()).toHaveLength(1)
    expect(post).toHaveBeenCalledTimes(1)
    expect(post.mock.calls[0][0].idempotencyKey).toBe(item.idempotencyKey)

    await flushOutbox()
    expect(pendingSets()).toHaveLength(0)
    expect(post).toHaveBeenCalledTimes(2)
    expect(post.mock.calls[1][0].idempotencyKey).toBe(item.idempotencyKey)
  })

  test('a rejected set stays visible and is not retried', async () => {
    enqueueSet({ payload: payload(), exerciseName: 'Plank' })
    const post = jest.fn().mockRejectedValue({
      message: 'Request failed with status code 400',
      response: { status: 400 },
    })
    await startOutbox({ post, put: jest.fn(), del: jest.fn() })
    await flushOutbox()
    expect(post).toHaveBeenCalledTimes(1)
    expect(pendingSets()[0].failed).toBe(true)
  })

  test('delete before send drops the set', () => {
    const item = enqueueSet({ payload: payload(), exerciseName: 'Plank' })
    cancelSet(item.idempotencyKey)
    expect(pendingSets()).toHaveLength(0)
  })

  test('delete after a try removes the server row', async () => {
    const item = enqueueSet({ payload: payload(), exerciseName: 'Plank' })
    let release
    const post = jest.fn(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ id: 9, createdAt: item.payload.createdAt })
        })
    )
    const del = jest.fn().mockResolvedValue({ deletedId: 9 })
    const pending = startOutbox({ post, put: jest.fn(), del })
    cancelSet(item.idempotencyKey)
    release()
    await pending
    expect(del).toHaveBeenCalledWith(9)
    expect(pendingSets()).toHaveLength(0)
  })

  test('an edit during the request is saved on the created row', async () => {
    const item = enqueueSet({ payload: payload(), exerciseName: 'Plank' })
    let release
    const post = jest.fn(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ id: 9, createdAt: item.payload.createdAt })
        })
    )
    const put = jest.fn().mockResolvedValue({ updatedId: 9 })
    const pending = startOutbox({ post, put, del: jest.fn() })
    updateSet(item.idempotencyKey, payload({ reps: 12 }), 'Plank')
    release()
    await pending
    expect(put).toHaveBeenCalledWith(
      expect.objectContaining({ id: 9, reps: 12 })
    )
    expect(pendingSets()).toHaveLength(0)
  })
})
