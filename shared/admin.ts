/**
 * Единственная учётная запись администратора Golden Craft.
 * Ролей и команды больше нет: доступ есть только у одного owner-аккаунта,
 * который проверяется на сервере (adminApi).
 */

export const ADMIN_ROLES = ['owner'] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  owner: 'Администратор',
};

export function isAdminRole(value: unknown): value is AdminRole {
  return typeof value === 'string' && (ADMIN_ROLES as readonly string[]).includes(value);
}
