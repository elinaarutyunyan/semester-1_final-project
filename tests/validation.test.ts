import { describe, expect, it } from 'vitest'
import { parseQuantity, validateBookingInput, validateEmail } from '../src/domain/validation'

describe('external input validation', () => {
  it('rejects empty quantity and non-string values before conversion', () => {
    expect(parseQuantity('')).toBeNull()
    expect(parseQuantity('   ')).toBeNull()
    expect(parseQuantity(2)).toBeNull()
  })

  it('accepts a trimmed integer string from the form', () => {
    expect(parseQuantity(' 2 ')).toBe(2)
  })

  it('rejects fractional and out-of-range quantities', () => {
    expect(parseQuantity('2.5')).toBeNull()
    expect(parseQuantity('0')).toBeNull()
    expect(parseQuantity('6')).toBeNull()
  })

  it('validates email using the shared educational pattern', () => {
    expect(validateEmail(' person@example.com ')).toBe(true)
    expect(validateEmail('person example@example.com')).toBe(false)
  })

  it('requires numeric quantity in the API contract', () => {
    expect(() =>
      validateBookingInput({
        itemId: 'item-a',
        name: 'Анна',
        email: 'anna@example.com',
        quantity: '2',
      }),
    ).toThrow()
    expect(
      validateBookingInput({
        itemId: 'item-a',
        name: ' Анна ',
        email: 'anna@example.com',
        quantity: 2,
      }).name,
    ).toBe('Анна')
  })

  it('rejects missing required fields', () => {
    expect(() =>
      validateBookingInput({ itemId: 'item-a', email: 'anna@example.com', quantity: 1 }),
    ).toThrow()
  })

  it('rejects unknown fields', () => {
    expect(() =>
      validateBookingInput({
        itemId: 'item-a',
        name: 'Анна',
        email: 'anna@example.com',
        quantity: 1,
        admin: true,
      }),
    ).toThrow()
  })
})
