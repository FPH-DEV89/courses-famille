alter table menus add column if not exists avis smallint check(avis in (-1,1));
create or replace function menu_avis(p_foyer text, p_jour date, p_repas text, p_avis smallint) returns void language plpgsql security definer set search_path=public as $$
begin
  if not _ok(p_foyer) then return; end if;
  update menus set avis=nullif(p_avis,0) where foyer=p_foyer and jour=p_jour and repas=p_repas;
end $$;
revoke all on function menu_avis from public;
grant execute on function menu_avis to anon;
