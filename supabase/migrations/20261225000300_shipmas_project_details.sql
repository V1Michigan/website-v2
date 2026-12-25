-- Preserve old links without requiring a URL for future submissions.
alter table public.shipmas_submissions
  alter column project_url drop not null,
  add column project_name text,
  add column posted_in_building boolean;

-- Enforce the new questions on every insert and edit without inventing
-- a project name or Slack confirmation for existing submissions.
alter table public.shipmas_submissions
  add constraint shipmas_project_name_required check (
    project_name is not null and length(project_name) <= 120 and project_name ~ '[^[:space:]]'
  ) not valid,
  add constraint shipmas_building_required check (posted_in_building is true) not valid;

revoke insert (project_url), update (project_url) on public.shipmas_submissions from authenticated;
grant insert (project_name, posted_in_building), update (project_name, posted_in_building)
  on public.shipmas_submissions to authenticated;
