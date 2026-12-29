-- Hide the obsolete directory entry named Cyber without cascading into any
-- user-owned saves, tracker entries, applications, or calendar data.
update public.clubs
set is_listed = false
where name = 'Cyber';
