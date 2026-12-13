export const CATEGORIES = [
  { id: 'moon', title: 'Луна' },
  { id: 'planets', title: 'Планеты' },
  { id: 'constellations', title: 'Созвездия' },
] as const

export type CategoryId = (typeof CATEGORIES)[number]['id']
export type BookingStatus = 'active' | 'cancelled'

export interface Item {
  id: string
  title: string
  category: CategoryId
  description: string
  feature: string
  capacity: number
  remaining: number
}

export interface Booking {
  id: string
  itemId: string
  name: string
  email: string
  quantity: number
  comment: string
  status: BookingStatus
  createdAt: string
}

export interface BookingInput {
  itemId: string
  name: string
  email: string
  quantity: number
  comment?: string
}

export interface ApiErrorBody {
  error: {
    code: string
    message: string
  }
}

export interface Draft {
  itemId: string
  name: string
  email: string
  quantity: string
  comment: string
}

export interface SavedFilters {
  search: string
  category: string
}

export interface ApiError extends Error {
  code: string
  status: number
}
