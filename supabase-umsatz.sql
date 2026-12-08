-- Bestenliste: neuer Reiter „Umsatz gesamt“. Einmal im SQL Editor ausführen.
create or replace function public.schnee_top(p_by text default 'xp')
returns jsonb language sql stable security definer set search_path = public as $$
  with s as (
    select a.name, v,
      case p_by when 'best' then schnee_num(v->'best') when 'eur' then schnee_num(v->'life'->'eur') when 'ums' then schnee_num(v->'life'->'ums') else schnee_num(v->'xp') end as m
    from public.saves a,
      jsonb_each(case when jsonb_typeof(a.data->'slots') = 'object' then a.data->'slots' else '{}'::jsonb end) e(k, v)
    where jsonb_typeof(v) = 'object'
  ), b as (
    select distinct on (name) name, m, schnee_num(v->'xp') as xp, schnee_num(v->'night') as night, schnee_num(v->'best') as best, schnee_num(v->'life'->'eur') as eur, schnee_num(v->'life'->'ums') as ums
    from s order by name, m desc
  )
  select coalesce(jsonb_agg(to_jsonb(t) - 'm' order by t.m desc, t.name), '[]'::jsonb)
  from (select * from b where m > 0 order by m desc, name limit 10) t
$$;
