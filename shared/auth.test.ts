import { describe, expect, it } from 'vitest';
import { changePasswordSchema, loginSchema, passwordChecklist, passwordPolicyIssues } from './auth';

// Синтетический пароль только для тестов (не является паролем администратора).
const STRONG = 'T3st!Only#Passw0rd$2026';

describe('password policy', () => {
  it('accepts a strong password shape', () => {
    expect(passwordPolicyIssues(STRONG)).toEqual([]);
    expect(passwordChecklist(STRONG).every((rule) => rule.passed)).toBe(true);
  });

  it('reports every missing requirement', () => {
    expect(passwordPolicyIssues('short')).toEqual([
      expect.stringContaining('Длина'),
      expect.stringContaining('Заглавная'),
      expect.stringContaining('Цифра'),
      expect.stringContaining('Специальный'),
    ]);
    expect(passwordPolicyIssues('lowercaseonly').join('\n')).toContain('Заглавная');
    expect(passwordPolicyIssues('NoDigitsHere!!').join('\n')).toContain('Цифра');
    expect(passwordPolicyIssues('NoSpecialChar123').join('\n')).toContain('Специальный');
    expect(passwordPolicyIssues('Has Space 123!A').join('\n')).toContain('пробелов');
  });
});

describe('auth schemas', () => {
  it('normalizes email and rejects invalid login payloads', () => {
    const parsed = loginSchema.parse({ email: '  Admin@Example.COM ', password: STRONG });
    expect(parsed.email).toBe('admin@example.com');
    expect(loginSchema.safeParse({ email: 'not-an-email', password: 'x' }).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
  });

  it('requires a strong and different new password', () => {
    expect(
      changePasswordSchema.safeParse({ currentPassword: STRONG, newPassword: STRONG }).success,
    ).toBe(false);
    expect(
      changePasswordSchema.safeParse({ currentPassword: STRONG, newPassword: 'weak' }).success,
    ).toBe(false);

    const next = 'N3w!Strong#Pass9$Z';
    const parsed = changePasswordSchema.parse({ currentPassword: STRONG, newPassword: next });
    expect(parsed.newPassword).toBe(next);
  });
});
