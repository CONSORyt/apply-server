# Golden Craft Season 3

Сайт приёма заявок на третий сезон Minecraft-сервера **Golden Craft**: публичный лендинг, многошаговая форма заявки, админ-панель с собственной серверной аутентификацией, автоматические письма о решении и серверная проверка всех данных.

> **Архитектура:** статический React/Vite-сайт и Netlify Functions находятся в одном проекте Netlify. Firebase используется только как **Cloud Firestore на тарифе Spark**; Firebase Cloud Functions и тариф Blaze **не требуются**. Весь серверный код (`/api/*`) выполняется в Netlify Functions с Firebase Admin SDK.
>
> **Важно:** приватные ссылки Discord и Telegram не публикуются на сайте. Они хранятся только в серверных переменных окружения Netlify и попадают исключительно в письмо об одобренной заявке.
>
> **Firebase Authentication не используется.** Вход в админ-панель обслуживается собственной серверной подсистемой: один администратор (`supp-goldencraft@outlook.com`), scrypt-хеш пароля в Firestore, серверные сессии в HttpOnly-cookie, CSRF-токены и ограничение попыток входа. Подробности — в разделе [Архитектура аутентификации](#архитектура-аутентификации).

---

## Содержание

- [Что реализовано](#что-реализовано)
- [Стек](#стек)
- [Архитектура Spark + Netlify Functions](#архитектура-spark--netlify-functions)
- [Архитектура аутентификации](#архитектура-аутентификации)
- [Структура проекта](#структура-проекта)
- [Быстрый старт и безопасный локальный запуск](#быстрый-старт-и-безопасный-локальный-запуск)
- [Переменные окружения и секреты](#переменные-окружения-и-секреты)
- [Настройка Firebase (только Firestore)](#настройка-firebase-только-firestore)
- [Единственный администратор и смена пароля](#единственный-администратор-и-смена-пароля)
- [Почта Resend](#почта-resend)
- [Деплой на Netlify](#деплой-на-netlify)
- [API и модель данных](#api-и-модель-данных)
- [Админ-панель](#админ-панель)
- [Безопасность](#безопасность)
- [Проверка и тесты](#проверка-и-тесты)
- [Что нужно сделать вручную перед запуском](#что-нужно-сделать-вручную-перед-запуском)
- [Troubleshooting](#troubleshooting)

---

## Что реализовано

### Публичная часть

- Тёмный gaming-дизайн: чёрный/графитовый фон, золотой акцент `#FFC928`, адаптив, анимации, reveal-эффекты, 3D-куб.
- Главная страница:
  - hero с версией `1.21.11`, ядром Paper, IP `mc.goldencraft.fun`, свободными местами;
  - бегущая строка с ключевыми правилами;
  - блок о сервере: SMP, 30 мест, без приватов, PvP/гриферство/воровство разрешены, без вайпов, донаты;
  - блок отбора: живая статистика мест, шаги подачи, защита от дублей;
  - тизер уникальных механик S3 (намеренно без деталей);
  - правила в аккордеоне: общие, PvP/территория, голосовой чат, аккаунты, наказания;
  - контакты: `supp-goldencraft@outlook.com`, `https://goldencraft.fun`;
  - футер без приватных ссылок.
- Отдельная страница политики конфиденциальности и страница 404.
- SEO: title/description/OG/Twitter, canonical, JSON-LD, `robots.txt`, `sitemap.xml`, `site.webmanifest`, favicon, OG-изображение. Canonical, sitemap и ссылки в письмах указывают на сайт заявок `https://apply.goldencraft.fun`; публичная ссылка-контакт `https://goldencraft.fun` ведёт на основной сайт сообщества.

### Форма заявки

- 3 шага: игрок → контент → о себе.
- Поля: Minecraft-ник, возраст, email, Discord, часовой пояс, опыт, часы в неделю, ссылка на YouTube/Twitch, подписчики, активность на площадках, мотивация, рассказ о себе, согласие с правилами.
- Клиентская и серверная валидация одной схемой Zod.
- Автоопределение часового пояса, подсказки, счётчики символов, inline-ошибки.
- Honeypot, идемпотентный `submissionId`, защита от двойной отправки.
- Отправка через same-origin `POST /api/applications` (Netlify Function, а не Firebase callable).
- Дружелюбные ошибки: дубль ника, кулдаун повторной подачи, закрытый набор, лимиты.
- Экран успеха с номером `GC3-0001` и кнопкой копирования.
- Если публичная конфигурация Firebase не задана, форма показывает понятное предупреждение (как и раньше), а статистика мест не загружается.

### Админ-панель

- Отдельная страница входа `/admin/login` (email + пароль, проверка на сервере).
- Защищённые маршруты `/admin` (заявки) и `/admin/security` (смена пароля и информация о защите). Старый `/admin/team` перенаправляет на `/admin/security`.
- Дашборд:
  - загрузка заявок с защищённого API;
  - статистика: всего, на рассмотрении, новые за 24 часа, принято, отклонено;
  - поиск по нику, номеру, email, Discord, каналу;
  - фильтр по статусу, сортировка по дате/нику;
  - адаптивная таблица и карточки для мобильных;
  - loading / empty / error состояния, кнопка обновления.
- Карточка заявки:
  - все поля, контакты, кликабельные ссылки, копирование Discord;
  - даты подачи, изменения, решения, проверки;
  - комментарий модератора;
  - принятие/отклонение с подтверждением;
  - защита от одновременного решения (`expectedStatus`);
  - журнал писем: статус, триггер, время, ошибка;
  - повторная отправка письма.
- Безопасность:
  - вход по единственной учётной записи, самостоятельная регистрация отсутствует;
  - смена пароля с проверкой текущего пароля и отзывом всех сессий;
  - кнопка «Выйти» завершает серверную сессию.

### Серверная часть

- Все `/api/*` маршруты обслуживает одна Netlify Function `api` (`functions/dist/api.js`) с Firebase Admin SDK.
- Создание и изменение заявок — только на сервере.
- Транзакционные блокировки дублей: `nicknameLocks`, `submissionLocks`.
- Сквозная нумерация `GC3-0001` через `counters/applications`.
- Контроль 30 мест через `counters/season` и атомарное обновление `publicStats/season3`.
- Rate limit формы: 4 отправки/час на хеш IP, 2/сутки на хеш email, без хранения исходного IP.
- Письма Resend: отдельный шаблон для одобрения и отказа, идемпотентность по `applicationId_status_statusChangedAt`.
- Ошибки писем сохраняются в `mailLogs` и видны администратору; сбой письма не отменяет уже сохранённое решение.
- Публичная статистика без PII в `publicStats/season3`.

---

## Стек

| Слой | Технологии |
|---|---|
| Frontend | React 19, TypeScript 5.9, Vite 7, React Router 7, Tailwind CSS 3, lucide-react |
| Валидация | Zod 3 (общие схемы клиента и сервера) |
| Backend | Netlify Functions (Node.js 22, Web `Request`/`Response`) + Firebase Admin SDK 14 |
| База | Cloud Firestore (Admin SDK на сервере, тариф Spark) |
| Аутентификация администратора | Собственная серверная: `node:crypto` scrypt, серверные сессии, HttpOnly-cookie, CSRF, ограничение попыток входа |
| Письма | Resend API |
| Деплой | Netlify (SPA + Functions, `apply.goldencraft.fun`) + Firebase (только Firestore rules/indexes) |
| Тесты | Vitest |

---

## Архитектура Spark + Netlify Functions

```text
Браузер
  │
  ├─ GET /, /apply, /admin/... ──────────────► Netlify static (dist/, SPA fallback)
  │
  ├─ /api/* (same-origin) ─── rewrite 200 ───► Netlify Function `api`
  │                                             functions/dist/api.js
  │                                               ├─ POST /api/applications (публично)
  │                                               ├─ /api/auth/*           (сессии, CSRF)
  │                                               └─ /api/admin/*          (сессия + CSRF)
  │                                                     │
  │                                                     ├─► Cloud Firestore (Admin SDK)
  │                                                     └─► Resend API (письма)
  │
  └─ publicStats/season3 (публичное чтение) ──► Cloud Firestore (Firebase Web SDK)
```

### Что изменилось по сравнению с Cloud Functions

- **Firebase Cloud Functions удалены из архитектуры**: `firebase.json` больше не содержит секцию `functions`, зависимости `firebase-functions` нет, деплой функций в Firebase не требуется, тариф Blaze не нужен.
- **Публичная отправка заявки**: бывший callable `submitApplication` заменён на `POST /api/applications` с JSON-телом. Ответ и формат ошибок (`fieldErrors`, `reason`, `retryAfter`, `applicationNumber`) сохранены, поэтому клиентская логика ошибок не менялась.
- **Один HTTP-роутер `/api/*`**: прежние маршруты `/api/auth/*` и `/api/admin/*` сохранены без изменений. Cookie сессии остаётся first-party, CORS не нужен.
- **Замена Firestore-триггеров:**
  - `publicStats/season3` обновляется **в той же транзакции**, что и создание заявки или изменение статуса. Если документ статистики отсутствует/повреждён, выполняется безопасный пересчёт после коммита; администратор также может нажать «Пересчитать статистику» (`POST /api/admin/stats/refresh`).
  - Письмо о решении (`accepted`/`rejected`) отправляется **сразу после коммита** транзакции review. Идемпотентность обеспечивается детерминированным ID `mailLogs/{applicationId}_{status}_{statusChangedAtMillis}` и транзакционной резервацией записи. Ошибка Resend или конфигурации записывается в `mailLogs` (`state: failed`, текст ошибки), не отменяет решение и не приводит к дублю письма; администратор может повторить отправку вручную.
  - Повторное сохранение того же статуса или изменение только комментария письмо не отправляет.
- **Ограничение времени ответа:** Netlify Functions по умолчанию имеют таймаут 10 секунд, поэтому запрос к Resend ограничен 5 секундами, чтобы ошибка успела записаться в `mailLogs`.
- **Firestore Rules** не изменились по смыслу: публично читается только `publicStats/{docId}`, весь остальной доступ клиентов запрещён. Запись идёт только через Admin SDK из Netlify Functions.

> **Примечание:** старые Cloud Functions (`adminApi`, `submitApplication`, `onApplicationStatusChanged`, `onApplicationWritten`), если они уже были задеплоены в Firebase-проекте, нужно удалить вручную после проверки новой архитектуры (см. [Что нужно сделать вручную перед запуском](#что-нужно-сделать-вручную-перед-запуском)). В рамках миграции никаких удалений и деплоев в реальном Firebase-проекте не выполнялось.

---

## Архитектура аутентификации

### Учётная запись

- Допустим только один администратор: `supp-goldencraft@outlook.com`.
- В Firestore хранится служебный документ `adminAuth/account`:
  - `email`;
  - `passwordHash` — `scrypt$N$r$p$<salt base64url>$<derivedKey base64url>`;
  - `passwordVersion`, `createdAt`, `passwordChangedAt`, `updatedAt`, `updatedBy`.
- Параметры scrypt: `N = 131072` (2¹⁷), `r = 8`, `p = 1`, длина ключа 64 байта, случайная соль 16 байт, `maxmem` 256 МиБ. Сравнение — `timingSafeEqual`.
- Открытый пароль не хранится ни в Firestore, ни в переменных окружения, ни в исходниках, ни в логах. Документ создаётся/обновляется только CLI-скриптом `functions/scripts/set-admin-password.mjs` или формой смены пароля.
- Регистрации на сайте нет. Любой другой email получает тот же ответ `401 INVALID_CREDENTIALS`, что и неверный пароль; для чужого email/неинициализированного аккаунта сервер всё равно выполняет scrypt-проверку (выравнивание времени).

### Вход и сессия

1. Клиент отправляет `POST /api/auth/login` с JSON `{ email, password }`.
2. Сервер проверяет формат, ограничения попыток, нормализует email, сверяет его с единственным разрешённым и проверяет пароль по хешу.
3. При успехе создаётся случайный токен сессии (32 байта, base64url). В Firestore `adminSessions/{sha256(token)}` сохраняются `email`, `passwordVersion`, `csrfToken`, `createdAt`, `lastSeenAt`, `expiresAt`. В базе нет самого токена cookie.
4. Клиент получает cookie `__Host-gc_admin_session` с атрибутами `Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=43200` (абсолютный срок жизни — 12 часов, не продлевается) и JSON с `csrfToken`.
5. CSRF-токен хранится только в памяти вкладки и отправляется в заголовке `X-CSRF-Token` при каждом POST (`/auth/logout`, `/auth/change-password`, `/admin/*`).
6. `GET /api/auth/session` всегда отвечает `200`: `{ authenticated: false }` для невалидной/истёкшей/отозванной cookie (с её очисткой) или `{ authenticated: true, admin, csrfToken, expiresAt }`.
7. При каждом запросе к `/api/admin/*` сервер заново проверяет cookie, документ сессии, срок действия, `passwordVersion`, совпадение email и единственную учётную запись. Для POST дополнительно проверяется CSRF; несовпадение — `403 CSRF_INVALID`.
8. `POST /api/auth/logout` (с CSRF) удаляет документ сессии и очищает cookie. Повторное использование старой cookie даёт `401`.

### Ограничение попыток входа

- Не более 5 неудачных попыток за 15 минут отдельно по хешу IP и по хешу нормализованного email (`adminLoginLimits`, ключи `ip_<hash>`, `account_<hash>`).
- 6-я попытка (и любая последующая до конца окна) возвращает `429 TOO_MANY_ATTEMPTS`, заголовок `Retry-After` и `details.retryAfter` / `details.retryAfterSeconds`.
- Блокировка по аккаунту действует даже при смене IP. Успешный вход очищает счётчики для пары IP + email.
- Неверный текущий пароль при смене пароля также учитывается лимитером.

### Смена пароля

- **В интерфейсе:** `/admin/security` → текущий пароль, новый пароль, повтор. Требования к новому паролю: 12–256 символов, строчная и заглавная латинские буквы, цифра, специальный символ, без пробелов и управляющих символов, отличается от текущего. После успеха:
  - `passwordVersion` увеличивается в транзакции, хеш перезаписывается;
  - все сессии отзываются, текущая cookie очищается;
  - интерфейс перенаправляет на `/admin/login` с сообщением «Пароль изменён. Все сессии завершены. Войдите с новым паролем.».
- **Из CLI (восстановление доступа/первичная установка):**

```bash
# Интерактивный скрытый ввод (рекомендуется)
npm --prefix functions run admin:set-password -- --project=<project-id>

# Для автоматизации: пароль передаётся только через stdin, не аргументом
printf '%s\n' "$ADMIN_PASSWORD" | npm --prefix functions run admin:set-password -- --project=<project-id> --password-stdin
```

Windows PowerShell (скрытый ввод):

```powershell
npm --prefix functions run admin:set-password -- --project=<project-id>
```

CLI-скрипт требует Firebase Admin credentials (`gcloud auth application-default login` или `GOOGLE_APPLICATION_CREDENTIALS=path/to/service-account.json`), записывает только scrypt-хеш, увеличивает `passwordVersion`, отзывает все сессии, очищает лимиты входа и пишет аудит `auth.password_reset_cli`. Пароль и хеш в вывод не попадают.

### Аудит и приватность

- В `auditLogs` пишутся `auth.login_succeeded`, `auth.logout`, `auth.password_changed`, `auth.password_reset_cli`, а также `status_changed` / `comment_updated`.
- В логи Netlify Functions не попадают пароли, токены, cookie и тела запросов; IP для логов хешируется и обрезается. Сервисный аккаунт и ключи Resend не логируются.

---

## Структура проекта

```text
apply.goldencraft.fun/
├─ index.html                     # SEO, OG, JSON-LD, шрифты
├─ src/
│  ├─ main.tsx                    # bootstrap, провайдеры
│  ├─ App.tsx                     # маршруты и навигационная защита /admin
│  ├─ index.css                   # Tailwind, дизайн-система, анимации
│  ├─ types.ts                    # типы клиентских записей (ISO-даты)
│  ├─ components/
│  │  ├─ admin/                   # AdminShell, ApplicationDrawer, ConfirmDialog
│  │  ├─ home/                    # секции лендинга
│  │  ├─ layout/                  # header, footer, layout, scroll manager
│  │  └─ ui/                      # button, input-обёртки, modal, badges и т.д.
│  ├─ context/                    # AuthContext (состояние сессии), ToastContext
│  ├─ hooks/                      # useApplications, useMailLogs, usePublicStats
│  ├─ lib/                        # api (fetch + CSRF), firebase (только publicStats), errors, utils
│  └─ pages/                      # Home, Apply, Privacy, 404, admin/{Login,Dashboard,Security}
├─ shared/
│  ├─ application.ts              # Zod-схемы заявки, статусы, номер
│  ├─ auth.ts                     # политика пароля, схемы входа и смены пароля
│  ├─ admin.ts                    # профиль единственного администратора
│  ├─ constants.ts                # публичные константы
│  ├─ application.test.ts         # unit-тесты схем заявки
│  └─ auth.test.ts                # unit-тесты политики пароля и схем auth
├─ functions/                     # исходники и сборка Netlify Functions
│  ├─ src/
│  │  ├─ index.ts                 # default export Netlify Function `api`
│  │  ├─ adminApi.ts              # Web Request/Response роутер /api/*: auth + админ + submit
│  │  ├─ config.ts                # серверная конфигурация из env (без firebase-functions)
│  │  ├─ firebase.ts              # ленивая инициализация Firebase Admin SDK
│  │  ├─ firebaseCredentials.ts   # разбор FIREBASE_SERVICE_ACCOUNT_JSON / _BASE64
│  │  ├─ auth/                    # config, password (scrypt), session, rateLimit, service
│  │  ├─ http/api.ts              # ApiError, JSON-ответы, чтение тела, resolveApiPath
│  │  ├─ admin/                   # data (whitelist-сериализация), stats
│  │  ├─ applications/            # submit.ts (POST /api/applications), review.ts
│  │  ├─ mail/                    # service (Resend, mailLogs), templates, resend.ts
│  │  ├─ triggers/                # decisionEmail.ts / publicStats.ts — бывшие триггеры,
│  │  │                           #   теперь вызываются из submit/review после коммита
│  │  ├─ lib/                     # errors, logger, rateLimit, stats
│  │  ├─ adminApi.test.ts         # тесты роутера, auth/CSRF, маршрутов
│  │  ├─ firebaseCredentials.test.ts
│  │  └─ mail/templates.test.ts
│  ├─ scripts/
│  │  ├─ set-admin-password.mjs   # установка/сброс пароля администратора
│  │  ├─ init-counters.mjs        # инициализация счётчиков и publicStats
│  │  └─ dev-server.mjs           # локальный HTTP-адаптер для dist/api.js (не для продакшена)
│  ├─ dist/api.js                 # результат сборки tsup (генерируется)
│  ├─ .env.example                # шаблон серверных значений
│  ├─ package.json
│  └─ tsconfig.json / tsup.config.ts
├─ scripts/
│  └─ write-api-redirects.mjs     # генерация dist/_redirects для Netlify
├─ firestore.rules                # публично только publicStats, остальное deny
├─ firestore.indexes.json
├─ firebase.json                  # только firestore + эмулятор firestore (без functions)
├─ netlify.toml                   # build, functions, /api/* rewrite, headers/CSP
├─ public/                        # favicon, og-image, robots, sitemap, manifest
├─ .env.example                   # шаблон клиентских переменных
├─ .firebaserc.example            # шаблон проекта Firebase
└─ README.md
```

---

## Быстрый старт и безопасный локальный запуск

### Требования

- Node.js **20.19+** (рекомендуется 22 LTS; проект собирается и на Node 24).
- npm 10+.
- Firebase CLI (`npm i -g firebase-tools`) — для эмулятора Firestore и деплоя rules/indexes.
- Java 21+ — только для локального эмулятора Firestore. Если `java -version` показывает старую версию, задайте `JAVA_HOME` на JDK 21+ перед запуском эмулятора.
- Netlify CLI **не обязателен**: для локальной проверки функций используется `functions/scripts/dev-server.mjs`; на Netlify функции собираются в `functions/dist`.

### Установка

```bash
npm install
npm --prefix functions install
```

(В CI/на Netlify используется `npm ci`.)

### Клиентская конфигурация

```powershell
# Windows PowerShell
Copy-Item .env.example .env.local
```

```bash
# macOS/Linux
cp .env.example .env.local
```

Заполните `.env.local` значениями из **Firebase Console → Project settings → Your apps → Web app**:

```dotenv
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_USE_FIREBASE_EMULATORS=false
VITE_SITE_URL=https://apply.goldencraft.fun
```

`VITE_FIREBASE_*` не являются секретами: они попадают в браузерный бандл и нужны только для чтения `publicStats/season3` (обезличенная статистика). Отправка заявки и админ-панель работают через same-origin `/api/*`. `VITE_FUNCTIONS_REGION` больше не используется.

### Безопасный локальный запуск (эмулятор Firestore + локальный адаптер Netlify Function)

Это рекомендуемый способ разработки: **реальные данные Firestore и реальные письма не затрагиваются**. Понадобятся 3–4 терминала.

1. **Соберите функции** (нужно после изменений серверного кода):

```bash
npm run functions:build
```

2. **Запустите только эмулятор Firestore** (терминал A; Java 21+ в `JAVA_HOME`):

```powershell
$env:JAVA_HOME = "<путь к JDK 21+>" # например, C:\Users\<user>\AppData\Local\Programs\Eclipse Adoptium\jdk-21...
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
firebase.cmd emulators:start --only firestore --project demo-goldencraft
```

> В Windows PowerShell команда `firebase` может быть заблокирована политикой выполнения для `firebase.ps1`; используйте `firebase.cmd` (или `cmd /c firebase ...`).

Эмулятор слушает `127.0.0.1:8080` (UI — `127.0.0.1:4000`). Cloud Functions больше не запускаются.

3. **Создайте пароль администратора и счётчики в эмуляторе** (терминал B; данные эфемерны и исчезают после перезапуска эмулятора):

```powershell
$env:FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080"
npm --prefix functions run admin:set-password -- --project=demo-goldencraft
npm --prefix functions run counters:init -- --project=demo-goldencraft
Remove-Item Env:FIRESTORE_EMULATOR_HOST
```

Пароль вводится скрыто. Не используйте реальный пароль от продакшена в эмуляторе.

4. **Запустите локальный сервер Netlify Function** (терминал C):

```powershell
$env:FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080"
$env:FIREBASE_PROJECT_ID = "demo-goldencraft"
$env:RATE_LIMIT_SALT = "local-emulator-only-salt"
npm run api:dev
```

Сервер поднимается на `http://127.0.0.1:8888` и обслуживает все `/api/*` маршруты (см. `functions/scripts/dev-server.mjs`). Переменные, заданные в окружении терминала, имеют приоритет; `functions/.env` подхватывается автоматически, если файл существует. Для эмулятора достаточно переменных выше.

> **Безопасность локальных писем:** если в `functions/.env` лежат боевые `RESEND_API_KEY`, `DISCORD_INVITE_URL` и `TELEGRAM_INVITE_URL`, то при принятии/отклонении заявки в эмуляторе сервер попытается отправить **реальное** письмо с реальными инвайтами. Для локальных экспериментов с решениями используйте отдельный локальный `functions/.env` без `RESEND_API_KEY` (или временно переименуйте боевой файл). Без `RESEND_API_KEY` письма не отправляются: запись в `mailLogs` получит `state: failed` с понятной ошибкой конфигурации, а само решение сохранится — это нормальное поведение для локальной проверки. Для проверки реальной отправки задайте `RESEND_API_KEY` в окружении терминала C и используйте только свой тестовый email.

5. **Запустите Vite dev-сервер** (терминал D):

```bash
npm run dev
```

- Сайт: `http://localhost:5173`
- Вход администратора: `http://localhost:5173/admin/login`
- Vite проксирует `/api/*` на `http://127.0.0.1:8888`. Переопределить цель можно через `VITE_DEV_API_PROXY_TARGET`.

Для локального просмотра публичной статистики через эмулятор положите в `.env.local` демо-конфигурацию Firebase и `VITE_USE_FIREBASE_EMULATORS=true`: клиент будет читать `publicStats/season3` с `127.0.0.1:8080` (API-ключи могут быть фиктивными, project id — `demo-goldencraft`). Перед сборкой для продакшена удалите/переключите `.env.local` на реальные значения и `VITE_USE_FIREBASE_EMULATORS=false`.

> **Чего делать не стоит:** запускать локальный сервер с реальным сервисным аккаунтом Firebase, если вы не хотите менять боевые данные Firestore. Для локальной разработки используйте эмулятор.

### Проверки

```bash
npm run typecheck
npm test
npm run functions:typecheck
npm run functions:test
npm run functions:build
npm run build
```

`npm run build` выполняет `tsc -b`, `vite build`, сборку функций (`functions/dist/api.js`) и генерацию `dist/_redirects` с rewrite `/api/*` на `/.netlify/functions/api/:splat`.

---

## Переменные окружения и секреты

### 1. Клиент / сборка Netlify (не секреты, попадают в бандл)

Задаются в `.env.local` локально и в **Netlify → Site configuration → Environment variables** для сборки.

| Переменная | Обязательна | Назначение |
|---|---|---|
| `VITE_FIREBASE_API_KEY` | да | Firebase Web API key (для чтения `publicStats/season3`) |
| `VITE_FIREBASE_PROJECT_ID` | да | Project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | да | Storage bucket (из конфигурации Web app) |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | да | Sender ID |
| `VITE_FIREBASE_APP_ID` | да | App ID |
| `VITE_SITE_URL` | нет | Canonical/OG, по умолчанию `https://apply.goldencraft.fun` |
| `VITE_USE_FIREBASE_EMULATORS` | нет | `true` только локально для эмулятора Firestore; в Netlify — `false` или не задавать |
| `VITE_API_BASE_URL` | нет | По умолчанию `/api`; менять не нужно |
| `VITE_DEV_API_PROXY_TARGET` | нет | Только локальный dev: цель Vite-прокси `/api/*`, по умолчанию `http://127.0.0.1:8888` |

> `VITE_FUNCTIONS_REGION` удалена и не используется. Любая переменная с префиксом `VITE_` попадает в клиентский бандл — **никогда** не добавляйте туда секреты.

### 2. Сервер / Netlify Functions (runtime, секреты и параметры)

Задаются в **Netlify → Site configuration → Environment variables** (доступны функциям во время выполнения). Для локального адаптера — в окружении процесса или `functions/.env` (не коммитить).

| Переменная | Обязательна | Назначение |
|---|---|---|
| `FIREBASE_SERVICE_ACCOUNT_JSON` | да* | JSON сервисного аккаунта Firebase одной строкой (секрет) |
| `FIREBASE_SERVICE_ACCOUNT_BASE64` | да* | Альтернатива: тот же JSON в base64 (удобно для Netlify UI) |
| `FIREBASE_PROJECT_ID` | нет | Project ID; нужен, если его нет в JSON или для локального эмулятора (`demo-goldencraft`) |
| `RESEND_API_KEY` | да | API-ключ Resend (секрет) |
| `MAIL_FROM` | да | Подтверждённый отправитель Resend, например `Golden Craft <noreply@your-verified-domain>` |
| `MAIL_REPLY_TO` | да | Публичный email поддержки/администратора: `supp-goldencraft@outlook.com` |
| `SITE_URL` | да | Публичный URL сайта для ссылок в письмах: `https://apply.goldencraft.fun` |
| `DISCORD_INVITE_URL` | да** | Приватный инвайт Discord (только для письма accepted) |
| `TELEGRAM_INVITE_URL` | да** | Приватный инвайт Telegram (только для письма accepted) |
| `RESUBMIT_COOLDOWN_HOURS` | нет | Кулдаун повторной подачи после отказа, 1–168, по умолчанию 24 |
| `RATE_LIMIT_SALT` | да | Случайная длинная строка для хеширования IP/email в лимитах |

\* Нужен ровно один из двух вариантов сервисного аккаунта. `FIREBASE_SERVICE_ACCOUNT_JSON` имеет приоритет.  
\** Без них письмо об одобрении не отправится (это осознанно: нельзя одобрить игрока без доступа в сообщество). Ошибка будет видна в `mailLogs`.

Получить JSON сервисного аккаунта: **Firebase Console → Project settings → Service accounts → Generate new private key**. Не коммитьте скачанный файл. Для Netlify удобно преобразовать его в base64:

```powershell
# Windows PowerShell: вывод в буфер обмена, не в консоль
[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\path\to\service-account.json")) | Set-Clipboard
```

```bash
# macOS/Linux
base64 -w0 /path/to/service-account.json
```

Вставьте результат в значение `FIREBASE_SERVICE_ACCOUNT_BASE64` в Netlify UI. Не печатайте ключ в логах и не отправляйте в чаты.

### 3. Где что хранится

| Секрет/параметр | Где хранить |
|---|---|
| `RESEND_API_KEY` | Netlify Environment variables (runtime), локально при необходимости — в окружении / `functions/.env` |
| `FIREBASE_SERVICE_ACCOUNT_JSON` / `_BASE64` | Netlify Environment variables (runtime); локально для CLI — `GOOGLE_APPLICATION_CREDENTIALS` (путь к файлу) или `gcloud auth application-default login` |
| `passwordHash` администратора | Только Firestore `adminAuth/account` (создаётся CLI или формой смены пароля) |
| Приватные инвайты Discord/Telegram | Netlify Environment variables (runtime); локально — `functions/.env` (gitignored) |
| `functions/.env`, `.env.local` | Только локально, gitignored |
| Service Account JSON-файл | Только локально / в защищённом хранилище, никогда в git |

В репозитории нет реальных токенов, паролей, хеша пароля, сервисных аккаунтов и приватных инвайтов.

---

## Настройка Firebase (только Firestore)

### 1. Создать проект

1. [Firebase Console](https://console.firebase.google.com/) → **Add project** (можно остаться на тарифе **Spark**).
2. Добавьте **Web app** и скопируйте конфигурацию в `.env.local` и в Netlify env (`VITE_*`).
3. Создайте **Cloud Firestore** в **production mode**, выберите регион (например, `europe-west1`).
4. **Firebase Authentication включать не нужно** — она не используется ни клиентом, ни сервером.
5. **Cloud Functions включать/деплоить не нужно** — тариф Blaze не требуется.
6. Создайте сервисный аккаунт (см. выше) и добавьте его в Netlify env.

### 2. Подключить локальный проект

```powershell
Copy-Item .firebaserc.example .firebaserc
```

Укажите реальный project id в `.firebaserc` или выполните `firebase use --add`.

### 3. Задеплоить только Rules и индексы

```bash
npm run deploy:firebase
# эквивалентно: firebase deploy --only firestore:rules,firestore:indexes
```

Cloud Functions не деплоятся. `firebase.json` содержит только `firestore` и эмулятор `firestore`.

### 4. Инициализировать счётчики

Перед открытием формы (нужны права Firebase Admin: `gcloud auth application-default login` или `GOOGLE_APPLICATION_CREDENTIALS=path/to/service-account.json`):

```bash
npm --prefix functions run counters:init -- --project=<project-id>
```

Скрипт безопасно создаёт/исправляет `counters/applications`, `counters/season`, `publicStats/season3`.

### 5. Создать пароль администратора

```bash
npm --prefix functions run admin:set-password -- --project=<project-id>
```

Введите пароль скрыто (или передайте через stdin для автоматизации). Без документа `adminAuth/account` вход в админку невозможен. Подробнее — в разделе [Единственный администратор и смена пароля](#единственный-администратор-и-смена-пароля).

### 6. Настроить TTL (рекомендуется)

Firestore Console → **TTL** → включите политики для полей:

- `rateLimits.expiresAt` (collection group `rateLimits`);
- `adminLoginLimits.expiresAt` (collection group `adminLoginLimits`);
- `adminSessions.expiresAt` (collection group `adminSessions`).

TTL — только гигиена хранения: срок сессии и лимитов всё равно проверяется кодом.

---

## Единственный администратор и смена пароля

- Email администратора и публичная поддержка: `supp-goldencraft@outlook.com`.
- Публичной регистрации, восстановления пароля по email и добавления других администраторов нет.
- Пароль хранится только как scrypt-хеш в `adminAuth/account`. Не храните пароль в `.env`, README, исходниках, тикетах или логах.

### Смена через интерфейс

1. Войдите в `/admin`.
2. Откройте раздел **Безопасность** (`/admin/security`).
3. Введите текущий пароль, новый пароль и повтор.
4. После сохранения все сессии отзываются, текущая cookie очищается, требуется повторный вход с новым паролем.

Если текущий пароль неверный, сервер вернёт `400 INVALID_CURRENT_PASSWORD`, а сессия останется активной. Если пароль уже изменили в другой сессии, вернётся `409 CONFLICT`.

### Смена через CLI

```powershell
npm --prefix functions run admin:set-password -- --project=<project-id>
```

- Интерактивный ввод скрыт (символы не отображаются).
- Для автоматизации используйте `--password-stdin`: пароль читается из stdin одной строкой и никогда не передаётся аргументом командной строки.
- Требуются права Firebase Admin (`gcloud auth application-default login` или `GOOGLE_APPLICATION_CREDENTIALS`).
- Для эмулятора задайте `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` и `--project=demo-goldencraft`.
- Скрипт обновляет `passwordHash` и `passwordVersion`, отзывает все сессии, очищает `adminLoginLimits` и пишет аудит. Пароль и хеш не выводятся.

---

## Почта Resend

### 1. Аккаунт и домен

1. Зарегистрируйтесь на [resend.com](https://resend.com).
2. Добавьте домен `goldencraft.fun`.
3. Добавьте DNS-записи SPF/DKIM (и DMARC по желанию), дождитесь статуса **Verified**.

### 2. API-ключ

Создайте API-ключ Resend и добавьте его в **Netlify → Environment variables** как `RESEND_API_KEY`. В Google Secret Manager ключ больше не добавляется. Ключ не попадает в git и клиентский бандл.

### 3. Отправитель и параметры

В Netlify env (и при необходимости локально в `functions/.env`):

```dotenv
RESEND_API_KEY=re_...
MAIL_FROM=Golden Craft <noreply@your-verified-domain>
MAIL_REPLY_TO=supp-goldencraft@outlook.com
SITE_URL=https://apply.goldencraft.fun
```

`MAIL_FROM` должен использовать **подтверждённый** домен Resend. Если домен не подтверждён, письма будут падать, а ошибка появится в `mailLogs`.

### 4. Приватные ссылки

Только в Netlify env (runtime) или локально в `functions/.env`:

```dotenv
DISCORD_INVITE_URL=https://discord.gg/<private-invite>
TELEGRAM_INVITE_URL=https://t.me/+<private-invite>
```

Эти значения не должны попадать в `src/`, `shared/`, `public/`, `.env.local`, `VITE_*`, клиентский бандл, README, скриншоты и публичные страницы. В письме об **одобрении** ссылки выводятся; в письме об **отказе** их нет.

### 5. Поведение писем

- При смене статуса на `accepted`/`rejected` Netlify Function `api` после коммита транзакции сразу резервирует запись в `mailLogs` и отправляет письмо.
- Повторное сохранение того же статуса (например, правка комментария) письмо не дублирует.
- Ключ идемпотентности: `mailLogs/{applicationId}_{status}_{statusChangedAtMillis}`.
- При ошибке Resend/конфигурации запись получает `state: failed` и текст ошибки; админ видит это в карточке заявки и может нажать **«Отправить ещё раз»**. Решение по заявке при этом остаётся сохранённым.
- Ручная отправка создаёт отдельную запись журнала с `trigger: manual`.
- Запрос к Resend ограничен 5 секундами, чтобы уложиться в таймаут Netlify Function и успеть записать ошибку в `mailLogs`.

### 6. Проверка

1. Подайте тестовую заявку.
2. Примите её в админке.
3. Проверьте письмо и запись в `mailLogs` (после ответа review запись уже создана; журнал обновится и повторно с небольшой задержкой).
4. Проверьте, что в отказе нет Discord/Telegram.

---

## Деплой на Netlify

### 1. Подключить репозиторий / сайт

В `netlify.toml` уже задано:

- **Build command:** `npm ci --prefix functions && npm run build`
- **Publish directory:** `dist`
- **Functions directory:** `functions/dist`
- **Node version:** 22

Netlify автоматически устанавливает зависимости корня (`package.json`/`package-lock.json`), затем build command устанавливает зависимости `functions/` и собирает клиент + `functions/dist/api.js` + `dist/_redirects`. `firebase-admin` указан и в корневом `package.json` (чтобы рантайм Netlify гарантированно находил внешнюю зависимость функции), и в `functions/package.json` (для локальной сборки/тестов).

### 2. Environment variables в Netlify

Добавьте в **Site configuration → Environment variables**:

**Клиентские (доступны при сборке):**
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`;
- `VITE_SITE_URL=https://apply.goldencraft.fun`;
- `VITE_USE_FIREBASE_EMULATORS` не задавать или `false`.

**Серверные (runtime, секреты):**
- `FIREBASE_SERVICE_ACCOUNT_BASE64` (или `FIREBASE_SERVICE_ACCOUNT_JSON`);
- `FIREBASE_PROJECT_ID` (опционально, если есть в JSON);
- `RESEND_API_KEY`;
- `MAIL_FROM`, `MAIL_REPLY_TO=supp-goldencraft@outlook.com`, `SITE_URL=https://apply.goldencraft.fun`;
- `DISCORD_INVITE_URL`, `TELEGRAM_INVITE_URL`;
- `RATE_LIMIT_SALT` (случайная строка);
- `RESUBMIT_COOLDOWN_HOURS` (опционально, по умолчанию 24).

После изменения `VITE_*` нужен новый deploy (они встраиваются в бандл). Серверные переменные подхватываются функциями без пересборки, но для надёжности передеплойте сайт.

### 3. Маршрутизация `/api/*`

`netlify.toml` и сгенерированный `dist/_redirects` содержат:

```text
/api/*  /.netlify/functions/api/:splat  200
/*      /index.html                     200
```

Same-origin rewrite нужен, чтобы HttpOnly-cookie сессии `__Host-gc_admin_session` была first-party для `apply.goldencraft.fun`; CORS не требуется. Функция `api` нормализует путь и для `/api/...`, и для `/.netlify/functions/api/...`.

### 4. Домен

1. Добавьте `apply.goldencraft.fun` в Netlify → **Domain management**.
2. Пропишите DNS-запись (CNAME на Netlify) у регистратора.
3. Включите HTTPS (Let's Encrypt) и Force HTTPS. Без HTTPS cookie `Secure` не будет отправляться браузером.
4. Убедитесь, что `VITE_SITE_URL` и canonical указывают на итоговый домен.
5. Canonical, OG-URL, JSON-LD, `sitemap.xml`, `robots.txt` и ссылки в письмах уже настроены на `apply.goldencraft.fun`; основной сайт `goldencraft.fun` остаётся отдельным проектом/доменом и не затрагивается.

### 5. Порядок первого деплоя

1. Firebase: Firestore, Rules + indexes (`npm run deploy:firebase`), сервисный аккаунт.
2. `counters:init` (с реальным проектом).
3. `admin:set-password` — создать `adminAuth/account`.
4. Netlify: env vars (клиентские + серверные) → deploy.
5. Настроить домен `apply.goldencraft.fun` и HTTPS.
6. Проверить `https://apply.goldencraft.fun/api/auth/session` — должен вернуть JSON `{"authenticated":false}` и заголовок `Cache-Control: no-store...` (не HTML и не 404).
7. Проверить форму (POST `/api/applications`), письма, вход в админку, `/admin` noindex.
8. Проверить, что Discord/Telegram отсутствуют в исходниках сайта, публичных страницах и клиентском бандле.
9. Только после успешной проверки удалить старые Cloud Functions из Firebase (если они были задеплоены).

### 6. Кэш и SPA

- `/assets/*` кэшируется на год (immutable).
- `index.html` — `must-revalidate`.
- Все маршруты отдают `index.html` (React Router), кроме `/api/*`.
- `/admin` и `/admin/*` получают `X-Robots-Tag: noindex, nofollow`.

---

## API и модель данных

Все маршруты `/api/*` обслуживаются одной Netlify Function `api` (`functions/dist/api.js`). Клиент обращается к ним через same-origin `/api/*`.

### HTTP-маршруты

| Метод и путь | Доступ | Назначение |
|---|---|---|
| `POST /api/applications` | публично | отправка заявки (замена callable `submitApplication`); JSON по схеме заявки; возвращает `{ok, duplicate, applicationId, applicationNumber}` |
| `POST /api/auth/login` | публично | вход; JSON `{email,password}`; ставит cookie, возвращает `admin`, `csrfToken`, `expiresAt` |
| `GET /api/auth/session` | публично | всегда `200`: `authenticated: false` или данные сессии + `csrfToken` |
| `POST /api/auth/logout` | сессия + CSRF | удаляет сессию, очищает cookie |
| `POST /api/auth/change-password` | сессия + CSRF | смена пароля; JSON `{currentPassword,newPassword}`; отзывает все сессии |
| `GET /api/admin/applications` | сессия | список заявок (whitelist-поля) |
| `GET /api/admin/applications/:id/mail-logs` | сессия | журнал писем заявки |
| `POST /api/admin/applications/:id/review` | сессия + CSRF | статус, комментарий, capacity, аудит, публичная статистика, письмо |
| `POST /api/admin/applications/:id/resend` | сессия + CSRF | ручная отправка письма |
| `POST /api/admin/stats/refresh` | сессия + CSRF | пересчёт `publicStats/season3` |

Общие правила API:

- POST требует `Content-Type: application/json`, тело — JSON-объект не больше 32 КиБ.
- Ответы JSON с `Cache-Control: no-store, no-cache, must-revalidate, private`, `Pragma: no-cache`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`.
- Ошибки в едином формате: `{ "error": { "code": "...", "message": "...", "details"?: {...} } }`.
- Коды/статусы: `400 INVALID_ARGUMENT` / `INVALID_JSON` / `INVALID_CURRENT_PASSWORD`, `401 UNAUTHENTICATED` / `INVALID_CREDENTIALS`, `403 CSRF_INVALID`, `404 NOT_FOUND`, `405 METHOD_NOT_ALLOWED`, `409 CONFLICT`, `412 FAILED_PRECONDITION`, `413 PAYLOAD_TOO_LARGE`, `415 UNSUPPORTED_MEDIA_TYPE`, `429 TOO_MANY_ATTEMPTS`, `500 INTERNAL`.
- Ошибки публичной формы сохраняют прежние `code` (`invalid-argument`, `already-exists`, `failed-precondition`, `resource-exhausted`, `internal`) и `details` (`fieldErrors`, `reason`, `retryAfter`, `applicationNumber`, `cooldownHours`), поэтому `src/lib/errors.ts` обрабатывает их без изменений.

### Коллекции Firestore

| Путь | Назначение | Доступ клиента |
|---|---|---|
| `applications/{id}` | заявки | запрещён (только сервер) |
| `adminAuth/account` | единственный администратор: email + scrypt-хеш + версия | запрещён |
| `adminSessions/{sha256}` | серверные сессии | запрещён |
| `adminLoginLimits/{key}` | счётчики неудачных попыток входа | запрещён |
| `mailLogs/{id}` | журнал писем | запрещён |
| `auditLogs/{id}` | аудит входов, смены пароля, решений | запрещён |
| `nicknameLocks/{nick}` | блокировка дублей и кулдаун | запрещён |
| `submissionLocks/{uuid}` | идемпотентность отправки | запрещён |
| `counters/applications` | сквозная нумерация | запрещён |
| `counters/season` | занятые места | запрещён |
| `rateLimits/{hash}` | лимиты формы по IP/email | запрещён |
| `publicStats/season3` | публичные счётчики без PII | публичное чтение, запись запрещена |

### Серверные модули (бывшие Cloud Functions)

| Модуль | Тип | Кто может | Что делает |
|---|---|---|---|
| `POST /api/applications` (`applications/submit.ts`) | HTTP Netlify Function | публично | валидация, honeypot, rate limit, дубли, номер, создание заявки, обновление статистики |
| `api` (`adminApi.ts`) | HTTP Netlify Function | same-origin `/api/*` | аутентификация, сессии, CSRF и все привилегированные операции |
| `applications/review.ts` + `triggers/decisionEmail.ts` | вызов внутри `api` | после проверки сессии/CSRF | смена статуса, аудит, статистика, письмо accepted/rejected один раз на смену статуса |
| `submit.ts` / `review.ts` + `admin/stats.ts` | вызов внутри `api` | — | обновление/пересчёт `publicStats/season3` без Firestore-триггеров |

Вся прежняя бизнес-логика (`reviewApplicationCore`, `resendNotificationCore`, `refreshPublicStatsCore`) вызывается только из `api` после проверки сессии и CSRF. Отдельных callable-функций для администрирования нет.

### Статусы и места

- Новая заявка: `pending`.
- `accepted`: занимает место, отправляет письмо со ссылками.
- `rejected`: освобождает место (если было), отправляет письмо с кулдауном.
- Принять больше 30 нельзя: сервер вернёт `412 SEASON_FULL`.
- Отказ можно отменить, вернув заявку в работу или приняв её; каждое изменение статуса — новое письмо.

---

## Админ-панель

### Вход

`/admin/login` → email и пароль. Форма не раскрывает, что именно неверно: при ошибке показывается «Неверный email или пароль.». При 429 показывается время, через которое можно повторить попытку. Если сессии нет, защищённые маршруты перенаправляют на `/admin/login`; сервер при этом всё равно отвечает `401` на любой `/api/admin/*`.

### Заявки

- Поиск ищет по номеру, нику, email, Discord и ссылке на канал.
- Фильтр статуса и сортировка применяются на клиенте к загруженному списку.
- Клик по строке открывает карточку; комментарий можно сохранить отдельно или вместе со сменой статуса.
- Принятие/отклонение требует подтверждения.
- Если статус уже изменён, сохранение вернёт `409`/`412` с просьбой обновить данные.
- В журнале писем видно: авто/ручная отправка, состояние, время, ошибку. После смены статуса сервер уже отправил письмо (или записал ошибку) до ответа на review; журнал дополнительно обновляется с небольшой задержкой.

### Безопасность

- Показывает email единственной учётной записи, объяснение защиты и форму смены пароля с чек-листом требований.
- Пароль не сохраняется в браузере; CSRF-токен живёт только в памяти вкладки.
- После смены пароля все сессии отзываются.

### Аудит

`auditLogs` хранит `auth.login_succeeded`, `auth.logout`, `auth.password_changed`, `auth.password_reset_cli`, а также `status_changed` / `comment_updated`.

---

## Безопасность

- Публичный клиент **не имеет права** читать или изменять `applications`, `adminAuth`, `adminSessions`, `mailLogs`, `auditLogs` и служебные коллекции. Firestore Rules разрешают только публичное чтение `publicStats/{docId}` и запрещают всё остальное.
- Все привилегированные действия идут через Netlify Function `api`; сессия и CSRF проверяются на сервере при каждом запросе.
- Сервисный аккаунт Firebase и `RESEND_API_KEY` хранятся только в серверных переменных окружения Netlify (или локально в gitignored-файлах) и никогда не попадают в клиентский бандл.
- Пароль администратора хранится только как scrypt-хеш; пароль и хеш не попадают в исходники, git, `.env` или логи.
- Cookie: `__Host-` префикс, `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, ограниченный срок жизни.
- CSRF: случайный токен на сессию, обязательный заголовок `X-CSRF-Token` для всех POST.
- Ограничение попыток входа по хешу IP и по аккаунту; блокировка не раскрывает, какой лимит сработал.
- Приватные Discord/Telegram ссылки отсутствуют в клиентском коде и публичных страницах.
- Honeypot + rate limit по хешу IP/email + блокировки дублей + идемпотентность формы.
- В логах Netlify Functions нет паролей, токенов, cookie, email, ников и текстов заявок — только служебные ID и хешированные теги.
- CSP и security headers настроены в `netlify.toml`; админка закрыта от индексации (`robots.txt`, meta, `X-Robots-Tag`).
- Same-origin rewrite `/api/*` обязателен: он делает cookie first-party и исключает необходимость CORS.

### Что нельзя делать

- Класть `RESEND_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_*` или приватные инвайты в `.env.local`, `VITE_*` или клиентский код.
- Коммитить `functions/.env`, service account JSON, приватные инвайты, пароль или хеш пароля.
- Передавать пароль администратора аргументом командной строки или в CI-логи.
- Давать клиенту прямую запись в `applications` или чтение `adminAuth`.
- Отключать проверку `expectedStatus` в review или CSRF на POST-маршрутах.
- Публиковать Discord/Telegram на лендинге «для удобства».
- Возвращать Firebase Authentication или другого внешнего провайдера входа.
- Возвращать Cloud Functions/Blaze без необходимости: текущая архитектура рассчитана на Spark + Netlify Functions.

---

## Проверка и тесты

### Автоматические проверки

Выполнены локально на Node 24 (целевая среда функций — Node 22):

```text
npm run typecheck            ✔ без ошибок
npm test                     ✔ 18 тестов, 2 файла (shared/application.test.ts, shared/auth.test.ts)
npm run functions:typecheck  ✔ без ошибок
npm run functions:test       ✔ 37 тестов, 3 файла
                               (adminApi.test.ts — 28, firebaseCredentials.test.ts — 5, templates.test.ts — 4)
npm run functions:build      ✔ functions/dist/api.js (CJS, default export)
npm run build                ✔ production-сборка client + functions + dist/_redirects
```

Дополнительно проверено:

- собранный `functions/dist/api.js` экспортирует `default`-функцию и не содержит ссылок на `firebase-functions`;
- клиентский бандл `dist/` не содержит `cloudfunctions.net`, `firebase-functions`, `httpsCallable`, приватных инвайтов и серверных секретов;
- `functions/src/adminApi.test.ts` покрывает нормализацию путей, cookie/сессии, CSRF, ошибки и маршруты `/api/*`;
- локальный E2E-сценарий на эмуляторе Firestore + `dev-server.mjs` (см. ниже).

### Локальный E2E на эмуляторе Firestore

Проверено на Firestore Emulator (`demo-goldencraft`) и локальном адаптере `functions/scripts/dev-server.mjs` без Cloud Functions и без реального Resend:

- `GET /api/auth/session` без cookie → `200 {"authenticated":false}`;
- неверный пароль/чужой email → `401 INVALID_CREDENTIALS`, без `Set-Cookie`;
- верный вход → `200`, cookie `__Host-gc_admin_session` (`HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=43200`), `csrfToken`;
- `/api/admin/*` без сессии → `401 UNAUTHENTICATED`; POST без/с неверным `X-CSRF-Token` → `403 CSRF_INVALID`;
- `POST /api/applications` → заявка создана, `GC3-0001`, `publicStats/season3.totalApplications` увеличен;
- повтор с тем же `submissionId` → `duplicate: true`, без нового документа;
- review `accepted` → статус и `counters/season`, `publicStats/season3` (`acceptedCount: 1`), `mailLogs` создан; при отсутствии `RESEND_API_KEY` письмо помечено `failed`, решение сохранено;
- повторный review с тем же статусом письмо не дублирует;
- `POST /api/admin/stats/refresh` пересчитывает статистику;
- логаут отзывает сессию, старая cookie больше не проходит;
- Firestore Rules: публичное чтение `publicStats/season3` разрешено, чтение `applications`/`adminAuth` запрещено.

---

## Что нужно сделать вручную перед запуском

В рамках подготовки миграции **никакие реальные деплои и удаления не выполнялись**, а реальные ключи/сервисные аккаунты в репозиторий не добавлялись. Перед запуском на `apply.goldencraft.fun` нужно:

1. **Firebase-проект:** указать реальный project id в `.firebaserc` (сейчас там заготовка `goldencraft-season3`) и при необходимости создать/выбрать проект.
2. **Firestore:** создать базу в production mode; задеплоить rules/indexes (`npm run deploy:firebase`); настроить TTL (`rateLimits.expiresAt`, `adminLoginLimits.expiresAt`, `adminSessions.expiresAt`).
3. **Сервисный аккаунт:** сгенерировать ключ в Firebase Console → Service accounts; сохранить JSON локально вне репозитория; добавить в Netlify env `FIREBASE_SERVICE_ACCOUNT_BASE64` (или `FIREBASE_SERVICE_ACCOUNT_JSON`) и при необходимости `FIREBASE_PROJECT_ID`.
4. **Первичные данные:** выполнить `counters:init` и `admin:set-password` с реальными Admin credentials (через `gcloud auth application-default login` или `GOOGLE_APPLICATION_CREDENTIALS`). Задать пароль администратора вручную, не использовать тестовый.
5. **Resend:** подтвердить домен, создать API-ключ, задать в Netlify env `RESEND_API_KEY`, `MAIL_FROM` (подтверждённый домен), `MAIL_REPLY_TO=supp-goldencraft@outlook.com`, `SITE_URL=https://apply.goldencraft.fun`. Задать приватные `DISCORD_INVITE_URL` и `TELEGRAM_INVITE_URL` только в Netlify env. Задать случайный `RATE_LIMIT_SALT` (и при желании `RESUBMIT_COOLDOWN_HOURS`).
6. **Клиентские env Netlify:** добавить `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_SITE_URL=https://apply.goldencraft.fun`; `VITE_USE_FIREBASE_EMULATORS` не задавать или `false`.
7. **Netlify:** создать/подключить сайт к репозиторию (или выполнить deploy вручную), проверить настройки из `netlify.toml` (`npm ci --prefix functions && npm run build`, publish `dist`, functions `functions/dist`, Node 22) и убедиться, что в деплое присутствуют `functions/dist/api.js` и `dist/_redirects`.
8. **Домен и HTTPS:** привязать `apply.goldencraft.fun`, DNS, Let's Encrypt / Force HTTPS (без HTTPS cookie `Secure` не работает).
9. **Старые Cloud Functions (если были задеплоены ранее):** после успешной проверки нового сайта удалить `adminApi`, `submitApplication`, `onApplicationStatusChanged`, `onApplicationWritten` вручную через Firebase CLI (`firebase functions:delete adminApi submitApplication onApplicationStatusChanged onApplicationWritten --region europe-west1`) или Firebase Console. После этого тариф Blaze можно понизить до Spark (если он не нужен другим сервисам). Старый секрет `RESEND_API_KEY` в Google Secret Manager тоже можно удалить.
10. **Финальная проверка на проде:**
    - `GET https://apply.goldencraft.fun/api/auth/session` → JSON `{"authenticated":false}` с `Cache-Control: no-store...`;
    - вход в `/admin`, смена пароля/выход, создание тестовой заявки, принятие/отклонение, запись в `mailLogs`, отсутствие Discord/Telegram в публичном бандле (включая `dist/`), `X-Robots-Tag: noindex` на `/admin`.

---

## Troubleshooting

### `/api/*` возвращает HTML сайта или 404

- Проверьте, что в Netlify build log есть сборка функций и в деплое есть `functions/dist/api.js`.
- Убедитесь, что `netlify.toml` содержит `[functions] directory = "functions/dist"` и redirect `/api/* → /.netlify/functions/api/:splat 200`.
- Проверьте, что build command установил зависимости функций (`npm ci --prefix functions`).
- В Netlify → Functions проверьте, что функция `api` зарегистрирована и посмотрите её логи.
- В `dist/_redirects` должны быть строки `/api/*  /.netlify/functions/api/:splat  200` и `/*  /index.html  200`.

### 500 INTERNAL на всех `/api/*` (кроме `/api/auth/session` без cookie)

- Скорее всего, не заданы/некорректны `FIREBASE_SERVICE_ACCOUNT_JSON` или `FIREBASE_SERVICE_ACCOUNT_BASE64`.
- Для base64 убедитесь, что строка — это именно JSON сервисного аккаунта без переводов строк/мусора; для JSON — что это одна строка и `private_key` содержит корректные `\n`.
- Проверьте, что сервисный аккаунт принадлежит тому же проекту (`project_id`) и имеет права Firestore (роль Firebase Admin SDK / Service Agent / Cloud Datastore User).
- Не печатайте содержимое ключа в логи; текст ошибки в логах функции не содержит ключ.

### Вход возвращает `401 INVALID_CREDENTIALS` с верным паролем

- Проверьте, что документ `adminAuth/account` создан CLI-скриптом для того же проекта и email `supp-goldencraft@outlook.com`.
- Убедитесь, что сервисный аккаунт в Netlify указывает на тот же Firebase-проект, что и CLI.
- Для эмулятора: `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`, `--project=demo-goldencraft`, после перезапуска эмулятора пароль нужно создать заново.

### `429 TOO_MANY_ATTEMPTS` при входе

- Сработал лимит: 5 неудачных попыток за 15 минут по IP или аккаунту. Подождите окончания окна (в ответе есть `Retry-After` и `details.retryAfter`).
- Для сброса в экстренном случае используйте `admin:set-password` (он очищает `adminLoginLimits` и отзывает сессии).

### Cookie не сохраняется / сессия не находится

- Cookie `__Host-` требует HTTPS и `Path=/`; на локальном HTTP (`localhost`) браузер может не отправить `Secure`-cookie в некоторых режимах, а на продакшене без HTTPS вход работать не будет. Используйте HTTPS-домен Netlify.
- Убедитесь, что запросы идут на тот же origin `/api/*`, а не напрямую на `*.netlify.app`/другой домен.
- Не открывайте сайт одновременно с `http://` и `https://`.

### Письма не отправляются

- Откройте карточку заявки → журнал писем: там будет `state: failed` и текст ошибки.
- Проверьте `RESEND_API_KEY`, подтверждение домена `MAIL_FROM` в Resend, правильность `DISCORD_INVITE_URL`/`TELEGRAM_INVITE_URL` (только для accepted).
- Для повторной отправки нажмите «Отправить ещё раз» или вызовите `POST /api/admin/applications/:id/resend` с сессией и CSRF.
- Если письмо не появилось в журнале вовсе, проверьте логи функции `api` (таймаут/ошибка Firestore).

### Эмулятор Firestore не стартует

- Нужна Java 21+; проверьте `java -version` и задайте `JAVA_HOME`/`PATH` на JDK 21+.
- Убедитесь, что порты `8080` и `4000` свободны, а `firebase.json` содержит только эмулятор `firestore` (без `functions`).
- `firebase emulators:start --only firestore --project demo-goldencraft`.

### Локальный `dev-server.mjs` не стартует

- Должен существовать `functions/dist/api.js`: выполните `npm run functions:build`.
- Порт `8888` занят — задайте другой `PORT` и соответствующий `VITE_DEV_API_PROXY_TARGET` для Vite.
- `FIRESTORE_EMULATOR_HOST` должен быть задан в окружении терминала C до запуска сервера; иначе Admin SDK попытается использовать application default credentials и не найдёт эмулятор.
