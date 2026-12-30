/**
 * Golden Craft Season 3 — Netlify Functions.
 *
 * Одна функция `api` (файл functions/dist/api.js) обслуживает все маршруты
 * /api/* same-origin (см. netlify.toml):
 *  - POST /api/applications — публичная отправка заявки (замена callable
 *    submitApplication);
 *  - /api/auth/* — серверная аутентификация единственного администратора
 *    (HttpOnly-cookie, CSRF, rate limit, смена пароля);
 *  - /api/admin/* — привилегированные операции только после проверки сессии.
 *
 * Firestore-триггеры Firebase Cloud Functions больше не используются:
 * публичная статистика обновляется в тех же транзакциях, что и заявка/решение,
 * а письмо о решении отправляется сразу после коммита review (идемпотентно,
 * с записью в mailLogs).
 */

export { default } from './adminApi';
