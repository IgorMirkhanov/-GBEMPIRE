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
create policy "Allow public read" on orders for select using (true);
create policy "Allow service insert" on orders for insert with check (true);
create policy "Allow service update" on orders for update using (true);
