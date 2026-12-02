-- Only Super admin (admin) and Crew are default roles; every other role is the
-- café's own (custom): editable and deletable once nobody holds it.
UPDATE public.roles SET is_system = (name IN ('admin', 'crew'));
