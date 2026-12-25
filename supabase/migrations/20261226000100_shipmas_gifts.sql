-- One gift, holding one ornament, for each submission. Gifts are claimed after
-- submitting, so nothing here can block a submission.
create table public.shipmas_gifts (
  user_id uuid not null,
  run smallint not null,
  ornament text not null,
  opened_at timestamptz,
  primary key (user_id, run),
  foreign key (user_id, run) references public.shipmas_submissions (user_id, run) on delete cascade
);

alter table public.shipmas_gifts enable row level security;
revoke all on public.shipmas_gifts from public, anon, authenticated;

-- Wraps a gift for any submission that lacks one, then returns the caller's gifts.
-- The ornament is rolled here so it can't be chosen, and editing a submission
-- keeps the same gift. Keep these names in step with KINDS in app/shipmas/data.js.
create function public.shipmas_claim_gifts()
returns table (run smallint, ornament text, opened_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  unclaimed smallint;
  roll double precision;
  tier text[];
begin
  for unclaimed in
    select s.run from public.shipmas_submissions s
    where s.user_id = me and not exists (
      select 1 from public.shipmas_gifts g where g.user_id = me and g.run = s.run
    )
    order by s.run
  loop
    roll := random();
    tier := case
      when roll < 0.15 then array['pickle', 'rocket', 'upside', 'drone', 'santav1', 'jug', 'helmet', 'wolverine']
      when roll < 0.50 then array['mitten', 'mic', 'lanyard', 'oneshot', 'sniped', 'tee', 'squirrel', 'cube', 'belltower']
      else array['bauble', 'snowflake', 'candycane', 'pizza', 'gobauble', 'bluebook']
    end;
    -- Every tier holds more than five ornaments, so skipping repeats never runs out.
    insert into public.shipmas_gifts (user_id, run, ornament)
      select me, unclaimed, kind from unnest(tier) kind
      where not exists (
        select 1 from public.shipmas_gifts g where g.user_id = me and g.ornament = kind
      )
      order by random() limit 1
      on conflict do nothing;
  end loop;

  return query
    select g.run, g.ornament, g.opened_at from public.shipmas_gifts g
    where g.user_id = me order by g.run;
end;
$$;

create function public.shipmas_open_gift(p_run smallint)
returns void language sql security definer set search_path = '' as $$
  update public.shipmas_gifts set opened_at = statement_timestamp()
  where user_id = auth.uid() and run = p_run and opened_at is null;
$$;

revoke execute on function public.shipmas_claim_gifts(), public.shipmas_open_gift(smallint) from public, anon;
grant execute on function public.shipmas_claim_gifts(), public.shipmas_open_gift(smallint) to authenticated;
