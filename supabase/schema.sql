create table if not exists orders (
  id              bigserial primary key,
  crm_id          integer unique not null,
  order_number    text not null,
  external_id     text,
  status          text not null default 'new',
  created_at_crm  timestamptz not null,
  updated_at_crm  timestamptz not null,
  total_sum       numeric(12, 2) not null default 0,
  customer_name   text,
  customer_email  text,
  customer_phone  text,
  city            text,
  items_count     integer not null default 0,
  synced_at       timestamptz default now()
);

create index if not exists idx_orders_created_at on orders(created_at_crm desc);
create index if not exists idx_orders_status on orders(status);
create index if not exists idx_orders_total_sum on orders(total_sum desc);

alter table orders enable row level security;

-- Access model (see lib/supabase.ts and utils/supabase/*.ts):
--   * The dashboard (app/*) reads orders with the public anon/publishable
--     Supabase key, so SELECT stays open to anonymous/authenticated clients.
--   * scripts/sync-orders.ts and bot/bot.ts write orders using
--     createServiceClient(), which authenticates with SUPABASE_SERVICE_ROLE_KEY.
--     No client-side code ever inserts or updates this table, so INSERT/UPDATE
--     are restricted to the service_role Postgres role only. This is
--     defense-in-depth: it closes the anonymous-write hole that a bare
--     `using (true)`/`with check (true)` policy (with no TO clause, which
--     defaults to PUBLIC) previously left open, even though the service key
--     already bypasses RLS by default.
create policy "Allow public read" on orders for select to anon, authenticated using (true);
create policy "Allow service insert" on orders for insert to service_role with check (true);
create policy "Allow service update" on orders for update to service_role using (true) with check (true);
