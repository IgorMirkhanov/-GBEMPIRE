# GBC Analytics Dashboard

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

## Промпты использованные в разработке

- "Создай структуру Next.js 15 + TypeScript + Tailwind для мини-дашборда заказов."
- "Напиши скрипт загрузки `mock_orders.json` в RetailCRM через form-urlencoded."
- "Реализуй sync RetailCRM -> Supabase с upsert по `crm_id`."
- "Сделай dashboard-компоненты: карточки, график Recharts, таблицу последних заказов."
- "Добавь Telegram-бота на Telegraf с polling и командой `/stats`."

## Сложности и решения

- **Ограничения RetailCRM API:** тело запроса для создания заказа обязательно `application/x-www-form-urlencoded`. Решено через `URLSearchParams`.
- **Формат даты RetailCRM:** API отклонял `ISO`-дату (`Invalid datetime`), исправлено на формат `Y-m-d H:i:s`.
- **Рейт-лимит при массовой загрузке:** добавлена задержка `300ms` между запросами в upload-скрипте.
- **Неполные поля из RetailCRM:** часть заказов приходила без `updatedAt`, добавлен fallback `updatedAt || createdAt || now`.
- **Единая типизация между фронтом и скриптами:** общие интерфейсы вынесены в `types/index.ts`.
- **Безопасность работы с Supabase:** для синхронизации и бота используется `SUPABASE_SERVICE_ROLE_KEY`, для чтения в дашборде — публичный ключ.

## Что отправить заказчику

- Ссылка на GitHub-репозиторий.
- Ссылка на задеплоенный dashboard (Vercel).
- Скриншот Telegram-уведомления о крупном заказе.
- Краткий текст: "Загружено 50 тестовых заказов, синхронизация RetailCRM -> Supabase настроена, дашборд и бот работают."
