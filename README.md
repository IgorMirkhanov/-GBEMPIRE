# GBC Analytics Dashboard

[![CI](https://github.com/igormirkhanov/-gbempire/actions/workflows/ci.yml/badge.svg)](https://github.com/igormirkhanov/-gbempire/actions/workflows/ci.yml)

## Стек
- Next.js 15 (App Router) + TypeScript + Tailwind CSS
- Recharts — графики
- Supabase (PostgreSQL) — база данных
- Telegraf.js — Telegram-бот
- Vercel — деплой

## Быстрый старт

```bash
# Клонируй и установи
git clone https://github.com/IgorMirkhanov/-GBEMPIRE.git
cd gbc-analytics-dashboard
npm install

# Настрой переменные окружения
cp .env.example .env.local
# Заполни все значения в .env.local

# Создай таблицу в Supabase
# Открой Supabase -> SQL Editor -> выполни содержимое supabase/schema.sql

# Загрузи тестовые заказы в RetailCRM
npm run upload

# Синхронизируй заказы в Supabase
npm run sync

# Запусти дашборд
npm run dev

# Запусти Telegram-бот (в отдельном терминале)
npm run bot
```

## Деплой на Vercel

```bash
npx vercel --prod
```

После деплоя добавьте все переменные окружения в `Project Settings -> Environment Variables` и выполните redeploy.

## Переменные окружения

| Переменная | Описание |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL проекта Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Публичный publishable-ключ Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Сервисный ключ для серверных задач |
| `RETAILCRM_API_URL` | Базовый URL вашего RetailCRM |
| `RETAILCRM_API_KEY` | API-ключ RetailCRM |
| `TELEGRAM_BOT_TOKEN` | Токен Telegram-бота |
| `TELEGRAM_CHAT_ID` | ID чата для уведомлений |
| `ORDER_AMOUNT_THRESHOLD` | Порог суммы заказа для алерта |

## Architecture decisions

- **Upsert by `crm_id` instead of insert.** `scripts/sync-orders.ts` upserts every order with `onConflict: "crm_id"` (`crm_id integer unique` in `supabase/schema.sql`) rather than inserting. RetailCRM can redeliver the same order more than once (pagination re-fetches, retried syncs, duplicate webhook deliveries), so upserting on the RetailCRM order id makes re-syncing idempotent — re-processing an order updates the existing row instead of creating a duplicate.
- **`application/x-www-form-urlencoded` for order creation.** RetailCRM's `orders/create` endpoint requires the order payload as a form-encoded `order` field, not JSON, so `scripts/upload-to-retailcrm.ts` builds the body with `URLSearchParams`.
- **RetailCRM date format, not ISO.** RetailCRM rejects ISO 8601 timestamps (`Invalid datetime`) and expects `Y-m-d H:i:s`, so `upload-to-retailcrm.ts` formats dates explicitly before sending them.
- **Throttled bulk upload.** `upload-to-retailcrm.ts` waits 300ms between requests when seeding orders, to stay under RetailCRM's rate limit during bulk loads.
- **Defensive field fallbacks.** Some RetailCRM orders omit `updatedAt`; `sync-orders.ts` falls back to `updatedAt ?? createdAt ?? now` so every row has a usable timestamp instead of failing the sync.
- **Shared types across app and scripts.** Dashboard components, the sync script, and the upload script all import the same interfaces from `types/index.ts`, so the RetailCRM/Supabase shapes only need to be defined once.

### Security

- **Two Supabase keys, split by trust level.** The dashboard (`app/*`, `lib/supabase.ts`, `utils/supabase/*.ts`) reads orders with the public anon/publishable key. `scripts/sync-orders.ts` and `bot/bot.ts` write orders using `createServiceClient()`, authenticated with `SUPABASE_SERVICE_ROLE_KEY`, which is only ever used server-side and is never exposed to the browser.
- **Row Level Security matches that split.** `supabase/schema.sql` enables RLS on `orders` with three policies: `SELECT` is granted `to anon, authenticated` (matching the dashboard's read-only anon-key usage), while `INSERT` and `UPDATE` are granted `to service_role` only. Earlier policies used `using (true)`/`with check (true)` with no `TO` clause, which defaults to `PUBLIC` and — despite the app never doing this — would have let anyone holding the anon key write directly to the table. Restricting writes to `service_role` is defense-in-depth on top of the app's own key separation.
