-- =========================================================
-- 0001_solicitudes.sql — Módulo de Solicitudes de Mantenimiento
-- =========================================================

-- ---------- Tipos ----------
create type public.rol_usuario      as enum ('residente', 'administrador');
create type public.estado_solicitud as enum ('pendiente', 'en_proceso', 'finalizada');
create type public.tipo_servicio    as enum ('plomeria', 'electricidad', 'cerrajeria', 'otro');

-- ---------- Edificio (único, pero modelado para no hardcodear) ----------
create table public.edificios (
  id     uuid primary key default gen_random_uuid(),
  nombre text not null
);

-- ---------- Perfiles (1:1 con auth.users) ----------
create table public.perfiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  nombre       text not null check (char_length(trim(nombre)) > 0),
  apartamento  text,                        -- null para administradores
  rol          public.rol_usuario not null default 'residente',
  edificio_id  uuid not null references public.edificios(id),
  created_at   timestamptz not null default now(),
  constraint residente_con_apartamento
    check (rol <> 'residente' or apartamento is not null)
);

-- ---------- Solicitudes ----------
create table public.solicitudes (
  id                  uuid primary key default gen_random_uuid(),
  residente_id        uuid not null references public.perfiles(id) on delete restrict,
  edificio_id         uuid not null references public.edificios(id),
  apartamento         text not null,
  tipo_servicio       public.tipo_servicio not null,
  descripcion         text not null
                      check (char_length(trim(descripcion)) between 10 and 1000),
  estado              public.estado_solicitud not null default 'pendiente',
  fecha_creacion      timestamptz not null default now(),
  fecha_actualizacion timestamptz not null default now()
);

create index idx_solicitudes_residente on public.solicitudes (residente_id);
create index idx_solicitudes_estado    on public.solicitudes (estado);
create index idx_solicitudes_fecha     on public.solicitudes (fecha_creacion desc);

-- ---------- Helpers de autorización ----------
-- security definer: evita recursión de RLS al consultar perfiles dentro de políticas
create or replace function public.es_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.perfiles
    where id = auth.uid() and rol = 'administrador'
  );
$$;

-- ---------- Trigger INSERT: el servidor asigna los campos sensibles ----------
create or replace function public.solicitudes_before_insert()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_perfil public.perfiles%rowtype;
begin
  select * into v_perfil from public.perfiles where id = auth.uid();

  if v_perfil.id is null then
    raise exception 'Usuario sin perfil' using errcode = '42501';
  end if;
  if v_perfil.rol <> 'residente' then
    raise exception 'Solo los residentes pueden registrar solicitudes' using errcode = '42501';
  end if;

  new.residente_id        := v_perfil.id;
  new.apartamento         := v_perfil.apartamento;
  new.edificio_id         := v_perfil.edificio_id;
  new.estado              := 'pendiente';
  new.fecha_creacion      := now();
  new.fecha_actualizacion := now();
  return new;
end;
$$;

create trigger trg_solicitudes_before_insert
before insert on public.solicitudes
for each row execute function public.solicitudes_before_insert();

-- ---------- Trigger UPDATE: máquina de estados en la DB ----------
create or replace function public.solicitudes_before_update()
returns trigger
language plpgsql
as $$
begin
  -- Solo se permite cambiar el estado; el resto de campos es inmutable
  if new.residente_id   is distinct from old.residente_id
  or new.apartamento    is distinct from old.apartamento
  or new.tipo_servicio  is distinct from old.tipo_servicio
  or new.descripcion    is distinct from old.descripcion
  or new.fecha_creacion is distinct from old.fecha_creacion
  or new.edificio_id    is distinct from old.edificio_id then
    raise exception 'Solo se puede modificar el estado' using errcode = '42501';
  end if;

  if new.estado is distinct from old.estado then
    if not (
      (old.estado = 'pendiente'  and new.estado = 'en_proceso') or
      (old.estado = 'en_proceso' and new.estado = 'finalizada')
    ) then
      raise exception 'Transición no permitida: % -> %', old.estado, new.estado
        using errcode = 'P0001';
    end if;
  end if;

  new.fecha_actualizacion := now();
  return new;
end;
$$;

create trigger trg_solicitudes_before_update
before update on public.solicitudes
for each row execute function public.solicitudes_before_update();

-- ---------- Row Level Security ----------
alter table public.edificios   enable row level security;
alter table public.perfiles    enable row level security;
alter table public.solicitudes enable row level security;

-- Edificios: cualquier autenticado puede leer
create policy edificios_select on public.edificios
  for select to authenticated using (true);

-- Perfiles: cada uno ve el suyo; el admin ve todos (para mostrar nombre del residente)
create policy perfiles_select on public.perfiles
  for select to authenticated
  using (id = auth.uid() or public.es_admin());
-- Sin políticas de insert/update/delete → nadie modifica perfiles desde el cliente

-- Solicitudes: SELECT
create policy solicitudes_select_residente on public.solicitudes
  for select to authenticated
  using (residente_id = auth.uid());

create policy solicitudes_select_admin on public.solicitudes
  for select to authenticated
  using (public.es_admin());

-- Solicitudes: INSERT (solo residentes, a su nombre; el trigger fuerza el resto)
create policy solicitudes_insert_residente on public.solicitudes
  for insert to authenticated
  with check (
    residente_id = auth.uid()
    and estado = 'pendiente'
    and not public.es_admin()
  );

-- Solicitudes: UPDATE (solo admin)
create policy solicitudes_update_admin on public.solicitudes
  for update to authenticated
  using (public.es_admin())
  with check (public.es_admin());

-- Sin política DELETE → nadie borra solicitudes.
-- anon no tiene ninguna política → usuarios no autenticados no ven nada.
