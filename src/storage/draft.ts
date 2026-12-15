import { isRecord } from '../domain/validation'
import type { Draft } from '../models/types'

const DRAFT_KEY = 'orbita.booking-draft.v1:defense'

export function saveDraft(draft: Draft): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
  } catch {
    throw new Error('Не удалось сохранить черновик. Проверьте настройки браузера.')
  }
}

export function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (raw === null) return null
    const parsed: unknown = JSON.parse(raw)
    if (
      !isRecord(parsed) ||
      typeof parsed.itemId !== 'string' ||
      typeof parsed.name !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.quantity !== 'string' ||
      typeof parsed.comment !== 'string'
    )
      throw new Error('Повреждённый черновик.')
    return {
      itemId: parsed.itemId,
      name: parsed.name,
      email: parsed.email,
      quantity: parsed.quantity,
      comment: parsed.comment,
    }
  } catch {
    throw new Error(
      'Черновик повреждён или хранилище недоступно. Продолжить можно без восстановления.',
    )
  }
}

export function removeDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY)
  } catch {
    throw new Error('Не удалось удалить черновик из хранилища.')
  }
}
