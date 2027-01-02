-- Application availability is managed by the Quad team, not club officers.
-- Keep the override column for Quad-controlled availability decisions while
-- removing the club-officer RPC that changed it.
drop function if exists public.set_club_application_open_override(text, boolean);
