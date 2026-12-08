-- =========================================================
-- 0002_adjuntos_notificaciones.sql — Fotos de solicitudes y notificaciones
-- Requiere 0001_solicitudes.sql
-- =========================================================

-- ---------- Adjuntos (fotos) ----------
create table public.solicitud_adjuntos (
  id            uuid primary key default gen_random_uuid(),
  solicitud_id  uuid not null references public.solicitudes(id) on delete cascade,
  path          text not null unique,          -- ruta en Storage: {residente_id}/{solicitud_id}/{archivo}
  mime_type     text not null,
  size_bytes    integer not null check (size_bytes between 1 and 5242880),
  subido_por    uuid not null default auth.uid() references public.perfiles(id),
  created_at    timestamptz not null default now()
);

create index idx_adjuntos_solicitud on public.solicitud_adjuntos (solicitud_id);

-- Máximo 5 fotos por solicitud
create or replace function public.adjuntos_before_insert()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  new.subido_por := auth.uid();
  if (select count(*) from public.solicitud_adjuntos where solicitud_id = new.solicitud_id) >= 5 then
    raise exception 'Una solicitud admite máximo 5 fotos' using errcode = 'P0002';
  end if;
  return new;
end;
$$;

create trigger trg_adjuntos_before_insert
before insert on public.solicitud_adjuntos
for each row execute function public.adjuntos_before_insert();

alter table public.solicitud_adjuntos enable row level security;

-- Ve los adjuntos quien puede ver la solicitud (RLS de solicitudes hace el filtro)
create policy adjuntos_select on public.solicitud_adjuntos
  for select to authenticated
  using (exists (select 1 from public.solicitudes s where s.id = solicitud_id));

-- Solo el residente dueño adjunta fotos, dentro de su carpeta
create policy adjuntos_insert on public.solicitud_adjuntos
  for insert to authenticated
  with check (
    exists (select 1 from public.solicitudes s where s.id = solicitud_id and s.residente_id = auth.uid())
    and split_part(path, '/', 1) = auth.uid()::text
  );
-- Sin update/delete: las evidencias no se alteran.

-- ---------- Storage: bucket privado ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('evidencias', 'evidencias', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

-- Residente sube solo a su carpeta {auth.uid()}/...
create policy evidencias_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'evidencias'
    and (storage.foldername(name))[1] = auth.uid()::text
    and not public.es_admin()
  );

-- Lectura (URLs firmadas): dueño de la carpeta o admin
create policy evidencias_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'evidencias'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.es_admin())
  );

-- ---------- Push tokens (Expo) ----------
create table public.push_tokens (
  token       text primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  plataforma  text,
  updated_at  timestamptz not null default now()
);

create index idx_push_tokens_user on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;

-- Cada uno ve los suyos; el admin lee los del residente para notificarle
create policy push_tokens_select on public.push_tokens
  for select to authenticated
  using (user_id = auth.uid() or public.es_admin());

create policy push_tokens_delete on public.push_tokens
  for delete to authenticated
  using (user_id = auth.uid());

-- Registro vía función: si el dispositivo cambia de usuario, el token se reasigna
-- al usuario autenticado (una política UPDATE normal no lo permitiría).
create or replace function public.registrar_push_token(p_token text, p_plataforma text)
returns void
language sql security definer set search_path = public
as $$
  insert into public.push_tokens (token, user_id, plataforma, updated_at)
  values (p_token, auth.uid(), p_plataforma, now())
  on conflict (token) do update
    set user_id = auth.uid(), plataforma = excluded.plataforma, updated_at = now();
$$;

revoke execute on function public.registrar_push_token(text, text) from public, anon;
grant execute on function public.registrar_push_token(text, text) to authenticated;

-- ---------- Realtime: la app escucha cambios de estado de sus solicitudes ----------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'solicitudes'
  ) then
    alter publication supabase_realtime add table public.solicitudes;
  end if;
end $$;
