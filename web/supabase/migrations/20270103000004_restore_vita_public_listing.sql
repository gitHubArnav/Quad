-- The VITA onboarding migration uses the canonical name without "(VITA)",
-- while the outreach-list migration only matched the display alias. Restore
-- the explicitly onboarded listing by its stable slug.
update public.clubs
set is_listed = true,
    updated_at = now()
where slug = 'volunteer-income-tax-assistance'
   or name in ('Volunteer Income Tax Assistance', 'Volunteer Income Tax Assistance (VITA)');
