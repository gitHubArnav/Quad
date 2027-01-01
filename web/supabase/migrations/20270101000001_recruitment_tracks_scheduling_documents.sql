-- Recruitment tracks share a single application with track-specific questions.
create table if not exists public.club_recruitment_tracks (
  id uuid primary key default gen_random_uuid(),
  club_id text not null,
  name text not null,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  unique (club_id, name)
);
alter table public.club_application_prompts add column if not exists track_id uuid references public.club_recruitment_tracks(id) on delete set null;
alter table public.club_applications add column if not exists track_ids uuid[] not null default '{}';
alter table public.club_applications add column if not exists portfolio_urls text[] not null default '{}';

create table if not exists public.club_interview_slots (
  id uuid primary key default gen_random_uuid(),
  club_id text not null,
  kind text not null check (kind in ('coffee_chat', 'interview')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  location text not null default '',
  public_notes text not null default '',
  bookable boolean not null default false,
  check (ends_at > starts_at)
);
create table if not exists public.club_interview_staffing (
  slot_id uuid primary key references public.club_interview_slots(id) on delete cascade,
  officer_ids uuid[] not null default '{}',
  notes text not null default ''
);
create table if not exists public.club_interview_bookings (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.club_applications(id) on delete cascade,
  kind text not null check (kind in ('coffee_chat', 'interview')),
  slot_id uuid unique references public.club_interview_slots(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (application_id, kind)
);
create table if not exists public.student_resume_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  storage_path text not null,
  content_type text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists student_resume_one_default on public.student_resume_documents(user_id) where is_default;

alter table public.club_recruitment_tracks enable row level security;
alter table public.club_interview_slots enable row level security;
alter table public.club_interview_staffing enable row level security;
alter table public.club_interview_bookings enable row level security;
alter table public.student_resume_documents enable row level security;

create policy "published tracks readable" on public.club_recruitment_tracks for select using (published);
create policy "club manages tracks" on public.club_recruitment_tracks for all to authenticated
  using (exists (select 1 from public.club_admins a where a.club_id::text = club_recruitment_tracks.club_id and a.user_id = auth.uid()))
  with check (exists (select 1 from public.club_admins a where a.club_id::text = club_recruitment_tracks.club_id and a.user_id = auth.uid()));
create policy "students read available interview slots" on public.club_interview_slots for select to authenticated
  using (bookable and exists (select 1 from public.club_applications a where a.club_id::text = club_interview_slots.club_id and a.user_id = auth.uid() and a.status = 'submitted')
    or exists (select 1 from public.club_interview_bookings b join public.club_applications a on a.id = b.application_id where b.slot_id = club_interview_slots.id and a.user_id = auth.uid()));
create policy "club manages interview slots" on public.club_interview_slots for all to authenticated
  using (exists (select 1 from public.club_admins a where a.club_id::text = club_interview_slots.club_id and a.user_id = auth.uid()))
  with check (exists (select 1 from public.club_admins a where a.club_id::text = club_interview_slots.club_id and a.user_id = auth.uid()));
create policy "club manages interview staffing" on public.club_interview_staffing for all to authenticated
  using (exists (select 1 from public.club_interview_slots s join public.club_admins a on a.club_id::text = s.club_id where s.id = club_interview_staffing.slot_id and a.user_id = auth.uid()))
  with check (exists (select 1 from public.club_interview_slots s join public.club_admins a on a.club_id::text = s.club_id where s.id = club_interview_staffing.slot_id and a.user_id = auth.uid()));
create policy "students read own bookings" on public.club_interview_bookings for select to authenticated
  using (exists (select 1 from public.club_applications a where a.id = application_id and a.user_id = auth.uid()));
create policy "students choose offered times" on public.club_interview_bookings for update to authenticated
  using (exists (select 1 from public.club_applications a where a.id = application_id and a.user_id = auth.uid() and a.status = 'submitted'))
  with check (exists (select 1 from public.club_applications a join public.club_interview_slots s on s.club_id = a.club_id::text
    where a.id = application_id and a.user_id = auth.uid() and a.status = 'submitted' and s.id = slot_id
      and s.kind = club_interview_bookings.kind and s.bookable and s.starts_at > now()));
create policy "club manages bookings" on public.club_interview_bookings for all to authenticated
  using (exists (select 1 from public.club_applications a join public.club_admins c on c.club_id::text = a.club_id::text where a.id = application_id and c.user_id = auth.uid()))
  with check (exists (select 1 from public.club_applications a join public.club_admins c on c.club_id::text = a.club_id::text where a.id = application_id and c.user_id = auth.uid()));
create policy "students manage own resume documents" on public.student_resume_documents for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('student-documents', 'student-documents', false, 10485760, array['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do nothing;
create policy "students manage own document files" on storage.objects for all to authenticated
  using (bucket_id = 'student-documents' and split_part(name, '/', 1) = auth.uid()::text)
  with check (bucket_id = 'student-documents' and split_part(name, '/', 1) = auth.uid()::text);
update storage.buckets set allowed_mime_types = array['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
where id = 'application-resumes';
grant select, insert, update, delete on public.club_recruitment_tracks, public.club_interview_slots, public.club_interview_staffing, public.club_interview_bookings, public.student_resume_documents to authenticated;
grant select on public.club_recruitment_tracks to anon;

-- Keep the student tracker in sync when a meeting is assigned or booked.
create or replace function public.sync_interview_booking_tracker()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meeting_time timestamptz;
  applicant_user uuid;
  applicant_club text;
begin
  if new.slot_id is null then return new; end if;
  select s.starts_at, a.user_id, a.club_id::text
    into meeting_time, applicant_user, applicant_club
    from public.club_interview_slots s
    join public.club_applications a on a.id = new.application_id
    where s.id = new.slot_id and s.club_id = a.club_id::text and s.kind = new.kind;
  if meeting_time is null then return new; end if;
  update public.tracker_entries
    set coffee_chat_at = case when new.kind = 'coffee_chat' then meeting_time else coffee_chat_at end,
        interview_at = case when new.kind = 'interview' then meeting_time else interview_at end
    where user_id = applicant_user and club_id::text = applicant_club;
  return new;
end;
$$;
drop trigger if exists sync_interview_booking_tracker on public.club_interview_bookings;
create trigger sync_interview_booking_tracker
  after insert or update of slot_id on public.club_interview_bookings
  for each row execute function public.sync_interview_booking_tracker();
