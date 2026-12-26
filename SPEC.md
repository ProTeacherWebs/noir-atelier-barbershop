# SPEC — NOIR ATELIER (Техническая спецификация)

> **Папка проекта:** `d:\Миша\19-30\salary\barbershop`  
> **Окружение Windows:** `npm.ps1` заблокирован политикой ExecutionPolicy → во всех командах использовать `npm.cmd` и `npx.cmd`.  
> **Доступные CLI:** `node v26.15.1`, `npm.cmd 11.21.3`, `git 2.56.1`, `gh 2.102.0` (авторизован как `ProTeacherWebs`).  
> **Целевая таймзона:** `Asia/Tashkent` (UTC+5).  
> **Валюта:** `UZS` (для Telegram Payments / Paycom — тийины: `amountUzs * 100`).

---

## 1. Технологический стек

| Слой | Технологии |
| --- | --- |
| Фронтенд и API | Next.js (App Router), React 19, TypeScript (`strict: true`), Tailwind CSS v4 |
| UI и иконки | `lucide-react`, кастомная тёмная editorial design system |
| Анимации (сайт) | `lenis` (smooth scroll), `gsap` + ScrollTrigger, `motion` |
| Валидация | `zod` |
| База данных | Neon PostgreSQL + Prisma ORM (`@prisma/client`, `prisma`), расширение `btree_gist` |
| Авторизация (админ/барбер) | `bcryptjs`, `jose` (JWT HS256 в `httpOnly` cookie) |
| Telegram | `grammy` (webhook `/api/telegram/webhook`), HMAC-SHA256 валидация `initData` |
| ИИ-агент в боте | OpenAI-совместимый SDK/fetch с tool calling (настраивается через `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` — поддерживает OpenAI и Gemini OpenAI-compat) |
| Оплата в Telegram | Telegram Bot Payments + **Paycom.Uz (Payme)** (`sendInvoice`, `pre_checkout_query`, `successful_payment`) |
| Хранилище медиа | Адаптер `src/lib/storage.ts`: `@vercel/blob` (если задан `BLOB_READ_WRITE_TOKEN`) или локально `public/uploads/` с проверкой MIME и размера |
| Графики аналитики | `recharts` + кастомная SVG/CSS тепловая карта (heatmap) |
| Тестирование | `vitest` (юнит + concurrency-тесты БД), `playwright` (E2E на финальном этапе) |
| Деплой и Cron | Vercel + Neon + Upstash QStash или cron-job.org (`/api/cron/notifications`) |

---

## 2. Структура каталогов

```text
barbershop/
├── prisma/
│   ├── schema.prisma
│   ├── seed.ts
│   └── migrations/
│       └── <timestamp>_init_with_gist/migration.sql   # CREATE EXTENSION btree_gist + EXCLUDE constraint
├── public/
│   ├── images/                                       # Демо-фото салона и мастеров
│   └── uploads/                                      # Локальные загрузки портфолио (dev)
├── src/
│   ├── middleware.ts                                 # Защита /admin и /barber
│   ├── app/
│   │   ├── globals.css                               # Дизайн-токены, шрифты, film-grain
│   │   ├── layout.tsx
│   │   ├── (public)/                                 # Маркетинговый сайт
│   │   │   ├── layout.tsx                            # Lenis, Header, Footer
│   │   │   ├── page.tsx                              # / — Awwwards-лендинг
│   │   │   ├── services/page.tsx                     # /services
│   │   │   ├── barbers/page.tsx                      # /barbers
│   │   │   ├── barbers/[slug]/page.tsx               # /barbers/[slug]
│   │   │   ├── booking/page.tsx                      # /booking
│   │   │   ├── about/page.tsx                        # /about
│   │   │   └── contacts/page.tsx                     # /contacts
│   │   ├── login/page.tsx                            # Вход для ADMIN и BARBER
│   │   ├── admin/                                    # Админ-панель (RBAC: ADMIN)
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx                              # Обзор + аналитика
│   │   │   ├── barbers/page.tsx
│   │   │   ├── services/page.tsx
│   │   │   ├── schedule/page.tsx
│   │   │   ├── bookings/page.tsx
│   │   │   ├── reviews/page.tsx
│   │   │   └── analytics/page.tsx
│   │   ├── barber/                                   # ЛК мастера (RBAC: BARBER)
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx                              # Расписание и записи
│   │   │   ├── clients/[id]/page.tsx                 # Карточка клиента и заметки
│   │   │   ├── schedule/page.tsx                     # График и исключения
│   │   │   ├── portfolio/page.tsx                    # Био и галерея работ
│   │   │   └── stats/page.tsx                        # Личная статистика и отзывы
│   │   ├── tg/                                       # Telegram Mini App
│   │   │   ├── layout.tsx                            #Подключение Telegram WebApp SDK + themeParams
│   │   │   └── page.tsx
│   │   └── api/
│   │       ├── auth/{login,logout,me}/route.ts
│   │       ├── services/route.ts
│   │       ├── barbers/{route.ts,[slug]/route.ts}
│   │       ├── slots/{route.ts,next-available/route.ts}
│   │       ├── bookings/
│   │       │   ├── route.ts                          # POST create (единый метод)
│   │       │   └── [id]/{reschedule,cancel}/route.ts
│   │       ├── admin/
│   │       │   ├── barbers/{route.ts,[id]/route.ts,[id]/portfolio/route.ts}
│   │       │   ├── services/{route.ts,[id]/route.ts}
│   │       │   ├── categories/{route.ts,[id]/route.ts}
│   │       │   ├── schedule/{route.ts,exceptions/route.ts,exceptions/[id]/route.ts}
│   │       │   ├── bookings/{route.ts,[id]/route.ts}
│   │       │   ├── reviews/{route.ts,[id]/route.ts}
│   │       │   └── analytics/route.ts
│   │       ├── barber/
│   │       │   ├── me/route.ts
│   │       │   ├── bookings/{route.ts,[id]/status/route.ts}
│   │       │   ├── clients/[id]/route.ts
│   │       │   ├── schedule/{route.ts,exceptions/route.ts,exceptions/[id]/route.ts}
│   │       │   ├── portfolio/{route.ts,reorder/route.ts,[id]/route.ts}
│   │       │   └── stats/route.ts
│   │       ├── tg/
│   │       │   ├── auth/route.ts
│   │       │   └── bookings/route.ts
│   │       ├── telegram/webhook/route.ts
│   │       ├── uploads/route.ts
│   │       └── cron/notifications/route.ts
│   ├── components/
│   │   ├── landing/                                  # Секции Awwwards-лендинга
│   │   ├── site/                                     # Header, Footer, Lightbox, SlotPicker, BookingWizard
│   │   ├── admin/
│   │   ├── barber/
│   │   ├── tg/
│   │   └── ui/
│   └── lib/
│       ├── db.ts                                     # Singleton PrismaClient
│       ├── env.ts                                    # Zod-валидация переменных окружения
│       ├── time.ts                                   # Работа с Asia/Tashkent <-> UTC
│       ├── format.ts                                 # Форматирование UZS, дат, телефонов
│       ├── storage.ts                                # Vercel Blob / local upload
│       ├── auth/{jwt.ts,password.ts,session.ts,guards.ts}
│       ├── booking/{schedule.ts,slots.ts,alternatives.ts,service.ts,errors.ts}
│       ├── analytics/{admin.ts,barber.ts}
│       ├── telegram/{bot.ts,init-data.ts,commands.ts,callbacks.ts,notifications.ts,payments.ts,reviews.ts,keyboards.ts}
│       └── ai/{client.ts,tools.ts,barber-agent.ts}
├── tests/
│   ├── unit/slots.test.ts
│   ├── integration/booking-concurrency.test.ts
│   └── e2e/app.spec.ts
├── PRD.md
├── SPEC.md
├── TASKS.md
└── DEPLOYMENT.md                                     # Создаётся на Этапе 8
```

---

## 3. Схема базы данных (Prisma + Raw SQL)

### Enums
```prisma
enum Role {
  ADMIN
  BARBER
}

enum BookingStatus {
  PENDING
  CONFIRMED
  COMPLETED
  CANCELLED
  NO_SHOW
}

enum BookingSource {
  WEB
  TELEGRAM_MINI_APP
  TELEGRAM_AI_BOT
  ADMIN
}

enum ExceptionType {
  DAY_OFF
  VACATION
  SICK_LEAVE
  CUSTOM_HOURS
  EXTRA_BREAK
}

enum PaymentStatus {
  PENDING
  PAID
  FAILED
  EXPIRED
  REFUNDED
}

enum NotificationType {
  BOOKING_CREATED
  BOOKING_RESCHEDULED
  BOOKING_CANCELLED
  BARBER_NEW_BOOKING
  BARBER_BOOKING_RESCHEDULED
  BARBER_BOOKING_CANCELLED
  REMINDER_24H
  REMINDER_1H
  REVIEW_REQUEST
}

enum NotificationStatus {
  SENT
  FAILED
}
```

### Модели
- **`User`**: `id (cuid PK)`, `email (unique)`, `passwordHash`, `role (Role)`, `name`, `isActive (default true)`, `createdAt`, `updatedAt`. Связь `1:1?` с `Barber`.
- **`Barber`**: `id (cuid PK)`, `userId (unique nullable FK -> User)`, `slug (unique)`, `name`, `grade`, `experienceYears (Int)`, `bio (Text)`, `approach (Text)`, `specialties (String[])`, `avatarUrl`, `telegramChatId (String? indexed)`, `sortOrder (Int default 0)`, `isActive (default true)`, `createdAt`, `updatedAt`.
- **`BarberPortfolioImage`**: `id (cuid PK)`, `barberId (FK -> Barber onDelete Cascade)`, `imageUrl`, `caption?`, `sortOrder (Int default 0)`, `createdAt`.
- **`ServiceCategory`**: `id (cuid PK)`, `name`, `slug (unique)`, `sortOrder (Int default 0)`.
- **`Service`**: `id (cuid PK)`, `categoryId (FK -> ServiceCategory)`, `name`, `slug (unique)`, `description (Text)`, `durationMin (Int)`, `priceUzs (Int)`, `isPopular (default false)`, `isActive (default true)`, `sortOrder (Int default 0)`.
- **`BarberService`**: `barberId`, `serviceId`, `customPriceUzs (Int?)`, `customDurationMin (Int?)`, `@@id([barberId, serviceId])`.
- **`WorkingHours`**: `id (cuid PK)`, `barberId`, `dayOfWeek (Int 0=Вс..6=Сб)`, `isWorking (Boolean)`, `startTime (String "HH:mm")`, `endTime (String "HH:mm")`, `breakStart (String?)`, `breakEnd (String?)`, `@@unique([barberId, dayOfWeek])`.
- **`ScheduleException`**: `id (cuid PK)`, `barberId`, `dateFrom (Date @db.Date)`, `dateTo (Date @db.Date)`, `type (ExceptionType)`, `startTime (String?)`, `endTime (String?)`, `reason (String?)`, `createdByRole (Role)`, `createdAt`. Индекс `[barberId, dateFrom, dateTo]`.
- **`Client`**: `id (cuid PK)`, `name`, `phone (String? unique)`, `telegramId (String? unique)`, `telegramChatId (String? unique)`, `telegramUsername (String?)`, `createdAt`, `updatedAt`.
- **`ClientBarberNote`**: `id (cuid PK)`, `clientId`, `barberId`, `note (Text)`, `updatedAt`, `@@unique([clientId, barberId])`.
- **`Booking`**: `id (cuid PK)`, `publicToken (String unique)`, `barberId`, `serviceId`, `clientId`, `startsAt (DateTime @db.Timestamptz(3))`, `endsAt (DateTime @db.Timestamptz(3))`, `status (BookingStatus)`, `source (BookingSource)`, `priceUzs (Int)`, `durationMin (Int)`, `clientComment (Text?)`, `paymentRequired (Boolean default false)`, `paymentExpiresAt (DateTime? @db.Timestamptz(3))`, `confirmedByClientAt (DateTime? @db.Timestamptz(3))`, `cancelledAt (DateTime? @db.Timestamptz(3))`, `cancelReason (String?)`, `completedAt (DateTime? @db.Timestamptz(3))`, `createdAt`, `updatedAt`. Индексы: `[barberId, startsAt]`, `[clientId, startsAt]`, `[status, startsAt]`, `[status, paymentExpiresAt]`.
- **`Payment`**: `id (cuid PK)`, `bookingId (FK -> Booking)`, `provider (String default "PAYCOM")`, `status (PaymentStatus)`, `amountUzs (Int)`, `amountTiyin (Int)`, `invoicePayload (String unique)`, `telegramPaymentChargeId (String?)`, `providerPaymentChargeId (String?)`, `paidAt (DateTime? @db.Timestamptz(3))`, `createdAt`, `updatedAt`.
- **`Review`**: `id (cuid PK)`, `bookingId (String? unique FK -> Booking)`, `barberId`, `clientId`, `rating (Int 1..5)`, `comment (Text?)`, `adminReply (Text?)`, `isPublished (Boolean default true)`, `source (String)`, `createdAt`, `updatedAt`.
- **`NotificationLog`**: `id (cuid PK)`, `bookingId (FK -> Booking onDelete Cascade)`, `type (NotificationType)`, `recipientChatId (String)`, `status (NotificationStatus)`, `errorMessage (Text?)`, `sentAt (DateTime @db.Timestamptz(3) default now())`, **`@@unique([bookingId, type])`**.
  - **Поведение при переносе (`rescheduleBooking`):** внутри транзакции удаляются старые записи `REMINDER_24H` и `REMINDER_1H` для этого `bookingId`, чтобы напоминания корректно пришли для новой даты/времени. Для `BOOKING_RESCHEDULED` / `BARBER_BOOKING_RESCHEDULED` выполняется `upsert` по `bookingId_type` с обновлением `sentAt`.
- **`BotSession`**: `id (cuid PK)`, `telegramChatId (String unique)`, `state (String default "IDLE")` (`IDLE` | `AI_CHAT` | `AWAITING_REVIEW_TEXT`), `pendingReviewBookingId (String?)`, `messagesJson (Json default "[]")`, `draftBookingJson (Json?)`, `updatedAt`.

### Обязательный Raw SQL в миграции (защита от овербукинга)
```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Booking"
  ADD CONSTRAINT "booking_no_overlap"
  EXCLUDE USING gist (
    "barberId" WITH =,
    tstzrange("startsAt", "endsAt", '[)') WITH &&
  )
  WHERE ("status" IN ('PENDING', 'CONFIRMED'));
```
> Поля `startsAt` и `endsAt` обязаны иметь тип `TIMESTAMPTZ` (`@db.Timestamptz(3)`), чтобы `tstzrange` работал без ошибок immutability в PostgreSQL.

---

## 4. Движок расчёта слотов и единый Booking Service

### Шаг сетки и буфер
- `SLOT_STEP_MIN = 30` (конфигурируется в `src/lib/booking/slots.ts`).
- `MIN_BOOKING_LEAD_MIN = 30` (нельзя записаться в прошлое и ближе чем за 30 минут от `now()`).
- `PAYMENT_TTL_MIN = 15` (сколько минут удерживается `PENDING`-слот для оплаты Paycom).

### Приоритет расчёта рабочего окна на дату `date` (в `Asia/Tashkent`)
1. Проверяем исключения `ScheduleException` где `dateFrom <= date <= dateTo`:
   - Если найдено `DAY_OFF`, `VACATION` или `SICK_LEAVE` → возвращаем `{ available: false, reason, slots: [] }`.
   - Если найдено `CUSTOM_HOURS` → берём `startTime..endTime` из него (позволяет менять часы или открывать доп. смену в обычный выходной).
2. Если `CUSTOM_HOURS` не задано — берём регулярный `WorkingHours` по `dayOfWeek`. Если `!isWorking` → `{ available: false, reason: 'WEEKLY_DAY_OFF', slots: [] }`.
3. Из базового интервала вычитаем интервалы недоступности:
   - регулярный обед (`breakStart..breakEnd`), если день идёт по регулярному графику (или обед явно попадает внутрь);
   - все `EXTRA_BREAK` на дату;
   - все `Booking` со статусом `CONFIRMED`, а также `PENDING`, у которых `paymentExpiresAt IS NULL OR paymentExpiresAt > now()`.
4. В каждом оставшемся свободном непрерывном окне генерируем старты с шагом `SLOT_STEP_MIN`, для которых `slotStart + durationMin <= windowEnd` и `slotStart >= now() + MIN_BOOKING_LEAD_MIN`.

### Единый метод `createBooking(input)`
Используется сайтом, Mini App, ИИ-агентом и админкой.
1. В транзакции:
   - (опционально) очищает просроченные `PENDING` (`paymentExpiresAt <= now()`) именно для данного `barberId`, чтобы не блокировать освобождающийся слот.
   - Определяет эффективную `durationMin` и `priceUzs` (из `BarberService` или `Service`).
   - Проверяет, что запрошенное окно `[startsAt, endsAt)` полностью укладывается в допустимое рабочее окно барбера без пересечения обеда/исключений (`ScheduleUnavailableError`, HTTP `409` с причиной и альтернативами).
   - Находит или создаёт `Client`.
   - Вставляет `Booking` (и `Payment` при `paymentRequired: true`).
2. Перехват PostgreSQL error `23P01` (`exclusion_violation`) → бросает `BookingConflictError`.
3. API возвращает `409 Conflict` с JSON:
   ```json
   {
     "error": "Выбранное время уже занято. Пожалуйста, выберите другой слот.",
     "code": "SLOT_CONFLICT",
     "availableSlots": ["14:30", "15:30", "17:00"]
   }
   ```

### Поиск альтернатив `findBookingAlternatives(barberId, serviceId, date, preferredTime?)`
Используется ИИ-агентом и ботом для формирования inline-кнопок:
1. `otherTimesSameDay` — до 6 ближайших свободных слотов у этого же барбера на ту же дату.
2. `otherDaysSameBarber` — до 4 ближайших дат в горизонте 14 дней, где у этого барбера есть свободные слоты (с указанием первого/ближайшего времени).
3. `otherBarbersSameTime` — другие активные мастера, оказывающие эту услугу, у которых свободно желаемое время (или ближайшее в окне `±60 мин`).

---

## 5. Контракты API

### Публичные
| Метод | Путь | Назначение |
| --- | --- | --- |
| `GET` | `/api/services` | Категории и активные услуги (опционально `?barberId=`) |
| `GET` | `/api/barbers` | Активные барберы с рейтингом и ближайшим свободным слотом |
| `GET` | `/api/barbers/[slug]` | Детали мастера, портфолио, услуги с ценами, отзывы, ближайшие слоты |
| `GET` | `/api/slots?barberId=&serviceId=&date=YYYY-MM-DD` | Доступность, причина закрытия и список свободных слотов |
| `GET` | `/api/slots/next-available?barberId=&serviceId=` | Ближайшие доступные слоты (на 14 дней) |
| `POST` | `/api/bookings` | Единое создание брони (`201` или `409` с `availableSlots`) |
| `POST` | `/api/bookings/[id]/reschedule` | Перенос (проверка владельца: `publicToken`, `initData`, или `ADMIN`) |
| `POST` | `/api/bookings/[id]/cancel` | Отмена (проверка владельца: `publicToken`, `initData`, или `ADMIN`) |

### Авторизация
| Метод | Путь | Назначение |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Логин (`email`, `password`) → ставит `httpOnly` cookie `noir_session` |
| `POST` | `/api/auth/logout` | Очистка cookie |
| `GET` | `/api/auth/me` | Текущая сессия (`role`, `name`, `barberId?`) |

### Админ-панель (`ADMIN`)
- `/api/admin/barbers`, `/api/admin/barbers/[id]`, `/api/admin/barbers/[id]/portfolio`
- `/api/admin/categories`, `/api/admin/categories/[id]`
- `/api/admin/services`, `/api/admin/services/[id]`
- `/api/admin/schedule` (регулярные часы), `/api/admin/schedule/exceptions`, `/api/admin/schedule/exceptions/[id]`
- `/api/admin/bookings`, `/api/admin/bookings/[id]` (перенос, отмена, статус `COMPLETED` / `NO_SHOW`)
- `/api/admin/reviews`, `/api/admin/reviews/[id]` (публикация/скрытие, `adminReply`)
- `/api/admin/analytics?from=&to=&barberId=` (все 8 метрик + heatmap)

### Личный кабинет мастера (`BARBER`, только свой `barberId`)
- `/api/barber/me` (GET/PATCH био, подход, специализации)
- `/api/barber/bookings` (`?range=today|week|month&from=&to=`), `/api/barber/bookings/[id]/status`
- `/api/barber/clients/[id]` (GET история визитов к этому мастеру + заметка; PUT сохранение приватной заметки)
- `/api/barber/schedule`, `/api/barber/schedule/exceptions`, `/api/barber/schedule/exceptions/[id]`
- `/api/barber/portfolio` (GET/POST), `/api/barber/portfolio/reorder` (PATCH), `/api/barber/portfolio/[id]` (DELETE/PATCH)
- `/api/barber/stats?from=&to=`

### Telegram и Cron
- `POST /api/tg/auth` — валидация `initData` (HMAC-SHA256).
- `GET /api/tg/bookings` — список записей пользователя по валидному `initData`.
- `POST /api/telegram/webhook` — единый grammY webhook (проверка `X-Telegram-Bot-Api-Secret-Token`).
- `GET|POST /api/cron/notifications` — запуск уведомлений (проверка `Authorization: Bearer <CRON_SECRET>`).
- `POST /api/uploads` — загрузка фото (`ADMIN` или `BARBER`), валидация MIME (`jpeg/png/webp`) и размера (≤ 5 МБ).

---

## 6. Безопасность

1. **Пароли:** `bcryptjs` с `cost = 10`.
2. **Сессии `/admin` и `/barber`:** JWT `HS256` (`jose`) со сроком 7 дней в cookie `noir_session` (`httpOnly: true`, `sameSite: 'lax'`, `secure: process.env.NODE_ENV === 'production'`).
3. **Middleware + API Guards:** `src/middleware.ts` делает редирект неавторизованных с `/admin/*` и `/barber/*` на `/login`, а каждый API route повторно проверяет сессию и роль через `requireAdmin()` / `requireBarber()`.
4. **Telegram Mini App `initData`:**
   - Парсится query string, изымается `hash`.
   - Остальные пары сортируются по ключу и соединяются через `\n`.
   - `secretKey = HMAC_SHA256("WebAppData", BOT_TOKEN)`.
   - `calculatedHash = HMAC_SHA256(secretKey, dataCheckString)` (hex).
   - Сравнение с `hash` через `crypto.timingSafeEqual`.
   - Проверка `now - auth_date <= 86400`.
5. **Webhook и Cron:** строгая проверка `TELEGRAM_WEBHOOK_SECRET` и `CRON_SECRET` через `timingSafeEqual`.

---

## 7. Архитектура Telegram-бота, ИИ-агента и Paycom

### Команды и callback-префиксы
- `/start` — приветствие + обработка deep link `booking_<publicToken>` (привязывает `Client.telegramChatId` / `telegramId` к записи и присылает сводку).
- Кнопки меню:
  - «Записаться» → `web_app: { url: "<APP_URL>/tg" }`
  - «Записаться с ИИ» → переводит `BotSession.state = "AI_CHAT"` и предлагает написать желаемую услугу/мастера/дату
  - «Мои записи» → список активных записей с inline-кнопками «Перенести» / «Отменить»
  - «Контакты» → адрес, режим работы, телефон, ссылка на сайт и геопозиция
- Напоминание за 24ч: inline-кнопки `bk_confirm:<id>`, `bk_resched:<id>`, `bk_cancel:<id>`.
- Запрос отзыва: inline-кнопки `rev_rate:<bookingId>:<1..5>` → сохраняет промежуточный выбор, переводит `BotSession.state = "AWAITING_REVIEW_TEXT"`, принимает текстовый комментарий (или кнопку `rev_skip:<bookingId>`), сохраняет в `Review`.

### ИИ-агент (`src/lib/ai/barber-agent.ts`)
- Вызывается, когда пользователь пишет свободный текст (в режиме `AI_CHAT` или напрямую отправляет запрос о записи).
- В контексте передаётся текущая дата/время в `Asia/Tashkent` и краткая история сообщений из `BotSession.messagesJson` (последние 10 реплик).
- **Tools (function calling):**
  - `get_services()` — активные услуги с ценами и длительностью.
  - `get_barbers(serviceId?)` — активные мастера.
  - `check_availability({ barberId, serviceId, date, time? })` — проверка конкретного слота; если недоступен, сразу возвращает причину (`DAY_OFF`, `VACATION`, `SICK_LEAVE`, `WEEKLY_DAY_OFF`, `SLOT_OCCUPIED`) и структуру `alternatives`.
  - `find_alternatives({ barberId, serviceId, date, time? })` — возвращает `otherTimesSameDay`, `otherDaysSameBarber`, `otherBarbersSameTime`.
  - `create_pending_booking_for_payment({ barberId, serviceId, date, time, clientName? })` — создаёт `PENDING` бронь (`paymentRequired: true`, `paymentExpiresAt = now + 15m`, `source: TELEGRAM_AI_BOT`) и инициирует отправку Paycom-счёта.
- **Inline-кнопки при занятости/выходном:**
  - `ai_slot:<barberId>:<serviceId>:<YYYY-MM-DD>:<HH:mm>` — другое время в этот день.
  - `ai_day:<barberId>:<serviceId>:<YYYY-MM-DD>` — показать все свободные слоты выбранного другого дня.
  - `ai_barber:<altBarberId>:<serviceId>:<YYYY-MM-DD>:<HH:mm>` — другой свободный мастер на желаемое время.
  - `ai_pay:<bookingId>` — подтвердить и оплатить через Paycom.
  - `ai_cancel_draft` — сбросить черновик.

### Оплата Paycom.Uz (`src/lib/telegram/payments.ts`)
- **Отправка счёта (`sendInvoice`):**
  - `currency`: `"UZS"`
  - `provider_token`: `process.env.PAYCOM_PROVIDER_TOKEN`
  - `payload`: `booking:${booking.id}`
  - `prices`: `[{ label: service.name, amount: booking.priceUzs * 100 }]` (тийины!)
  - `title` (до 32 симв.): услуга; `description`: мастер, дата, время в `Asia/Tashkent`, адрес.
- **`pre_checkout_query` (ответ < 10 сек):**
  - Проверяет, что `booking` существует, `status === 'PENDING'`, `paymentExpiresAt > now()`, и `total_amount === booking.priceUzs * 100`.
  - Если всё ок → `answerPreCheckoutQuery(true)`.
  - Иначе → `answerPreCheckoutQuery(false, "Бронь устарела или сумма изменилась. Пожалуйста, выберите слот заново.")`.
- **`successful_payment`:**
  - В транзакции: `Payment.status = 'PAID'`, запись `telegramPaymentChargeId`, `providerPaymentChargeId`, `paidAt`; `Booking.status = 'CONFIRMED'`, `paymentExpiresAt = null`.
  - Отправляет клиенту сообщение об успешной записи и оплате (дата, время, мастер, услуга, сумма, адрес).
  - Отправляет уведомление мастеру о новой оплаченной записи.
- **Если `PAYCOM_PROVIDER_TOKEN` не задан (dev):** бот честно предупреждает, что платёжный провайдер Paycom ещё не подключён в `.env`, и не имитирует скрытую успешную оплату. Для проверки используется **Test Token Paycom.Uz** из `@BotFather`.

---

## 8. Формулы аналитики (`/api/admin/analytics` и `/api/barber/stats`)

Фильтры: `from`, `to` (границы дней в `Asia/Tashkent`), `barberId?`.

1. **Количество записей:** всего записей в периоде (с разбивкой по статусам).
2. **Выручка:**
   - Фактическая: `SUM(priceUzs)` where `status = 'COMPLETED'`.
   - Прогнозируемая: `SUM(priceUzs)` where `status = 'CONFIRMED'`.
3. **Популярные услуги:** группировка по `serviceId` (`COMPLETED` + `CONFIRMED`), сортировка по `count` и по `revenue`.
4. **Загрузка барберов (%):**
   `bookedMinutes / availableWorkingMinutes * 100`,
   где `bookedMinutes` = сумма `durationMin` по `COMPLETED` + `CONFIRMED`, а `availableWorkingMinutes` вычисляется тем же движком расписания (учитывая регулярный график, обед и все исключения на каждый день периода).
5. **Отмены:** `cancelledCount` и `cancelledCount / totalBookings * 100`.
6. **Неявки (`no_show`):** `noShowCount` и `noShowCount / totalBookings * 100`.
7. **Возвращаемость клиентов:** доля уникальных клиентов с записями в периоде, у которых за всю историю `>= 2` визитов со статусом `COMPLETED` или `CONFIRMED`.
8. **Тепловая карта (heatmap):** матрица `7 дней недели (Пн..Вс) × часы (09:00..22:00)`, ячейка содержит число активных/завершённых записей (`COMPLETED`, `CONFIRMED`).

---

## 9. Переменные окружения (`.env.example`)

```env
# Database (Neon PostgreSQL)
DATABASE_URL="postgresql://user:pass@ep-xxx-pooler.region.aws.neon.tech/neondb?sslmode=require"
DIRECT_URL="postgresql://user:pass@ep-xxx.region.aws.neon.tech/neondb?sslmode=require"

# App
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NEXT_PUBLIC_TELEGRAM_BOT_USERNAME="your_barbershop_bot"
NEXT_PUBLIC_TIMEZONE="Asia/Tashkent"

# Auth (Admin & Barber JWT)
JWT_SECRET="replace-with-32-plus-random-chars"

# Telegram Bot (grammY)
TELEGRAM_BOT_TOKEN="123456:ABC-DEF..."
TELEGRAM_WEBHOOK_SECRET="replace-with-random-secret"

# Telegram Payments — Paycom.Uz (Payme) from @BotFather
PAYCOM_PROVIDER_TOKEN="123456:TEST:xxxx"

# AI Agent (OpenAI-compatible endpoint: OpenAI or Gemini OpenAI-compat)
AI_BASE_URL="https://api.openai.com/v1"
AI_API_KEY="sk-..."
AI_MODEL="gpt-4o-mini"

# Cron protection
CRON_SECRET="replace-with-random-cron-secret"

# Media uploads (optional; falls back to local public/uploads in dev)
BLOB_READ_WRITE_TOKEN=""
```
