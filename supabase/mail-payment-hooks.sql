-- TR-22 / TR-21: apply when Supabase project DNS is reachable again
-- Documents columns/RPCs the staff SPA expects for live mail + payment hooks.
-- Safe to run multiple times (IF NOT EXISTS / additive).

-- Mail delivery metadata (queue already exists as public.mails)
alter table if exists public.mails
  add column if not exists delivery text default 'queued',
  add column if not exists channel text default 'mail',
  add column if not exists error text,
  add column if not exists provider text,
  add column if not exists sent_at timestamptz,
  add column if not exists from_email text;

-- Reservation payment / card guarantee fields
alter table if exists public.reservations
  add column if not exists card_guarantee boolean default false,
  add column if not exists deposit_eur numeric(10,2),
  add column if not exists payment_status text default 'none',
  add column if not exists payment_intent_id text;

-- Optional payments ledger (demo currently localStorage / SPA state)
create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid references public.venues(id) on delete cascade,
  reservation_id uuid references public.reservations(id) on delete set null,
  kind text not null,
  amount_eur numeric(10,2),
  status text,
  intent_id text,
  note text,
  created_at timestamptz default now()
);

comment on table public.payment_events is 'Stripe-ready stub ledger; live capture via Edge Function + STRIPE_SECRET_KEY';

-- Venue mail / payment settings (if not already on venues)
alter table if exists public.venues
  add column if not exists mail_confirm boolean default true,
  add column if not exists mail_cancel boolean default true,
  add column if not exists mail_signature text,
  add column if not exists smtp_provider text default 'stub',
  add column if not exists deposit_eur numeric(10,2) default 50;

-- Edge Function sketch (not deployed here):
-- 1) staff_queue_mail → insert mails
-- 2) send_mail worker reads queued rows, calls Resend/SMTP, sets delivery
-- 3) stripe_hold / stripe_capture with STRIPE_SECRET_KEY → update payment_status
