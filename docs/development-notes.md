# Development notes

Internal notes from building GBC Analytics Dashboard — kept for reference, not part of the product documentation in the main [README](../README.md).

## Prompts used during development

- "Создай структуру Next.js 15 + TypeScript + Tailwind для мини-дашборда заказов."
- "Напиши скрипт загрузки `mock_orders.json` в RetailCRM через form-urlencoded."
- "Реализуй sync RetailCRM -> Supabase с upsert по `crm_id`."
- "Сделай dashboard-компоненты: карточки, график Recharts, таблицу последних заказов."
- "Добавь Telegram-бота на Telegraf с polling и командой `/stats`."

## What to send to the client

- Ссылка на GitHub-репозиторий.
- Ссылка на задеплоенный dashboard (Vercel).
- Скриншот Telegram-уведомления о крупном заказе.
- Краткий текст: "Загружено 50 тестовых заказов, синхронизация RetailCRM -> Supabase настроена, дашборд и бот работают."
