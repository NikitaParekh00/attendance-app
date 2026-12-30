-- Attendance schema for project tvgljkqpfpccdxhnkski only.
-- Paste this entire file into Supabase SQL Editor and click Run.

create extension if not exists "pgcrypto";

do $$ begin
  create type public.app_role as enum ('employee', 'manager', 'admin');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.clock_kind as enum ('in', 'out');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.day_status as enum ('present', 'late', 'half_day', 'absent');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.expense_status as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text unique,
  role public.app_role not null default 'employee',
  daily_rate numeric(12, 2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.company_settings (
  id int primary key default 1 check (id = 1),
  timezone text not null default 'Asia/Kolkata',
  shift_start time not null default '10:00',
  grace_minutes int not null default 15,
  half_day_after time not null default '13:00',
  min_full_day_minutes int not null default 480,
  min_half_day_minutes int not null default 240,
  late_penalty numeric(12, 2) not null default 200
);

insert into public.company_settings (id) values (1) on conflict do nothing;

create table if not exists public.clock_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind public.clock_kind not null,
  server_time timestamptz not null default now(),
  lat double precision,
  lng double precision,
  location_name text,
  device_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.device_bindings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  device_id text not null unique,
  user_agent text,
  bound_at timestamptz not null default now()
);

create index if not exists clock_events_user_time on public.clock_events (user_id, server_time desc);

create table if not exists public.attendance_days (
  user_id uuid not null references public.profiles (id) on delete cascade,
  work_date date not null,
  first_in timestamptz,
  last_out timestamptz,
  status public.day_status not null default 'present',
  minutes_worked int not null default 0,
  late_minutes int not null default 0,
  primary key (user_id, work_date)
);

create table if not exists public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  work_date date not null,
  pointers text[] not null default '{}',
  submitted_at timestamptz not null default now(),
  unique (user_id, work_date)
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount numeric(12, 2) not null,
  note text not null default '',
  work_date date not null default (timezone('Asia/Kolkata', now()))::date,
  file_path text,
  file_name text,
  file_data text,
  status public.expense_status not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  message text not null,
  created_at timestamptz not null default now(),
  audience public.app_role[] not null default array['manager', 'admin']::public.app_role[]
);

create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.clock_events enable row level security;
alter table public.attendance_days enable row level security;
alter table public.daily_logs enable row level security;
alter table public.expenses enable row level security;
alter table public.notifications enable row level security;
alter table public.company_settings enable row level security;
alter table public.device_bindings enable row level security;
alter table public.push_subscriptions enable row level security;

drop policy if exists "demo read profiles" on public.profiles;
drop policy if exists "demo write profiles" on public.profiles;
create policy "demo read profiles" on public.profiles for select to anon using (true);
create policy "demo write profiles" on public.profiles for all to anon using (true) with check (true);

drop policy if exists "demo clock" on public.clock_events;
create policy "demo clock" on public.clock_events for all to anon using (true) with check (true);

drop policy if exists "demo days" on public.attendance_days;
create policy "demo days" on public.attendance_days for all to anon using (true) with check (true);

drop policy if exists "demo logs" on public.daily_logs;
create policy "demo logs" on public.daily_logs for all to anon using (true) with check (true);

drop policy if exists "demo expenses" on public.expenses;
create policy "demo expenses" on public.expenses for all to anon using (true) with check (true);

drop policy if exists "demo notes" on public.notifications;
create policy "demo notes" on public.notifications for all to anon using (true) with check (true);

drop policy if exists "demo settings" on public.company_settings;
create policy "demo settings" on public.company_settings for select to anon using (true);

drop policy if exists "demo devices" on public.device_bindings;
create policy "demo devices" on public.device_bindings for all to anon using (true) with check (true);

drop policy if exists "demo push" on public.push_subscriptions;
create policy "demo push" on public.push_subscriptions for all to anon using (true) with check (true);

insert into public.profiles (id, full_name, email, role, daily_rate) values
  ('11111111-1111-1111-1111-111111111111', 'Riya Shah', 'riya@company.test', 'employee', 2000),
  ('22222222-2222-2222-2222-222222222222', 'Arjun Mehta', 'arjun@company.test', 'employee', 1800),
  ('33333333-3333-3333-3333-333333333333', 'Meera Iyer', 'meera@company.test', 'manager', 3200),
  ('44444444-4444-4444-4444-444444444444', 'Nikki Admin', 'admin@company.test', 'admin', 0)
on conflict (id) do update set
  full_name = excluded.full_name,
  email = excluded.email,
  role = excluded.role,
  daily_rate = excluded.daily_rate;

-- Sample punches for today (IST)
insert into public.clock_events (id, user_id, kind, server_time, lat, lng, location_name)
select
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
  '11111111-1111-1111-1111-111111111111',
  'in',
  ((timezone('Asia/Kolkata', now()))::date + time '10:22') at time zone 'Asia/Kolkata',
  19.076, 72.8777, 'Kurla West, Mumbai'
where not exists (select 1 from public.clock_events where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1');

insert into public.clock_events (id, user_id, kind, server_time, lat, lng, location_name)
select
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2',
  '22222222-2222-2222-2222-222222222222',
  'in',
  ((timezone('Asia/Kolkata', now()))::date + time '11:10') at time zone 'Asia/Kolkata',
  19.0596, 72.8295, 'Bandra West, Mumbai'
where not exists (select 1 from public.clock_events where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2');

insert into public.attendance_days (user_id, work_date, first_in, last_out, status, minutes_worked, late_minutes)
values
  (
    '11111111-1111-1111-1111-111111111111',
    (timezone('Asia/Kolkata', now()))::date,
    ((timezone('Asia/Kolkata', now()))::date + time '10:22') at time zone 'Asia/Kolkata',
    null, 'late', 0, 7
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    (timezone('Asia/Kolkata', now()))::date,
    ((timezone('Asia/Kolkata', now()))::date + time '11:10') at time zone 'Asia/Kolkata',
    null, 'late', 0, 55
  )
on conflict (user_id, work_date) do nothing;

insert into public.daily_logs (id, user_id, work_date, pointers, submitted_at)
select
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
  '11111111-1111-1111-1111-111111111111',
  (timezone('Asia/Kolkata', now()))::date,
  array['Site visit at Kurla', 'Updated weekly report'],
  ((timezone('Asia/Kolkata', now()))::date + time '10:40') at time zone 'Asia/Kolkata'
where not exists (select 1 from public.daily_logs where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1');

insert into public.expenses (id, user_id, amount, note, work_date, status)
select
  'cccccccc-cccc-cccc-cccc-ccccccccccc1',
  '11111111-1111-1111-1111-111111111111',
  450, 'Cab to client site',
  (timezone('Asia/Kolkata', now()))::date,
  'pending'
where not exists (select 1 from public.expenses where id = 'cccccccc-cccc-cccc-cccc-ccccccccccc1');

insert into public.notifications (id, message, created_at, audience)
select
  'dddddddd-dddd-dddd-dddd-ddddddddddd1',
  'Riya Shah logged in at Kurla West, Mumbai (10:22 am)',
  ((timezone('Asia/Kolkata', now()))::date + time '10:22') at time zone 'Asia/Kolkata',
  array['manager', 'admin']::public.app_role[]
where not exists (select 1 from public.notifications where id = 'dddddddd-dddd-dddd-dddd-ddddddddddd1');

insert into public.notifications (id, message, created_at, audience)
select
  'dddddddd-dddd-dddd-dddd-ddddddddddd2',
  'Arjun Mehta logged in at Bandra West, Mumbai (11:10 am)',
  ((timezone('Asia/Kolkata', now()))::date + time '11:10') at time zone 'Asia/Kolkata',
  array['manager', 'admin']::public.app_role[]
where not exists (select 1 from public.notifications where id = 'dddddddd-dddd-dddd-dddd-ddddddddddd2');
