-- Paddock - base communautaire (Supabase). À coller une fois dans « SQL Editor ».
-- Pas encore branchée à l'application. Règles d'accès testées en local avec des substituts de Supabase.

create table public.profils (
  id uuid primary key references auth.users(id) on delete cascade,
  pseudo text not null unique check (pseudo ~ '^[[:alnum:]_ .-]{3,24}$'),
  formule text not null default 'gratuit' check (formule in ('gratuit','soutien')),
  cree_le timestamptz not null default now()
);

-- Seuls les spots publiés arrivent ici. Les originaux restent dans le Drive de chacun.
create table public.spots (
  id uuid primary key default gen_random_uuid(),
  auteur uuid not null default auth.uid() references public.profils(id) on delete cascade,
  marque text not null check (char_length(marque) between 1 and 40),
  modele text not null check (char_length(modele) between 1 and 60),
  rarete smallint not null check (rarete between 0 and 4),
  points int generated always as ((array[10,25,60,150,400])[rarete + 1]) stored,
  zone_lat numeric(4,2) check (zone_lat between -90 and 90),   -- arrondi à environ 1 km par le type
  zone_lng numeric(5,2) check (zone_lng between -180 and 180),
  vignette text check (vignette like auteur::text || '/%'),
  masque boolean not null default false,
  cree_le timestamptz not null default now()
);
create index on public.spots (cree_le desc);
create index on public.spots (auteur, cree_le desc);

create table public.suivis (
  qui uuid not null default auth.uid() references public.profils(id) on delete cascade,
  suit uuid not null references public.profils(id) on delete cascade,
  primary key (qui, suit), check (qui <> suit)
);
create table public.blocages (
  qui uuid not null default auth.uid() references public.profils(id) on delete cascade,
  bloque uuid not null references public.profils(id) on delete cascade,
  primary key (qui, bloque), check (qui <> bloque)
);
create table public.signalements (
  spot uuid not null references public.spots(id) on delete cascade,
  par uuid not null default auth.uid() references public.profils(id) on delete cascade,
  motif text not null check (motif in ('plaque','visage','hors_sujet','triche','autre')),
  cree_le timestamptz not null default now(),
  primary key (spot, par)
);
create table public.scans (
  auteur uuid not null references public.profils(id) on delete cascade,
  jour date not null,
  n int not null default 0,
  primary key (auteur, jour)
);

-- Un blocage vaut dans les deux sens.
create function public.bloque_avec(autre uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from blocages where (qui = auth.uid() and bloque = autre) or (qui = autre and bloque = auth.uid())) $$;

alter table public.profils enable row level security;
alter table public.spots enable row level security;
alter table public.suivis enable row level security;
alter table public.blocages enable row level security;
alter table public.signalements enable row level security;
alter table public.scans enable row level security;

-- Droits : tout retirer, puis donner le strict nécessaire. Rien n'est lisible sans compte.
revoke all on public.profils, public.spots, public.suivis, public.blocages, public.signalements, public.scans from anon, authenticated;
grant select on public.profils, public.spots, public.suivis, public.blocages, public.scans to authenticated;
grant insert (id, pseudo), update (pseudo) on public.profils to authenticated;   -- la formule ne se change pas depuis l'appli
grant insert (marque, modele, rarete, zone_lat, zone_lng, vignette), delete on public.spots to authenticated;  -- ni date ni points
grant insert (suit), delete on public.suivis to authenticated;
grant insert (bloque), delete on public.blocages to authenticated;
grant insert (spot, motif) on public.signalements to authenticated;

create policy lire on public.profils for select to authenticated using (not bloque_avec(id));
create policy creer on public.profils for insert to authenticated with check (id = auth.uid());
create policy changer on public.profils for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy lire on public.spots for select to authenticated using (auteur = auth.uid() or (not masque and not bloque_avec(auteur)));
create policy creer on public.spots for insert to authenticated with check (auteur = auth.uid());
create policy retirer on public.spots for delete to authenticated using (auteur = auth.uid());
create policy miens on public.suivis for all to authenticated using (qui = auth.uid()) with check (qui = auth.uid() and not bloque_avec(suit));
create policy miens on public.blocages for all to authenticated using (qui = auth.uid()) with check (qui = auth.uid());
create policy signaler on public.signalements for insert to authenticated with check (par = auth.uid());
create policy miens on public.scans for select to authenticated using (auteur = auth.uid());

-- Anti-abus : 30 publications par jour, photo masquée après 3 signalements.
create function public.limiter_publications() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.auteur::text));
  if (select count(*) from spots where auteur = new.auteur and cree_le > now() - interval '24 hours') >= 30 then
    raise exception 'Limite de 30 publications par jour atteinte';
  end if;
  return new;
end $$;
create trigger limite before insert on public.spots for each row execute function public.limiter_publications();

create function public.masquer_signale() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from signalements where spot = new.spot) >= 3 then update spots set masque = true where id = new.spot; end if;
  return new;
end $$;
create trigger masquage after insert on public.signalements for each row execute function public.masquer_signale();

-- Duel du jour : les 5 meilleurs spots de la journée (heure de Paris, datée par le serveur). Aucune formule n'y change rien.
create view public.duel_du_jour with (security_invoker = true) as
  select auteur, sum(points)::int as score, count(*)::int as comptes from (
    select auteur, points, row_number() over (partition by auteur order by points desc, cree_le) as n
    from public.spots where (cree_le at time zone 'Europe/Paris')::date = (now() at time zone 'Europe/Paris')::date
  ) t where n <= 5 group by auteur;
revoke all on public.duel_du_jour from anon, authenticated;
grant select on public.duel_du_jour to authenticated;

-- Quota IA : 5 par jour (30 avec la formule soutien, plus tard). N'a d'effet que si l'IA passe par le serveur.
create function public.prendre_scan() returns boolean language plpgsql security definer set search_path = public as $$
declare maxi int; j date := (now() at time zone 'Europe/Paris')::date;
begin
  select case formule when 'soutien' then 30 else 5 end into maxi from profils where id = auth.uid();
  if maxi is null then return false; end if;
  insert into scans (auteur, jour, n) values (auth.uid(), j, 1)
    on conflict (auteur, jour) do update set n = scans.n + 1 where scans.n < maxi;
  return found;
end $$;

-- Effacement du compte et de tout ce qui lui est lié (les vignettes sont à supprimer par l'appli avant).
create function public.supprimer_mon_compte() returns void language sql security definer set search_path = public as
$$ delete from auth.users where id = auth.uid() $$;

revoke execute on function public.prendre_scan(), public.supprimer_mon_compte(), public.bloque_avec(uuid) from public, anon;
grant execute on function public.prendre_scan(), public.supprimer_mon_compte(), public.bloque_avec(uuid) to authenticated;

-- Vignettes : seau privé, 200 Ko maximum, chacun n'écrit que dans son dossier.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('vignettes', 'vignettes', false, 204800, array['image/webp','image/jpeg']) on conflict (id) do nothing;
create policy vignettes_ecrire on storage.objects for insert to authenticated
  with check (bucket_id = 'vignettes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy vignettes_retirer on storage.objects for delete to authenticated
  using (bucket_id = 'vignettes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy vignettes_lire on storage.objects for select to authenticated
  using (bucket_id = 'vignettes' and ((storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.spots s where s.vignette = storage.objects.name)));
