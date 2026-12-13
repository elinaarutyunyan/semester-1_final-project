import type { Booking } from '../models/types'

export function calculateRemaining(
  capacity: number,
  bookings: readonly Booking[],
  itemId: string,
): number {
  const reserved = bookings.reduce((total, booking) => {
    if (booking.itemId === itemId && booking.status === 'active') {
      return total + booking.quantity
    }
    return total
  }, 0)

  return capacity - reserved
}

export function isQuantityAvailable(quantity: number, remaining: number): boolean {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= 5 && quantity <= remaining
}
