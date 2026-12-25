-- PostgREST includes run in the update list on conflict. Both the old and
-- new row must belong to the caller and match today's single open run.
grant update (run, project_url, description) on public.shipmas_submissions to authenticated;

create policy "Replace own open Shipmas submission" on public.shipmas_submissions
  for update to authenticated using (
    user_id = (select auth.uid()) and
    run = case (statement_timestamp() at time zone 'America/Detroit')::date
      when date '2026-12-25' then 1
      when date '2026-12-26' then 1
      when date '2026-12-27' then 2
      when date '2026-12-28' then 3
      when date '2026-12-29' then 4
      when date '2026-12-30' then 5
    end
  );

create function public.shipmas_stamp_submission()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.submitted_at := statement_timestamp();
  return new;
end;
$$;

create trigger shipmas_stamp_submission
before update on public.shipmas_submissions
for each row execute function public.shipmas_stamp_submission();
