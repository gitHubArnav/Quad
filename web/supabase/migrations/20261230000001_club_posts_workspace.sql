alter table public.club_posts
  add column if not exists status text not null default 'draft',
  add column if not exists is_featured boolean not null default false,
  add column if not exists expires_at timestamptz,
  add column if not exists event_at timestamptz;

update public.club_posts
set status = case when is_published then 'published' else 'draft' end
where status = 'draft' and is_published;

alter table public.club_posts
  drop constraint if exists club_posts_status_check,
  add constraint club_posts_status_check check (status in ('draft', 'published')),
  drop constraint if exists club_posts_title_length_check,
  add constraint club_posts_title_length_check check (char_length(title) between 1 and 80) not valid,
  drop constraint if exists club_posts_body_length_check,
  add constraint club_posts_body_length_check check (char_length(body) between 1 and 500) not valid;

create unique index if not exists club_posts_one_featured_per_club_idx
  on public.club_posts (club_id)
  where is_featured and status = 'published' and is_published;

create index if not exists club_posts_student_feed_idx
  on public.club_posts (published_at desc)
  where status = 'published' and is_published;

drop policy if exists "Published club posts are public" on public.club_posts;
drop policy if exists "Admins manage club posts" on public.club_posts;
drop policy if exists "Assigned officers manage club posts" on public.club_posts;
drop policy if exists "Connected students read published posts" on public.club_posts;

create policy "Assigned officers manage club posts"
  on public.club_posts for all to authenticated
  using (
    exists (
      select 1 from public.club_admins a
      where a.club_id::text = club_posts.club_id and a.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.club_admins a
      where a.club_id::text = club_posts.club_id and a.user_id = auth.uid()
    )
  );

create policy "Connected students read published posts"
  on public.club_posts for select to authenticated
  using (
    status = 'published'
    and is_published
    and (expires_at is null or expires_at > now())
    and (
      exists (
        select 1 from public.club_admins a
        where a.club_id::text = club_posts.club_id and a.user_id = auth.uid()
      )
      or exists (
        select 1 from public.tracker_entries t
        where t.club_id::text = club_posts.club_id and t.user_id = auth.uid()
      )
      or exists (
        select 1 from public.club_applications ca
        where ca.club_id::text = club_posts.club_id
          and ca.user_id = auth.uid()
          and ca.status = 'submitted'
      )
    )
  );
