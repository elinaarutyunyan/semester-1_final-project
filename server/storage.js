import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const DATA_DIRECTORY = resolve(process.env.DATA_DIR || join(ROOT, '.runtime'))
export const ITEMS_FILE = join(DATA_DIRECTORY, 'items.json')
export const BOOKINGS_FILE = join(DATA_DIRECTORY, 'bookings.json')
export const SEED_FILE = join(ROOT, 'data', 'items.seed.json')

async function fileExists(path) {
  try {
    await stat(path)
    return true
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')
      return false
    throw error
  }
}

async function readJson(path, fallback) {
  try {
    const content = await readFile(path, 'utf8')
    return JSON.parse(content)
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')
      return fallback
    throw error
  }
}

export async function writeJsonAtomic(path, value) {
  await mkdir(dirname(path), { recursive: true })
  const temporary = `${path}.${process.pid}.tmp`
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
  await rename(temporary, path)
}

export async function initializeStorage() {
  await mkdir(DATA_DIRECTORY, { recursive: true })
  const seed = await readJson(SEED_FILE, null)
  if (!Array.isArray(seed)) throw new Error('Seed-каталог повреждён.')
  if (await fileExists(ITEMS_FILE)) {
    const items = await readJson(ITEMS_FILE, null)
    if (!Array.isArray(items)) throw new Error('Файл каталога должен содержать массив.')
  } else {
    await writeJsonAtomic(ITEMS_FILE, seed)
  }
  if (await fileExists(BOOKINGS_FILE)) {
    const bookings = await readJson(BOOKINGS_FILE, null)
    if (!Array.isArray(bookings)) throw new Error('Файл заявок должен содержать массив.')
  } else {
    await writeJsonAtomic(BOOKINGS_FILE, [])
  }
}

export async function readItems() {
  const value = await readJson(ITEMS_FILE, null)
  if (!Array.isArray(value)) throw new Error('Файл каталога отсутствует или повреждён.')
  return value
}

export async function readBookings() {
  const value = await readJson(BOOKINGS_FILE, null)
  if (!Array.isArray(value)) throw new Error('Файл заявок отсутствует или повреждён.')
  return value
}

export async function saveBookings(bookings) {
  await writeJsonAtomic(BOOKINGS_FILE, bookings)
}

export async function resetSeed() {
  const seed = await readJson(SEED_FILE, null)
  if (!Array.isArray(seed)) throw new Error('Seed-каталог повреждён.')
  await mkdir(DATA_DIRECTORY, { recursive: true })
  await writeJsonAtomic(ITEMS_FILE, seed)
  await writeJsonAtomic(BOOKINGS_FILE, [])
}
