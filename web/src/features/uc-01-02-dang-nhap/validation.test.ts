import { describe, expect, it } from 'vitest'
import { normalizePhone, validateLogin, validateRegister } from './validation'

describe('UC-01 & UC-02 validation', () => {
  it('normalizes Vietnamese phone numbers with +84 and separators', () => {
    expect(normalizePhone('+84 912-345-678')).toBe('0912345678')
    expect(normalizePhone('0900 000 001')).toBe('0900000001')
  })

  it('rejects empty login credentials', () => {
    const errors = validateLogin('   ', '')
    expect(errors.username).toBeTruthy()
    expect(errors.password).toBeTruthy()
  })

  it('accepts valid login credentials', () => {
    expect(validateLogin('0900000001', 'Khach@123')).toEqual({})
  })

  it('validates register fields strictly', () => {
    const errors = validateRegister({
      fullName: 'A',
      phone: '12345',
      email: 'khong-hop-le',
      password: 'abc',
      confirmPassword: 'xyz',
    })
    expect(errors.fullName).toBeTruthy()
    expect(errors.phone).toBeTruthy()
    expect(errors.email).toBeTruthy()
    expect(errors.password).toBeTruthy()
    expect(errors.confirmPassword).toBeTruthy()
  })

  it('accepts valid register payload', () => {
    expect(
      validateRegister({
        fullName: 'Nguyễn Văn An',
        phone: '+84 912 345 678',
        email: 'an@sporthub.vn',
        password: 'Password1',
        confirmPassword: 'Password1',
      }),
    ).toEqual({})
  })
})
