import { afterEach, describe, expect, it, vi } from 'vitest'
import { createBooking, getItems } from '../src/api/client'
import type { Booking } from '../src/models/types'

const booking: Booking = {
  id: 'booking-test',
  itemId: 'item-a',
  name: 'Анна',
  email: 'anna@example.com',
  quantity: 2,
  comment: '',
  status: 'active',
  createdAt: '2026-12-11T12:00:00.000Z',
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('API client', () => {
  it('does not treat an HTTP error response as success', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ error: { code: 'CAPACITY_EXCEEDED', message: 'Недостаточно мест.' } }),
          {
            status: 409,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      ),
    )
    await expect(
      createBooking({ itemId: 'item-a', name: 'Анна', email: 'anna@example.com', quantity: 2 }),
    ).rejects.toMatchObject({
      code: 'CAPACITY_EXCEEDED',
      status: 409,
    })
  })

  it('does not treat a rejected transport as success', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    await expect(getItems()).rejects.toMatchObject({ code: 'NETWORK_ERROR', status: 0 })
  })

  it('parses a successful booking response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(booking), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    )
    await expect(
      createBooking({ itemId: 'item-a', name: 'Анна', email: 'anna@example.com', quantity: 2 }),
    ).resolves.toEqual(booking)
  })
})
