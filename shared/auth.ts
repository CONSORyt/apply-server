import { z } from 'zod';

/**
 * Общие правила пароля и схемы запросов для собственной серверной
 * аутентификации администратора. Здесь нет секретов: только политика
 * и валидация, которую используют и форма, и сервер.
 */

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 256;

const PASSWORD_RULES: { id: string; label: string; test: (value: string) => boolean }[] = [
  {
    id: 'length',
    label: `Длина от ${PASSWORD_MIN_LENGTH} до ${PASSWORD_MAX_LENGTH} символов`,
    test: (value) => value.length >= PASSWORD_MIN_LENGTH && value.length <= PASSWORD_MAX_LENGTH,
  },
  {
    id: 'lower',
    label: 'Строчная латинская буква (a–z)',
    test: (value) => /[a-z]/.test(value),
  },
  {
    id: 'upper',
    label: 'Заглавная латинская буква (A–Z)',
    test: (value) => /[A-Z]/.test(value),
  },
  {
    id: 'digit',
    label: 'Цифра (0–9)',
    test: (value) => /[0-9]/.test(value),
  },
  {
    id: 'special',
    label: 'Специальный символ (! @ # $ % и т. п.)',
    test: (value) => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(value),
  },
  {
    id: 'spaces',
    label: 'Без пробелов, табуляции и переносов строк',
    test: (value) => !/[\s\u0000-\u001F\u007F]/.test(value),
  },
];

export interface PasswordRule {
  id: string;
  label: string;
  passed: boolean;
}

export function passwordChecklist(password: string): PasswordRule[] {
  return PASSWORD_RULES.map((rule) => ({
    id: rule.id,
    label: rule.label,
    passed: rule.test(password),
  }));
}

export function passwordPolicyIssues(password: string): string[] {
  return passwordChecklist(password)
    .filter((rule) => !rule.passed)
    .map((rule) => rule.label);
}

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Укажите email', invalid_type_error: 'Укажите email' })
    .trim()
    .toLowerCase()
    .min(1, 'Укажите email')
    .max(254, 'Email слишком длинный')
    .email('Укажите корректный email'),
  password: z
    .string({ required_error: 'Введите пароль', invalid_type_error: 'Введите пароль' })
    .min(1, 'Введите пароль')
    .max(PASSWORD_MAX_LENGTH, 'Слишком длинный пароль'),
});

export type LoginPayload = z.input<typeof loginSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Введите текущий пароль', invalid_type_error: 'Введите текущий пароль' })
      .min(1, 'Введите текущий пароль')
      .max(PASSWORD_MAX_LENGTH, 'Слишком длинный пароль'),
    newPassword: z
      .string({ required_error: 'Введите новый пароль', invalid_type_error: 'Введите новый пароль' })
      .max(PASSWORD_MAX_LENGTH, `Не более ${PASSWORD_MAX_LENGTH} символов`),
  })
  .superRefine((value, context) => {
    for (const issue of passwordPolicyIssues(value.newPassword)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['newPassword'],
        message: `Пароль не соответствует требованиям: ${issue.toLowerCase()}`,
      });
    }
    if (value.currentPassword === value.newPassword) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['newPassword'],
        message: 'Новый пароль должен отличаться от текущего',
      });
    }
  });

export type ChangePasswordPayload = z.input<typeof changePasswordSchema>;
