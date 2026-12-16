-- Fila de retry para captura do ebook (BuildAI → Brevo lista Convertly).
-- Rodar no SQL Editor do Supabase do projeto BuildAI.

create table if not exists public.ebook_lead_retries (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  name text not null,
  whatsapp text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  origem text not null default 'landing_ebook',
  last_error text,
  last_status integer,
  attempts integer not null default 0,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ebook_lead_retries_status_created_idx
  on public.ebook_lead_retries (status, created_at);

alter table public.ebook_lead_retries enable row level security;
