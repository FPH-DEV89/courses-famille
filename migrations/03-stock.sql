-- stock: produits en stock avec DLC (scan d'etiquette). Meme modele d'acces que le reste: code foyer + fonctions security definer.
create table if not exists stock(id bigint generated always as identity primary key, foyer text not null, nom text not null check(length(nom) between 1 and 80), dlc date, created_at timestamptz not null default now());
create index if not exists stock_foyer on stock(foyer);
alter table stock enable row level security;
create or replace function stock_lire(p_foyer text) returns setof stock language sql security definer set search_path=public as $$
  select * from stock where foyer=p_foyer and _ok(p_foyer) order by dlc nulls last, nom $$;
create or replace function stock_ajouter(p_foyer text, p_nom text, p_dlc text) returns void language sql security definer set search_path=public as $$
  insert into stock(foyer,nom,dlc) select p_foyer,left(trim(p_nom),80),nullif(p_dlc,'')::date where _ok(p_foyer) and length(trim(p_nom))>0 $$;
create or replace function stock_supprimer(p_foyer text, p_id bigint) returns void language sql security definer set search_path=public as $$
  delete from stock where id=p_id and foyer=p_foyer $$;
revoke all on function stock_lire,stock_ajouter,stock_supprimer from public;
grant execute on function stock_lire,stock_ajouter,stock_supprimer to anon;
