-- Keda-Bar: tablas, reglas de acceso y almacenamiento de fotos.
-- Ejecutar en Supabase: SQL Editor > New query > pegar todo > Run.
-- Se puede volver a ejecutar sin perder datos.

create table if not exists public.admins (
    user_id uuid primary key references auth.users (id) on delete cascade
);

create table if not exists public.productos (
    id bigint generated always as identity primary key,
    nombre text not null,
    descripcion text,
    precio numeric(10, 2) check (precio >= 0),
    foto_url text,
    orden integer not null default 0,
    visible boolean not null default true
);

create table if not exists public.ofertas (
    id bigint generated always as identity primary key,
    titulo text not null,
    descripcion text,
    precio numeric(10, 2) check (precio >= 0),
    foto_url text,
    inicia date not null default current_date,
    termina date not null,
    visible boolean not null default true,
    check (termina >= inicia)
);

create table if not exists public.carta (
    id bigint generated always as identity primary key,
    categoria text not null,
    nombre text not null,
    precio numeric(10, 2) check (precio >= 0),
    orden integer not null default 0,
    visible boolean not null default true
);

-- Una sola fila con los datos del bar
create table if not exists public.ajustes (
    id integer primary key default 1 check (id = 1),
    direccion text,
    horario text,
    whatsapp text,
    instagram text,
    facebook text,
    moneda text not null default '$',
    zona_horaria text not null default 'UTC'
);
insert into public.ajustes (id) values (1) on conflict (id) do nothing;

create or replace function public.es_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
    select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

-- Fecha de hoy en la zona horaria del bar
create or replace function public.hoy()
returns date
language sql stable security definer set search_path = ''
as $$
    select (now() at time zone coalesce((select zona_horaria from public.ajustes where id = 1), 'UTC'))::date;
$$;

-- Permisos: el público solo lee; las reglas de abajo limitan quién escribe
revoke all on public.admins, public.productos, public.ofertas, public.carta, public.ajustes from anon, authenticated;
grant select on public.productos, public.ofertas, public.carta, public.ajustes to anon, authenticated;
grant insert, update, delete on public.productos, public.ofertas, public.carta to authenticated;
grant update on public.ajustes to authenticated;
grant execute on function public.es_admin(), public.hoy() to anon, authenticated;

alter table public.admins enable row level security;  -- sin reglas: solo se edita desde Supabase
alter table public.productos enable row level security;
alter table public.ofertas enable row level security;
alter table public.carta enable row level security;
alter table public.ajustes enable row level security;

drop policy if exists "ver productos" on public.productos;
create policy "ver productos" on public.productos for select using (visible or public.es_admin());
drop policy if exists "administrar productos" on public.productos;
create policy "administrar productos" on public.productos for all to authenticated
    using (public.es_admin()) with check (public.es_admin());

drop policy if exists "ver ofertas" on public.ofertas;
create policy "ver ofertas" on public.ofertas for select
    using ((visible and public.hoy() between inicia and termina) or public.es_admin());
drop policy if exists "administrar ofertas" on public.ofertas;
create policy "administrar ofertas" on public.ofertas for all to authenticated
    using (public.es_admin()) with check (public.es_admin());

drop policy if exists "ver carta" on public.carta;
create policy "ver carta" on public.carta for select using (visible or public.es_admin());
drop policy if exists "administrar carta" on public.carta;
create policy "administrar carta" on public.carta for all to authenticated
    using (public.es_admin()) with check (public.es_admin());

drop policy if exists "ver ajustes" on public.ajustes;
create policy "ver ajustes" on public.ajustes for select using (true);
drop policy if exists "editar ajustes" on public.ajustes;
create policy "editar ajustes" on public.ajustes for update to authenticated
    using (public.es_admin()) with check (public.es_admin());

-- Fotos: lectura pública por URL, escritura solo para administradores
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

drop policy if exists "administrar fotos" on storage.objects;
create policy "administrar fotos" on storage.objects for all to authenticated
    using (bucket_id = 'fotos' and public.es_admin())
    with check (bucket_id = 'fotos' and public.es_admin());
