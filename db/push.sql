-- Run this in the Attendance app Supabase SQL Editor.

create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

drop policy if exists "demo push" on public.push_subscriptions;
create policy "demo push" on public.push_subscriptions for all to anon using (true) with check (true);
