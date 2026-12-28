-- Clankrieg: Tagesauftrag mit Flamme (Tage in Folge) und Clan-Aufgabe der Woche.
-- Ergänzt supabase-clankrieg.sql, das vorher gelaufen sein muss. Nur Zusätze: zwei Spalten, zwei Funktionen. Erneutes Ausführen schadet nicht.
alter table public.ck_spieler add column if not exists flamme int not null default 0;
alter table public.ck_spieler add column if not exists flamme_tag date;

-- Der Tagesauftrag ist geschafft: einmal am Tag (Berliner Zeit) wächst die Flamme und der Clan bekommt Punkte. Ein ausgelassener Tag setzt sie auf 1 zurück.
create or replace function public.ck_tag(p_name text, p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; s public.ck_spieler; d date := (now() at time zone 'Europe/Berlin')::date; f int; p int;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select * into s from public.ck_spieler where name = w.nm and clan is not null for update;
  if not found then return jsonb_build_object('err', 'fremd'); end if;
  if s.flamme_tag = d then return jsonb_build_object('ok', true, 'flamme', s.flamme, 'punkte', 0); end if;
  f := case when s.flamme_tag = d - 1 then s.flamme + 1 else 1 end; p := 5 + least(f, 10);
  update public.ck_spieler set flamme = f, flamme_tag = d, punkte = punkte + p where name = w.nm;
  return jsonb_build_object('ok', true, 'flamme', f, 'punkte', p);
end $$;

-- Die Clan-Aufgabe der Woche: Reviere holen, zum Wackeln bringen oder verteidigen, alle zusammen. Dazu die Flammen der Leute im Clan.
create or replace function public.ck_aufgabe(p_name text, p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare w record; s public.ck_spieler; r public.ck_stadt; d date := (now() at time zone 'Europe/Berlin')::date;
begin
  select * into w from public.ck_wer(p_name, p_pin);
  if w.st <> 'ok' then return jsonb_build_object('err', w.st); end if;
  select * into s from public.ck_spieler where name = w.nm and clan is not null;
  if not found then return jsonb_build_object('err', 'fremd'); end if;
  select * into r from public.ck_stadt where id = 1;
  return jsonb_build_object('ok', true, 'woche', public.ck_sek(r.woche), 'ziel', 5,
    'wer', coalesce((select jsonb_agg(jsonb_build_object('name', x.name, 'flamme', case when x.flamme_tag >= d - 1 then x.flamme else 0 end, 'heute', x.flamme_tag = d,
      'n', (select count(*) from public.ck_log l where l.wer = x.name and l.at >= r.woche and l.art in ('nimmt', 'wackelt', 'faellt', 'haelt'))) order by x.bei)
      from public.ck_spieler x where x.clan = s.clan), '[]'::jsonb));
end $$;

revoke all on function public.ck_tag(text, text), public.ck_aufgabe(text, text) from public;
grant execute on function public.ck_tag(text, text), public.ck_aufgabe(text, text) to anon, authenticated;
