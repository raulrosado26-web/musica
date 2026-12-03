-- ─────────────────────────────────────────────────────────────────────────
-- Música: sesiones lap ↔ cel, límite de intentos y caché de búsquedas.
--
-- Seguridad: RLS activado en todas las tablas y SIN políticas, así que el
-- navegador (anon / authenticated) no puede leer ni escribir nada. Solo las
-- Edge Functions, que usan la service_role, tocan estas tablas.
-- ─────────────────────────────────────────────────────────────────────────

create table if not exists public.sessions (
  id            uuid primary key default gen_random_uuid(),
  -- 5 caracteres sin 0/O, 1/I/L para que no se confundan al teclear.
  code          text not null unique check (code ~ '^[2-9ABCDEFGHJKMNPQRSTUVWXYZ]{5}$'),
  -- Nombre del canal de Realtime. Solo lo conocen la lap y los cels que reclaman.
  channel_id    uuid not null unique default gen_random_uuid(),
  -- Secreto con el que se firman los tokens de los cels. Nunca sale al cel.
  host_secret   text not null,
  lap_name      text not null default 'Lap',
  status        text not null default 'waiting' check (status in ('waiting', 'paired', 'closed')),
  -- Si nadie lo usa, el código deja de servir a los 5 minutos.
  expires_at    timestamptz not null,
  created_at    timestamptz not null default now(),
  claimed_at    timestamptz,
  last_claim_at timestamptz
);

create table if not exists public.rate_limits (
  id         bigint generated always as identity primary key,
  bucket     text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_limits_bucket_created_idx on public.rate_limits (bucket, created_at desc);

create table if not exists public.search_cache (
  key        text primary key,
  payload    jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.sessions     enable row level security;
alter table public.rate_limits  enable row level security;
alter table public.search_cache enable row level security;

revoke all on public.sessions, public.rate_limits, public.search_cache from anon, authenticated;

-- Cuenta un intento en la cubeta y dice si todavía está permitido.
create or replace function public.hit_rate_limit(p_bucket text, p_window_seconds int, p_max int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  perform pg_advisory_xact_lock(hashtext(p_bucket));
  select count(*) into n
    from rate_limits
   where bucket = p_bucket
     and created_at > now() - make_interval(secs => p_window_seconds);
  if n >= p_max then
    return false;
  end if;
  insert into rate_limits (bucket) values (p_bucket);
  return true;
end;
$$;

-- Limpieza: intentos viejos, códigos que nadie usó, sesiones de hace más de 7 días y caché vieja.
create or replace function public.cleanup_old()
returns void
language sql
security definer
set search_path = public
as $$
  delete from rate_limits  where created_at < now() - interval '1 day';
  delete from sessions     where (status = 'waiting' and expires_at < now() - interval '1 hour')
                              or created_at < now() - interval '7 days';
  delete from search_cache where created_at < now() - interval '3 days';
$$;

revoke execute on function public.hit_rate_limit(text, int, int) from public, anon, authenticated;
revoke execute on function public.cleanup_old() from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, int, int) to service_role;
grant execute on function public.cleanup_old() to service_role;
