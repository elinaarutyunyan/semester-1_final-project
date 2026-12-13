import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { initializeStorage, readBookings, readItems, saveBookings } from './storage.js'
import {
  calculateRemaining,
  presentItem,
  validateBooking,
  validateCancellation,
  validateCatalog,
  validateStoredBookings,
  HttpError,
} from './validation.js'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const DIST = resolve(ROOT, 'dist')
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
}
let requestQueue = Promise.resolve()

function sendJson(response, status, value, headers = {}) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    ...headers,
  })
  response.end(JSON.stringify(value))
}

async function readRequestBody(request) {
  const chunks = []
  let size = 0

  for await (const chunk of request) {
    size += chunk.length
    if (size > 1024 * 1024) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Размер запроса превышает 1 МБ.')
    }
    chunks.push(chunk)
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new HttpError(400, 'INVALID_JSON', 'Тело запроса содержит некорректный JSON.')
  }
}

function decodeRouteId(value) {
  try {
    return decodeURIComponent(value)
  } catch {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Некорректный идентификатор.')
  }
}

async function readValidatedData() {
  const [items, bookings] = await Promise.all([readItems(), readBookings()])
  validateCatalog(items)
  validateStoredBookings(bookings, items)
  return { items, bookings }
}

async function handleApi(request, response, url) {
  const pathname = url.pathname
  const itemMatch = pathname.match(/^\/api\/items\/([^/]+)$/)
  const bookingMatch = pathname.match(/^\/api\/bookings\/([^/]+)$/)
  const knownRoute =
    pathname === '/api/items' ||
    pathname === '/api/bookings' ||
    Boolean(itemMatch) ||
    Boolean(bookingMatch)

  if (!knownRoute) {
    sendJson(response, 404, {
      error: { code: 'NOT_FOUND', message: 'Маршрут не найден.' },
    })
    return
  }

  const allowed =
    pathname === '/api/items' || itemMatch
      ? 'GET'
      : pathname === '/api/bookings'
        ? 'GET, POST'
        : 'PATCH'

  if (!allowed.split(', ').includes(request.method)) {
    sendJson(
      response,
      405,
      {
        error: {
          code: 'METHOD_NOT_ALLOWED',
          message: 'Метод не поддерживается для этого маршрута.',
        },
      },
      { Allow: allowed },
    )
    return
  }

  try {
    if (request.method === 'POST' || request.method === 'PATCH') {
      const contentType = request.headers['content-type'] || ''
      if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
        throw new HttpError(
          415,
          'UNSUPPORTED_MEDIA_TYPE',
          'Для этого запроса требуется Content-Type: application/json.',
        )
      }
    }

    if (request.method === 'GET' && pathname === '/api/items') {
      const { items, bookings } = await readValidatedData()
      sendJson(
        response,
        200,
        items.map((item) => presentItem(item, bookings)),
      )
      return
    }

    if (request.method === 'GET' && itemMatch) {
      const itemId = decodeRouteId(itemMatch[1])
      const { items, bookings } = await readValidatedData()
      const item = items.find((entry) => entry.id === itemId)
      if (!item) throw new HttpError(404, 'NOT_FOUND', 'Предложение не найдено.')
      sendJson(response, 200, presentItem(item, bookings))
      return
    }
    if (request.method === 'GET' && pathname === '/api/bookings') {
      const { bookings } = await readValidatedData()
      const sorted = bookings
        .map((booking, index) => ({ booking, index }))
        .sort(
          (left, right) =>
            right.booking.createdAt.localeCompare(left.booking.createdAt) ||
            left.index - right.index,
        )
        .map(({ booking }) => booking)
      sendJson(response, 200, sorted)
      return
    }

    if (request.method === 'POST' && pathname === '/api/bookings') {
      const input = validateBooking(await readRequestBody(request))
      const { items, bookings } = await readValidatedData()
      const item = items.find((entry) => entry.id === input.itemId)

      if (!item) throw new HttpError(404, 'NOT_FOUND', 'Предложение не найдено.')

      const remaining = calculateRemaining(item, bookings)
      if (input.quantity > remaining) {
        throw new HttpError(
          409,
          'CAPACITY_EXCEEDED',
          `Недостаточно мест. Сейчас доступно: ${remaining}.`,
        )
      }

      const booking = {
        id: `booking-${Date.now().toString(36)}-${randomUUID()}`,
        ...input,
        status: 'active',
        createdAt: new Date().toISOString(),
      }

      await saveBookings([...bookings, booking])
      sendJson(response, 201, booking)
      return
    }

    if (request.method === 'PATCH' && bookingMatch) {
      const body = await readRequestBody(request)
      validateCancellation(body)
      const bookingId = decodeRouteId(bookingMatch[1])
      const { bookings } = await readValidatedData()
      const existing = bookings.find((entry) => entry.id === bookingId)

      if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Заявка не найдена.')

      if (existing.status === 'cancelled') {
        sendJson(response, 200, existing)
        return
      }

      const updated = { ...existing, status: 'cancelled' }
      const nextBookings = bookings.map((entry) => (entry.id === bookingId ? updated : entry))

      await saveBookings(nextBookings)
      sendJson(response, 200, updated)
    }
  } catch (error) {
    if (error instanceof HttpError) {
      sendJson(response, error.status, {
        error: { code: error.code, message: error.message },
      })
      return
    }

    sendJson(response, 500, {
      error: {
        code: 'STORAGE_ERROR',
        message: 'Не удалось прочитать или сохранить данные. Повторите попытку позже.',
      },
    })
  }
}

async function serveStatic(response, pathname) {
  let requestedPath

  try {
    requestedPath = pathname === '/' ? '/index.html' : decodeURIComponent(pathname)
  } catch {
    response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' })
    response.end('Bad Request')
    return
  }

  const filePath = resolve(DIST, `.${requestedPath}`)

  if (filePath !== DIST && !filePath.startsWith(`${DIST}${sep}`)) {
    response.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
    response.end('Forbidden')
    return
  }

  try {
    const fileStat = await stat(filePath)
    const actualPath = fileStat.isDirectory() ? resolve(filePath, 'index.html') : filePath
    const content = await readFile(actualPath)

    response.writeHead(200, {
      'Content-Type': MIME_TYPES[extname(actualPath)] || 'application/octet-stream',
    })
    response.end(content)
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : ''
    const status = code === 'ENOENT' || code === 'ENOTDIR' ? 404 : 500

    response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' })
    response.end(status === 404 ? 'Not Found' : 'Unable to read frontend resource')
  }
}

const server = createServer((request, response) => {
  const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`)
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    requestQueue = requestQueue
      .then(() => handleApi(request, response, url))
      .catch(() => {
        if (!response.headersSent) {
          sendJson(response, 500, {
            error: {
              code: 'STORAGE_ERROR',
              message: 'Внутренняя ошибка сервера.',
            },
          })
        }
      })
    return
  }

  void serveStatic(response, url.pathname)
})

await initializeStorage()

const port = Number(process.env.PORT || 3000)
server.listen(port, '0.0.0.0', () => {
  process.stdout.write(`Orbita server listening on http://localhost:${port}\n`)
})
