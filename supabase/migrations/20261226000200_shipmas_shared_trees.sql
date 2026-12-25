-- A tree is private until its owner creates a link. Deleting the row turns the link off.
create table public.shipmas_trees (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  share_id text not null unique default left(replace(gen_random_uuid()::text, '-', ''), 12),
  name text not null default '' check (length(name) <= 20)
);

alter table public.shipmas_trees enable row level security;
revoke all on public.shipmas_trees from public, anon, authenticated;
grant select, delete, insert (name), update (name) on public.shipmas_trees to authenticated;

create policy "Manage own shared Shipmas tree" on public.shipmas_trees
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Everything a visitor with the link can see: the name, opened ornaments and project names.
create function public.shipmas_shared_tree(p_share_id text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', t.name, 'gifts', coalesce((
    select jsonb_agg(jsonb_build_object('run', g.run, 'ornament', g.ornament, 'project_name', s.project_name) order by g.run)
    from public.shipmas_gifts g
    join public.shipmas_submissions s on s.user_id = g.user_id and s.run = g.run
    where g.user_id = t.user_id and g.opened_at is not null
  ), '[]'::jsonb))
  from public.shipmas_trees t where t.share_id = p_share_id;
$$;

revoke execute on function public.shipmas_shared_tree(text) from public;
grant execute on function public.shipmas_shared_tree(text) to anon, authenticated;
