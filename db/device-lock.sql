-- Device lock: one employee <-> one device.
-- Run this in the Attendance app SQL Editor after db/schema.sql.

alter table public.clock_events
  add column if not exists device_id text;

create table if not exists public.device_bindings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  device_id text not null unique,
  user_agent text,
  bound_at timestamptz not null default now()
);

alter table public.device_bindings enable row level security;

drop policy if exists "demo devices" on public.device_bindings;
create policy "demo devices" on public.device_bindings for all to anon using (true) with check (true);
