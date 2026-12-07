-- todo: taches familiales (echeance, pour qui). Meme modele d'acces: code foyer + fonctions security definer.
create table if not exists todo(id bigint generated always as identity primary key, foyer text not null, titre text not null check(length(titre) between 1 and 120), echeance date, pour text not null default '' check(length(pour)<=30), fait boolean not null default false, created_at timestamptz not null default now());
create index if not exists todo_foyer on todo(foyer);
alter table todo enable row level security;
create or replace function todo_lire(p_foyer text) returns setof todo language sql security definer set search_path=public as $$
  select * from todo where foyer=p_foyer and _ok(p_foyer) order by fait, echeance nulls last, id $$;
create or replace function todo_ajouter(p_foyer text, p_titre text, p_echeance text, p_pour text) returns void language sql security definer set search_path=public as $$
  insert into todo(foyer,titre,echeance,pour) select p_foyer,left(trim(p_titre),120),nullif(p_echeance,'')::date,left(trim(coalesce(p_pour,'')),30) where _ok(p_foyer) and length(trim(p_titre))>0 $$;
create or replace function todo_etat(p_foyer text, p_id bigint, p_fait boolean) returns void language sql security definer set search_path=public as $$
  update todo set fait=p_fait where id=p_id and foyer=p_foyer $$;
create or replace function todo_supprimer(p_foyer text, p_id bigint) returns void language sql security definer set search_path=public as $$
  delete from todo where id=p_id and foyer=p_foyer $$;
revoke all on function todo_lire,todo_ajouter,todo_etat,todo_supprimer from public;
grant execute on function todo_lire,todo_ajouter,todo_etat,todo_supprimer to anon;
