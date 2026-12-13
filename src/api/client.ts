import { isItem, isRecord } from '../domain/validation'
import type { ApiError, Booking, BookingInput, Item } from '../models/types'

function createApiError(message: string, code: string, status: number): ApiError {
  return Object.assign(new Error(message), { code, status })
}

function parsePayload<T>(
  value: unknown,
  guard: (candidate: unknown) => candidate is T,
  message: string,
  status: number,
): T {
  if (!guard(value)) throw createApiError(message, 'INVALID_RESPONSE', status)
  return value
}

async function request(
  path: string,
  init?: RequestInit,
): Promise<{ payload: unknown; status: number }> {
  let response: Response
  try {
    response = await fetch(path, {
      ...init,
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    })
  } catch {
    throw createApiError(
      'Сервер недоступен. Проверьте соединение и попробуйте обновить данные.',
      'NETWORK_ERROR',
      0,
    )
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw createApiError(
      'Сервер вернул ответ, который не удалось прочитать.',
      'INVALID_RESPONSE',
      response.status,
    )
  }

  if (!response.ok) {
    let message = `Ошибка HTTP ${response.status}.`
    let code = 'HTTP_ERROR'
    if (isRecord(payload) && isRecord(payload.error)) {
      if (typeof payload.error.message === 'string') message = payload.error.message
      if (typeof payload.error.code === 'string') code = payload.error.code
    }
    throw createApiError(message, code, response.status)
  }

  return { payload, status: response.status }
}

function isBooking(value: unknown): value is Booking {
  if (!isRecord(value)) return false
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.itemId === 'string' &&
    value.itemId.length > 0 &&
    typeof value.name === 'string' &&
    value.name.trim().length >= 2 &&
    value.name.trim().length <= 60 &&
    typeof value.email === 'string' &&
    value.email.trim().length <= 120 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email.trim()) &&
    typeof value.quantity === 'number' &&
    Number.isInteger(value.quantity) &&
    value.quantity >= 1 &&
    value.quantity <= 5 &&
    typeof value.comment === 'string' &&
    value.comment.length <= 200 &&
    (value.status === 'active' || value.status === 'cancelled') &&
    typeof value.createdAt === 'string' &&
    Number.isFinite(Date.parse(value.createdAt))
  )
}

function isBookingArray(value: unknown): value is Booking[] {
  return Array.isArray(value) && value.every(isBooking)
}

function isItemArray(value: unknown): value is Item[] {
  return (
    Array.isArray(value) &&
    value.every(isItem) &&
    new Set(value.map((item) => item.id)).size === value.length
  )
}

export async function getItems(): Promise<Item[]> {
  const { payload, status } = await request('/api/items')
  return parsePayload(payload, isItemArray, 'Сервер вернул каталог неверного формата.', status)
}

export async function getBookings(): Promise<Booking[]> {
  const { payload, status } = await request('/api/bookings')
  return parsePayload(
    payload,
    isBookingArray,
    'Сервер вернул список заявок неверного формата.',
    status,
  )
}

export async function createBooking(input: BookingInput): Promise<Booking> {
  const { payload, status } = await request('/api/bookings', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return parsePayload(
    payload,
    isBooking,
    'Сервер вернул созданную заявку неверного формата.',
    status,
  )
}

export async function cancelBooking(id: string): Promise<Booking> {
  const { payload, status } = await request(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'cancelled' }),
  })
  return parsePayload(
    payload,
    isBooking,
    'Сервер вернул изменённую заявку неверного формата.',
    status,
  )
}
