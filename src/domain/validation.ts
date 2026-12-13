import type { BookingInput, CategoryId, Item } from '../models/types'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const CATEGORY_IDS: readonly string[] = ['moon', 'planets', 'constellations']

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseQuantity(value: unknown): number | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!/^[0-9]+$/.test(trimmed)) return null
  const quantity = Number(trimmed)
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= 5 ? quantity : null
}

export function validateEmail(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  return trimmed.length <= 120 && EMAIL_PATTERN.test(trimmed)
}

export function validateBookingInput(value: unknown): BookingInput {
  if (!isRecord(value)) throw new Error('Данные должны быть JSON-объектом.')
  const allowed = ['itemId', 'name', 'email', 'quantity', 'comment']
  if (Object.keys(value).some((key) => !allowed.includes(key))) {
    throw new Error('Запрос содержит неизвестные поля.')
  }
  if (typeof value.itemId !== 'string' || value.itemId.trim() === '') {
    throw new Error('Выберите мероприятие.')
  }
  if (
    typeof value.name !== 'string' ||
    value.name.trim().length < 2 ||
    value.name.trim().length > 60
  ) {
    throw new Error('Имя должно содержать от 2 до 60 символов.')
  }
  if (!validateEmail(value.email)) throw new Error('Введите корректный email.')
  if (
    typeof value.quantity !== 'number' ||
    !Number.isInteger(value.quantity) ||
    value.quantity < 1 ||
    value.quantity > 5
  ) {
    throw new Error('Количество должно быть целым числом от 1 до 5.')
  }
  if (
    value.comment !== undefined &&
    (typeof value.comment !== 'string' || value.comment.length > 200)
  ) {
    throw new Error('Комментарий должен содержать не более 200 символов.')
  }
  return {
    itemId: value.itemId.trim(),
    name: value.name.trim(),
    email: value.email.trim(),
    quantity: value.quantity,
    comment: typeof value.comment === 'string' ? value.comment : '',
  }
}

export function isCategoryId(value: unknown): value is CategoryId {
  return typeof value === 'string' && CATEGORY_IDS.includes(value)
}

export function isItem(value: unknown): value is Item {
  if (!isRecord(value)) return false
  return (
    typeof value.id === 'string' &&
    value.id.trim().length > 0 &&
    typeof value.title === 'string' &&
    value.title.trim().length >= 3 &&
    value.title.trim().length <= 80 &&
    isCategoryId(value.category) &&
    typeof value.description === 'string' &&
    value.description.length >= 40 &&
    value.description.length <= 400 &&
    typeof value.feature === 'string' &&
    value.feature.trim().length >= 1 &&
    value.feature.length <= 80 &&
    typeof value.capacity === 'number' &&
    Number.isInteger(value.capacity) &&
    value.capacity >= 3 &&
    value.capacity <= 20 &&
    typeof value.remaining === 'number' &&
    Number.isInteger(value.remaining) &&
    value.remaining >= 0 &&
    value.remaining <= value.capacity
  )
}
