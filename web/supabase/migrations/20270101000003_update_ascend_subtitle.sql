-- Update Ascend's public profile summary.
update public.clubs
set short_description = 'An entrepreneurship and business leadership community helping students build skills and connect with mentors.',
    updated_at = now()
where slug = 'ascend-at-ucla';
