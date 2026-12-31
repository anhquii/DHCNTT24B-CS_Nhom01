import { describe, expect, it } from 'vitest';
import { normalizePhone, validateLogin, validateRegister } from './validation';

describe('UC-01/02 Auth validation', () => {
  it('validates register fields', () => {
    const err = validateRegister({
      fullName: 'A',
      phone: '123',
      email: 'bad',
      password: 'abc',
      confirmPassword: 'xyz',
    });
    expect(err.fullName).toBeDefined();
    expect(err.phone).toBeDefined();
    expect(err.email).toBeDefined();
    expect(err.password).toBeDefined();
    expect(err.confirmPassword).toBeDefined();

    const ok = validateRegister({
      fullName: 'Nguyễn Văn A',
      phone: '+84912345678',
      email: 'a@b.vn',
      password: 'Password1',
      confirmPassword: 'Password1',
    });
    expect(Object.keys(ok)).toHaveLength(0);
    expect(normalizePhone('+84912345678')).toBe('0912345678');

    const ok11 = validateRegister({
      fullName: 'Nguyễn Văn B',
      phone: '01234567890',
      email: 'b@b.vn',
      password: 'Password1',
      confirmPassword: 'Password1',
    });
    expect(Object.keys(ok11)).toHaveLength(0);
  });

  it('validates login fields', () => {
    expect(validateLogin('', '').username).toBeDefined();
    expect(Object.keys(validateLogin('0901234567', 'Owner1234'))).toHaveLength(0);
  });
});
