-- The Wedding Desk: phone notifications. Run once in the Supabase SQL Editor, after setup.sql. Safe to run again.
-- Before running: replace PASTE_CRON_SECRET below with the CRON_SECRET you saved in Edge Functions, Secrets.

-- Each phone that turned notifications on. A person sees and changes only their own rows.
create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  sub jsonb not null,
  prefs jsonb not null default '{"tasks":true,"pay":true,"change":true,"morning":true}',
  tz text not null default 'America/New_York',
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
drop policy if exists "own phones" on public.push_subs;
create policy "own phones" on public.push_subs for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.wd_is_member(wedding_id));

-- What was already sent, so a reminder goes out once. Only the notify function reads and writes it.
create table if not exists public.push_sent (
  key text primary key,
  sent_at timestamptz not null default now()
);
alter table public.push_sent enable row level security;

-- Every 15 minutes, ask the notify function to send anything that is due.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule('wd-notify') where exists (select 1 from cron.job where jobname = 'wd-notify');
select cron.schedule('wd-notify', '*/15 * * * *', $$
  select net.http_post(
    url := 'https://pxkldvdwwddgszunmdbe.supabase.co/functions/v1/wd-notify',
    headers := '{"Content-Type":"application/json","x-cron-secret":"PASTE_CRON_SECRET"}'::jsonb,
    body := '{"kind":"tick"}'::jsonb
  );
$$);
-- Clear the sent list after 60 days.
select cron.unschedule('wd-notify-tidy') where exists (select 1 from cron.job where jobname = 'wd-notify-tidy');
select cron.schedule('wd-notify-tidy', '30 3 * * *', $$ delete from public.push_sent where sent_at < now() - interval '60 days' $$);
