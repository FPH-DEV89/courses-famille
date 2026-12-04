-- v2: listes, quantites, auteur, frequents, presence, menus. Les anciennes fonctions restent jusqu a la bascule du frontend.
create table if not exists listes(id bigint generated always as identity primary key, foyer text not null, nom text not null check(length(nom) between 1 and 40));
create unique index if not exists listes_u on listes(foyer, lower(nom));
alter table articles add column if not exists qte text check(length(qte)<=20);
alter table articles add column if not exists par text check(length(par)<=30);
alter table articles add column if not exists liste_id bigint;
create table if not exists habitudes(foyer text not null, nom text not null, rayon text not null default 'Divers', n int not null default 1, derniere timestamptz not null default now());
create unique index if not exists habitudes_u on habitudes(foyer, lower(nom));
create table if not exists presence(foyer text not null, par text not null, vu timestamptz not null default now(), primary key(foyer,par));
create table if not exists menus(id bigint generated always as identity primary key, foyer text not null, jour date not null, repas text not null check(repas in ('midi','soir')), plat text not null check(length(plat)<=120), ingredients text[] not null default '{}');
create unique index if not exists menus_u on menus(foyer, jour, repas);
alter table listes enable row level security;
alter table habitudes enable row level security;
alter table presence enable row level security;
alter table menus enable row level security;
insert into listes(foyer,nom) select distinct foyer,'Courses' from articles on conflict do nothing;
update articles a set liste_id=(select id from listes l where l.foyer=a.foyer and lower(l.nom)='courses') where liste_id is null;

create or replace function _ok(p text) returns boolean language sql immutable as $$ select length(coalesce(p,''))>=16 $$;

create or replace function listes_lire(p_foyer text) returns setof listes language plpgsql security definer set search_path=public as $$
begin
  if not _ok(p_foyer) then return; end if;
  insert into listes(foyer,nom) select p_foyer,'Courses' where not exists(select 1 from listes where foyer=p_foyer);
  return query select * from listes where foyer=p_foyer order by id;
end $$;
create or replace function liste_creer(p_foyer text, p_nom text) returns void language sql security definer set search_path=public as $$
  insert into listes(foyer,nom) select p_foyer,left(trim(p_nom),40) where _ok(p_foyer) and length(trim(p_nom))>0 on conflict do nothing $$;
create or replace function articles_lire(p_foyer text, p_liste bigint) returns setof articles language sql security definer set search_path=public as $$
  select * from articles where foyer=p_foyer and liste_id=p_liste and _ok(p_foyer) order by coche, rayon, nom $$;
create or replace function article_ajouter(p_foyer text, p_liste bigint, p_nom text, p_rayon text, p_qte text, p_par text) returns void language plpgsql security definer set search_path=public as $$
declare v_nom text:=left(trim(p_nom),80);
begin
  if not _ok(p_foyer) or length(v_nom)=0 or not exists(select 1 from listes where id=p_liste and foyer=p_foyer) then return; end if;
  update articles set coche=false, qte=coalesce(nullif(left(trim(p_qte),20),''),qte) where foyer=p_foyer and liste_id=p_liste and lower(nom)=lower(v_nom);
  if found then return; end if;
  insert into articles(foyer,liste_id,nom,rayon,qte,par) values(p_foyer,p_liste,v_nom,coalesce(nullif(p_rayon,''),'Divers'),nullif(left(trim(p_qte),20),''),nullif(left(trim(p_par),30),''));
end $$;
create or replace function article_etat(p_foyer text, p_id bigint, p_coche boolean) returns void language sql security definer set search_path=public as $$
  update articles set coche=p_coche where id=p_id and foyer=p_foyer $$;
create or replace function article_supprimer(p_foyer text, p_id bigint) returns void language sql security definer set search_path=public as $$
  delete from articles where id=p_id and foyer=p_foyer $$;
create or replace function coches_vider(p_foyer text, p_liste bigint) returns void language plpgsql security definer set search_path=public as $$
begin
  if not _ok(p_foyer) then return; end if;
  insert into habitudes(foyer,nom,rayon) select foyer,nom,rayon from articles where foyer=p_foyer and liste_id=p_liste and coche
    on conflict (foyer, lower(nom)) do update set n=habitudes.n+1, derniere=now(), rayon=excluded.rayon;
  delete from articles where foyer=p_foyer and liste_id=p_liste and coche;
end $$;
create or replace function frequents_lire(p_foyer text) returns setof habitudes language sql security definer set search_path=public as $$
  select * from habitudes where foyer=p_foyer and _ok(p_foyer) order by n desc, derniere desc limit 30 $$;
create or replace function presence_ping(p_foyer text, p_par text, p_actif boolean) returns void language plpgsql security definer set search_path=public as $$
begin
  if not _ok(p_foyer) or length(trim(coalesce(p_par,'')))=0 then return; end if;
  if p_actif then insert into presence(foyer,par,vu) values(p_foyer,left(trim(p_par),30),now()) on conflict(foyer,par) do update set vu=now();
  else delete from presence where foyer=p_foyer and par=left(trim(p_par),30); end if;
end $$;
create or replace function presence_lire(p_foyer text) returns table(par text) language sql security definer set search_path=public as $$
  select par from presence where foyer=p_foyer and _ok(p_foyer) and vu>now()-interval '2 minutes' $$;
create or replace function menus_lire(p_foyer text, p_debut date) returns setof menus language sql security definer set search_path=public as $$
  select * from menus where foyer=p_foyer and _ok(p_foyer) and jour>=p_debut and jour<p_debut+7 order by jour, repas $$;
create or replace function menu_enregistrer(p_foyer text, p_jour date, p_repas text, p_plat text, p_ing text[]) returns void language plpgsql security definer set search_path=public as $$
begin
  if not _ok(p_foyer) then return; end if;
  if length(trim(coalesce(p_plat,'')))=0 then delete from menus where foyer=p_foyer and jour=p_jour and repas=p_repas; return; end if;
  insert into menus(foyer,jour,repas,plat,ingredients) values(p_foyer,p_jour,p_repas,left(trim(p_plat),120),coalesce(p_ing,'{}'))
    on conflict(foyer,jour,repas) do update set plat=excluded.plat, ingredients=excluded.ingredients;
end $$;
create or replace function menu_vers_liste(p_foyer text, p_liste bigint, p_debut date, p_par text) returns void language plpgsql security definer set search_path=public as $$
declare i text;
begin
  if not _ok(p_foyer) then return; end if;
  for i in select distinct trim(x) from menus m, unnest(m.ingredients) x where m.foyer=p_foyer and m.jour>=p_debut and m.jour<p_debut+7 and length(trim(x))>0 loop
    perform article_ajouter(p_foyer,p_liste,i,'',null,p_par);
  end loop;
end $$;
revoke all on function _ok,listes_lire,liste_creer,articles_lire,article_ajouter,article_etat,article_supprimer,coches_vider,frequents_lire,presence_ping,presence_lire,menus_lire,menu_enregistrer,menu_vers_liste from public;
grant execute on function listes_lire,liste_creer,articles_lire,article_ajouter,article_etat,article_supprimer,coches_vider,frequents_lire,presence_ping,presence_lire,menus_lire,menu_enregistrer,menu_vers_liste to anon;
