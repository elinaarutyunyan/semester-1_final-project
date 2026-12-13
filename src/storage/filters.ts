import type { SavedFilters } from '../models/types'
import { isRecord } from '../domain/validation'

const FILTERS_KEY = 'orbita.catalog-filters.v1'

export function saveFilters(filters: SavedFilters): void {
  try {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify(filters))
  } catch {
    throw new Error('Не удалось сохранить фильтры текущей вкладки.')
  }
}

export function loadFilters(): SavedFilters {
  try {
    const raw = sessionStorage.getItem(FILTERS_KEY)
    if (raw === null) return { search: '', category: 'all' }
    const parsed: unknown = JSON.parse(raw)
    if (
      !isRecord(parsed) ||
      typeof parsed.search !== 'string' ||
      typeof parsed.category !== 'string'
    ) {
      throw new Error('Повреждённые фильтры.')
    }
    return { search: parsed.search, category: parsed.category }
  } catch {
    throw new Error(
      'Фильтры повреждены или хранилище недоступно. Используются настройки по умолчанию.',
    )
  }
}
