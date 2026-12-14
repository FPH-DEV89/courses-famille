-- T7: abonnements Web Push (un par appareil). L'envoi est fait par l'Edge Function `push` avec la cle service.
create table if not exists push_abos(foyer text not null, par text not null, endpoint text not null, abo jsonb not null, primary key(foyer, endpoint));
alter table push_abos enable row level security;
create or replace function push_abonner(p_foyer text, p_par text, p_abo jsonb) returns void language plpgsql security definer set search_path=public as $$
begin
  if not _ok(p_foyer) or length(trim(coalesce(p_par,'')))=0 or coalesce(p_abo->>'endpoint','')='' or p_abo->>'endpoint' not like 'https://%' then return; end if;
  insert into push_abos(foyer,par,endpoint,abo) values(p_foyer,left(trim(p_par),30),p_abo->>'endpoint',p_abo)
  on conflict(foyer,endpoint) do update set par=excluded.par, abo=excluded.abo;
end $$;
revoke all on function push_abonner from public;
grant execute on function push_abonner to anon;
