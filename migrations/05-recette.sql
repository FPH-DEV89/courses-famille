alter table menus add column if not exists recette text check(length(recette)<=4000);
create or replace function menu_recette(p_foyer text, p_jour date, p_repas text, p_texte text) returns void language plpgsql security definer set search_path=public as $$
begin
  if not _ok(p_foyer) then return; end if;
  update menus set recette=left(p_texte,4000) where foyer=p_foyer and jour=p_jour and repas=p_repas;
end $$;
revoke all on function menu_recette from public;
grant execute on function menu_recette to anon;
