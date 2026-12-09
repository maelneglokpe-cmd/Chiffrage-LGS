-- À exécuter une seule fois : Supabase > SQL Editor > New query > coller > Run.
create table if not exists public.lgs_docs (
  coll text not null,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (coll, id)
);

alter table public.lgs_docs enable row level security;

-- Seuls les utilisateurs connectés (comptes créés par vous) lisent et écrivent.
drop policy if exists "lgs_acces_equipe" on public.lgs_docs;
create policy "lgs_acces_equipe" on public.lgs_docs
  for all to authenticated using (true) with check (true);

-- Mise à jour en direct entre les appareils.
do $$ begin
  alter publication supabase_realtime add table public.lgs_docs;
exception when duplicate_object then null; end $$;

-- Verrou court pour l'attribution des numéros de facture (un seul poste à la fois).
create or replace function public.lgs_acquire(p_holder text, p_ttl_ms int default 10000)
returns boolean language plpgsql security invoker as $$
declare got text;
begin
  insert into public.lgs_docs(coll, id, data)
  values ('config', 'numerotation', jsonb_build_object('holder', p_holder,
          'until', (extract(epoch from clock_timestamp()) * 1000)::bigint + p_ttl_ms))
  on conflict (coll, id) do update
    set data = excluded.data, updated_at = now()
    where (public.lgs_docs.data->>'holder') = p_holder
       or (public.lgs_docs.data->>'until')::bigint < (extract(epoch from clock_timestamp()) * 1000)::bigint
  returning id into got;
  return got is not null;
end $$;
grant execute on function public.lgs_acquire(text, int) to authenticated;

-- Garde-fou : deux factures ne peuvent jamais porter le même numéro.
create unique index if not exists lgs_facture_no_unique
  on public.lgs_docs ((data->>'no'))
  where coll = 'factures' and coalesce(data->>'no', '') <> '';

-- Droits d'accès à la table pour les utilisateurs connectés (Supabase ne les accorde pas automatiquement).
-- Les visiteurs non connectés (rôle anon) n'ont aucun droit.
grant select, insert, update, delete on public.lgs_docs to authenticated;
