-- Shipmas 2026. One immutable entry per account and prompt.
create table public.shipmas_submissions (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  run smallint not null check (run between 1 and 5),
  project_url text not null check (
    length(project_url) <= 2048 and project_url ~ '^https?://[^/[:space:]]+[^[:space:]]*$'
  ),
  description text not null check (length(description) <= 280 and description ~ '[^[:space:]]'),
  submitted_at timestamptz not null default statement_timestamp(),
  primary key (user_id, run)
);

alter table public.shipmas_submissions enable row level security;
revoke all on public.shipmas_submissions from public, anon, authenticated;
grant select, insert (run, project_url, description) on public.shipmas_submissions to authenticated;

create policy "Read own Shipmas submissions" on public.shipmas_submissions
  for select to authenticated using (user_id = (select auth.uid()));

-- Use the database clock even if the browser's date is wrong.
create policy "Submit to the current Shipmas prompt" on public.shipmas_submissions
  for insert to authenticated with check (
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
