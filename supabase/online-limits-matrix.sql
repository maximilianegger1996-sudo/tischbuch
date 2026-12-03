-- Weekly / specific online limits + same-day lock_from (TR-25).
-- Apply when Supabase DNS is reachable (see TR-21).
alter table if exists public.venues
  add column if not exists online_lock_from text,
  add column if not exists online_limits jsonb default '{}'::jsonb;

comment on column public.venues.online_lock_from is 'HH:MM — after this time today, no new online bookings (Reservierungssperre).';
comment on column public.venues.online_limits is 'JSON { week_limits: {"dow|HH:MM":{arrive,present}}, specific_limits:[{id,date,rows:[{from,to,arrive,present}]}] }';
