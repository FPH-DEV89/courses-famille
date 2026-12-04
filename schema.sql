create table if not exists articles (
  id bigint generated always as identity primary key,
  foyer text not null,
  nom text not null check (length(nom) between 1 and 80),
  rayon text not null default 'Divers',
  coche boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists articles_foyer on articles(foyer);
alter table articles enable row level security; -- aucune policy: accès uniquement via les fonctions ci-dessous
create or replace function liste(p_foyer text) returns setof articles language sql security definer set search_path=public as $$
  select * from articles where foyer=p_foyer and length(p_foyer)>=16 order by coche, rayon, nom $$;
create or replace function ajouter(p_foyer text, p_nom text, p_rayon text) returns void language sql security definer set search_path=public as $$
  insert into articles(foyer,nom,rayon) select p_foyer,left(trim(p_nom),80),coalesce(nullif(p_rayon,''),'Divers') where length(p_foyer)>=16 and length(trim(p_nom))>0 $$;
create or replace function basculer(p_foyer text, p_id bigint) returns void language sql security definer set search_path=public as $$
  update articles set coche=not coche where id=p_id and foyer=p_foyer $$;
create or replace function supprimer(p_foyer text, p_id bigint) returns void language sql security definer set search_path=public as $$
  delete from articles where id=p_id and foyer=p_foyer $$;
create or replace function vider_coches(p_foyer text) returns void language sql security definer set search_path=public as $$
  delete from articles where foyer=p_foyer and coche $$;
revoke all on function liste,ajouter,basculer,supprimer,vider_coches from public;
grant execute on function liste,ajouter,basculer,supprimer,vider_coches to anon;
