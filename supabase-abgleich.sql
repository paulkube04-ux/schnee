-- Abgleich der Spielstände zwischen Geräten. Einmal im SQL Editor ausführen (mehrfach schadet nicht), BEVOR die neue Spielversion live geht.
-- Neu: jeder Spielstand hat eine laufende Nummer (rev). Hochladen geht nur auf der Nummer, die das Gerät zuletzt gesehen hat,
-- ein veraltetes Gerät kann also nichts Neueres mehr überschreiben. Die Online-Version bekommt ihren eigenen Platz (Spalte online).
-- Bestehende Spielstände werden hier nicht angefasst.
alter table public.saves add column if not exists online jsonb not null default '{}'::jsonb;
alter table public.saves add column if not exists revs   jsonb not null default '{}'::jsonb;

-- p_slots: {"1": {"base": 4, "p": {…}, "bak": […]}, …}. Ohne "p" wird nur nachgefragt, "p": null löscht, base -1 = kennt den Server noch nicht.
-- Antwort je Platz: {rev, ok} angenommen · {rev} nichts Neues · {rev, p, bak} der Server hat etwas anderes
create or replace function public.schnee_sync(p_name text, p_pin text, p_ed text, p_slots jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare st text; r public.saves; store jsonb; slots jsonb; baks jsonb; rvs jsonb; res jsonb := '{}'; k text; inp jsonb; cur jsonb; rv int; base int; changed boolean := false; o jsonb; t timestamptz := now();
begin
  if p_ed is null or p_ed not in ('offline', 'online') or p_slots is null or jsonb_typeof(p_slots) <> 'object' then return jsonb_build_object('err', 'format'); end if;
  if octet_length(p_slots::text) > 200000 then return jsonb_build_object('err', 'zu_gross'); end if;
  st := public.schnee_check(p_name, p_pin);
  if st <> 'ok' then return jsonb_build_object('err', st); end if;
  select * into r from public.saves where lower(name) = lower(trim(p_name)) for update;          -- two devices at once: one after the other
  store := case when p_ed = 'online' then r.online else r.data end;
  slots := case when jsonb_typeof(store->'slots') = 'object' then store->'slots' else '{}'::jsonb end;
  baks  := case when jsonb_typeof(store->'bak') = 'object' then store->'bak' else '{}'::jsonb end;
  rvs   := coalesce(r.revs->p_ed, '{}'::jsonb);
  foreach k in array array['1', '2', '3'] loop
    inp := p_slots->k; rv := coalesce((rvs->>k)::int, 0);
    cur := case when jsonb_typeof(slots->k) = 'object' then slots->k end;
    base := case when jsonb_typeof(inp->'base') = 'number' then (inp->>'base')::numeric::int else -1 end;
    if base = rv and jsonb_typeof(inp->'p') in ('object', 'null') then
      rv := rv + 1; changed := true;
      slots := slots || jsonb_build_object(k, inp->'p'); rvs := rvs || jsonb_build_object(k, rv);
      if jsonb_typeof(inp->'bak') = 'array' then baks := baks || jsonb_build_object(k, inp->'bak'); end if;
      res := res || jsonb_build_object(k, jsonb_build_object('rev', rv, 'ok', true));
    elsif base <> rv then
      o := jsonb_build_object('rev', rv, 'p', cur, 'bak', baks->k);
      -- the online edition starts from the career of the normal game, as long as it has nothing of its own here
      if p_ed = 'online' and rv = 0 and jsonb_typeof(r.data->'slots'->k) = 'object' then o := o || jsonb_build_object('seed', r.data->'slots'->k); end if;
      res := res || jsonb_build_object(k, o);
    else
      res := res || jsonb_build_object(k, jsonb_build_object('rev', rv));
    end if;
  end loop;
  if changed then
    store := store || jsonb_build_object('v', 1, 'slots', slots, 'bak', baks);
    if octet_length(store::text) > 300000 then return jsonb_build_object('err', 'zu_gross'); end if;
    update public.saves set data = case when p_ed = 'offline' then store else data end, online = case when p_ed = 'online' then store else online end,
      revs = r.revs || jsonb_build_object(p_ed, rvs), updated_at = t where name = r.name;
  end if;
  return jsonb_build_object('ok', true, 'name', r.name, 'at', t, 'slots', res);
end $$;
revoke all on function public.schnee_sync(text, text, text, jsonb) from public;
grant execute on function public.schnee_sync(text, text, text, jsonb) to anon, authenticated;

-- Das alte Speichern (Seiten, die noch von vorher offen sind) ersetzt alles ungeprüft. Sobald ein Konto den Abgleich nutzt, wird es abgewiesen:
-- die alte Seite zeigt „keine Verbindung“, behält ihren Stand auf dem Gerät und gleicht ihn nach dem Neuladen richtig ab.
create or replace function public.schnee_save(p_name text, p_pin text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare st text; t timestamptz := now();
begin
  if octet_length(p_data::text) > 200000 then return jsonb_build_object('err', 'zu_gross'); end if;
  st := public.schnee_check(p_name, p_pin);
  if st <> 'ok' then return jsonb_build_object('err', st); end if;
  update public.saves set data = p_data, updated_at = t where lower(name) = lower(trim(p_name)) and not (revs ? 'offline');
  if not found then return jsonb_build_object('err', 'netz'); end if;
  return jsonb_build_object('ok', true, 'at', t);
end $$;
