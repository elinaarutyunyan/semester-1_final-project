import { describe, expect, it } from 'vitest'
import { calculateRemaining, isQuantityAvailable } from '../src/domain/availability'
import type { Booking } from '../src/models/types'

const bookings: Booking[] = [
  {
    id: 'one',
    itemId: 'item-a',
    name: 'Анна',
    email: 'anna@example.com',
    quantity: 2,
    comment: '',
    status: 'active',
    createdAt: '2026-01-01T10:00:00.000Z',
  },
  {
    id: 'two',
    itemId: 'item-a',
    name: 'Борис',
    email: 'boris@example.com',
    quantity: 1,
    comment: '',
    status: 'active',
    createdAt: '2026-01-01T11:00:00.000Z',
  },
  {
    id: 'three',
    itemId: 'item-a',
    name: 'Вера',
    email: 'vera@example.com',
    quantity: 2,
    comment: '',
    status: 'cancelled',
    createdAt: '2026-01-01T12:00:00.000Z',
  },
  {
    id: 'four',
    itemId: 'item-b',
    name: 'Глеб',
    email: 'gleb@example.com',
    quantity: 4,
    comment: '',
    status: 'active',
    createdAt: '2026-01-01T13:00:00.000Z',
  },
]

describe('calculateRemaining', () => {
  it('returns full capacity when there are no bookings', () => {
    expect(calculateRemaining(5, [], 'item-a')).toBe(5)
  })

  it('subtracts active bookings of the requested item only', () => {
    expect(calculateRemaining(5, bookings, 'item-a')).toBe(2)
  })

  it('does not count cancelled bookings', () => {
    expect(calculateRemaining(8, bookings, 'item-b')).toBe(4)
  })

  it('does not mutate the source array', () => {
    const source = structuredClone(bookings)
    calculateRemaining(5, bookings, 'item-a')
    expect(bookings).toEqual(source)
  })

  it('does not count bookings of another item', () => {
    expect(calculateRemaining(5, bookings, 'item-c')).toBe(5)
  })
})

describe('isQuantityAvailable', () => {
  it('accepts lower and upper boundaries when stock is sufficient', () => {
    expect(isQuantityAvailable(1, 1)).toBe(true)
    expect(isQuantityAvailable(5, 5)).toBe(true)
  })

  it('rejects invalid quantities and overbooking', () => {
    expect(isQuantityAvailable(0, 5)).toBe(false)
    expect(isQuantityAvailable(2.5, 5)).toBe(false)
    expect(isQuantityAvailable(6, 8)).toBe(false)
    expect(isQuantityAvailable(3, 2)).toBe(false)
    expect(isQuantityAvailable(1, 0)).toBe(false)
  })
})
