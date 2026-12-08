-- disce radar · tabla del boletín. Pegar y ejecutar una vez en Supabase > SQL Editor.
create table if not exists public.radar_suscriptores (
  id uuid primary key default gen_random_uuid(),
  correo text not null unique check (correo ~* '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' and length(correo) <= 200),
  creado timestamptz not null default now()
);
alter table public.radar_suscriptores enable row level security;
-- Cualquier visitante puede suscribirse, pero nadie puede leer la lista desde el sitio.
drop policy if exists "suscribirse" on public.radar_suscriptores;
create policy "suscribirse" on public.radar_suscriptores for insert to anon, authenticated with check (true);
