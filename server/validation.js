const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const ITEM_FIELDS = ['id', 'title', 'category', 'description', 'feature', 'capacity']
const BOOKING_FIELDS = [
  'id',
  'itemId',
  'name',
  'email',
  'quantity',
  'comment',
  'status',
  'createdAt',
]
const BOOKING_INPUT_FIELDS = ['itemId', 'name', 'email', 'quantity', 'comment']
const CATEGORIES = ['moon', 'planets', 'constellations']

export class HttpError extends Error {
  constructor(status, code, message) {
    super(message)
    this.name = 'HttpError'
    this.status = status
    this.code = code
  }
}

export function validateItem(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    throw new Error('Некорректная запись каталога.')
  }
  if (Object.keys(item).some((field) => !ITEM_FIELDS.includes(field))) {
    throw new Error('В каталоге есть неизвестное поле.')
  }
  if (typeof item.id !== 'string' || item.id.trim() === '') {
    throw new Error('Некорректный id предложения.')
  }
  if (
    typeof item.title !== 'string' ||
    item.title.trim().length < 3 ||
    item.title.trim().length > 80
  ) {
    throw new Error('Некорректное название предложения.')
  }
  if (!CATEGORIES.includes(item.category)) {
    throw new Error('Некорректная категория предложения.')
  }
  if (
    typeof item.description !== 'string' ||
    item.description.length < 40 ||
    item.description.length > 400
  ) {
    throw new Error('Некорректное описание предложения.')
  }
  if (
    typeof item.feature !== 'string' ||
    item.feature.trim().length < 1 ||
    item.feature.length > 80
  ) {
    throw new Error('Некорректная характеристика предложения.')
  }
  if (!Number.isInteger(item.capacity) || item.capacity < 3 || item.capacity > 20) {
    throw new Error('Некорректная вместимость предложения.')
  }
}

export function validateCatalog(items) {
  if (!Array.isArray(items)) throw new Error('Файл каталога должен содержать массив.')
  const ids = new Set()

  for (const item of items) {
    validateItem(item)
    if (ids.has(item.id)) {
      throw new Error('Идентификаторы предложений должны быть уникальными.')
    }
    ids.add(item.id)
  }

  if (items.length < 12) {
    throw new Error('Каталог должен содержать не менее 12 предложений.')
  }

  const counts = new Map(CATEGORIES.map((category) => [category, 0]))
  for (const item of items) {
    counts.set(item.category, counts.get(item.category) + 1)
  }

  if (CATEGORIES.some((category) => counts.get(category) < 3)) {
    throw new Error('В каждой категории должно быть не менее трёх предложений.')
  }

  const first = items.find((item) => item.id === 'item-a')
  const second = items.find((item) => item.id === 'item-b')

  if (!first || first.capacity !== 5 || !second || second.capacity !== 8) {
    throw new Error('Вместимость item-a должна быть 5, а item-b — 8.')
  }
}

export function validateBooking(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Данные должны быть JSON-объектом.')
  }

  if (Object.keys(value).some((field) => !BOOKING_INPUT_FIELDS.includes(field))) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Запрос содержит неизвестные поля.')
  }

  if (typeof value.itemId !== 'string' || value.itemId.trim() === '') {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Выберите мероприятие.')
  }

  if (
    typeof value.name !== 'string' ||
    value.name.trim().length < 2 ||
    value.name.trim().length > 60
  ) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Имя должно содержать от 2 до 60 символов.')
  }

  if (typeof value.email !== 'string') {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Введите корректный email.')
  }

  const email = value.email.trim()
  if (email.length > 120 || !EMAIL_PATTERN.test(email)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Введите корректный email.')
  }
  if (
    typeof value.quantity !== 'number' ||
    !Number.isInteger(value.quantity) ||
    value.quantity < 1 ||
    value.quantity > 3
  ) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Количество должно быть целым числом от 1 до 3.')
  }

  if (
    value.comment !== undefined &&
    (typeof value.comment !== 'string' || value.comment.length > 200)
  ) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Комментарий должен содержать не более 200 символов.',
    )
  }

  return {
    itemId: value.itemId.trim(),
    name: value.name.trim(),
    email,
    quantity: value.quantity,
    comment: typeof value.comment === 'string' ? value.comment : '',
  }
}

export function validateStoredBookings(bookings, items) {
  if (!Array.isArray(bookings)) {
    throw new Error('Файл заявок должен содержать массив.')
  }

  const itemById = Array.isArray(items) ? new Map(items.map((item) => [item.id, item])) : null
  const reservedByItem = new Map()
  const ids = new Set()

  for (const booking of bookings) {
    if (!booking || typeof booking !== 'object' || Array.isArray(booking)) {
      throw new Error('Повреждённая запись заявки.')
    }

    if (Object.keys(booking).some((field) => !BOOKING_FIELDS.includes(field))) {
      throw new Error('В заявке есть неизвестное поле.')
    }

    if (
      typeof booking.id !== 'string' ||
      booking.id.trim() === '' ||
      typeof booking.itemId !== 'string' ||
      booking.itemId.trim() === ''
    ) {
      throw new Error('Повреждённый идентификатор заявки.')
    }

    if (ids.has(booking.id)) {
      throw new Error('Идентификаторы заявок должны быть уникальными.')
    }
    ids.add(booking.id)

    if (itemById && !itemById.has(booking.itemId)) {
      throw new Error('Заявка ссылается на отсутствующее предложение.')
    }

    if (
      typeof booking.name !== 'string' ||
      booking.name.trim().length < 2 ||
      booking.name.trim().length > 60
    ) {
      throw new Error('Повреждённое имя заявки.')
    }

    if (
      typeof booking.email !== 'string' ||
      booking.email.trim().length > 120 ||
      !EMAIL_PATTERN.test(booking.email.trim())
    ) {
      throw new Error('Повреждённый email заявки.')
    }

    if (!Number.isInteger(booking.quantity) || booking.quantity < 1 || booking.quantity > 5) {
      throw new Error('Повреждённое количество заявки.')
    }

    if (typeof booking.comment !== 'string' || booking.comment.length > 200) {
      throw new Error('Повреждённый комментарий заявки.')
    }

    if (!['active', 'cancelled'].includes(booking.status)) {
      throw new Error('Повреждённый статус заявки.')
    }

    if (typeof booking.createdAt !== 'string' || !Number.isFinite(Date.parse(booking.createdAt))) {
      throw new Error('Повреждённая дата заявки.')
    }

    if (booking.status === 'active') {
      reservedByItem.set(
        booking.itemId,
        (reservedByItem.get(booking.itemId) || 0) + booking.quantity,
      )
    }
  }

  if (itemById) {
    for (const [itemId, reserved] of reservedByItem) {
      if (reserved > itemById.get(itemId).capacity) {
        throw new Error('Активные заявки превышают вместимость предложения.')
      }
    }
  }
}

export function validateCancellation(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Тело запроса должно быть объектом.')
  }

  if (Object.keys(body).length !== 1 || body.status !== 'cancelled') {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Допустимо только поле status со значением cancelled.',
    )
  }
}

export function calculateRemaining(item, bookings) {
  return (
    item.capacity -
    bookings.reduce((total, booking) => {
      if (booking.itemId === item.id && booking.status === 'active') {
        return total + booking.quantity
      }
      return total
    }, 0)
  )
}

export function presentItem(item, bookings) {
  return { ...item, remaining: calculateRemaining(item, bookings) }
}
