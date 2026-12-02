-- Back-office access is a property of the ROLE, not of each user.
-- Crew-app access needs no flag: every active crew can use the crew app.
-- (profiles.access_backoffice / access_crew are kept but no longer read.)
ALTER TABLE public.roles
  ADD COLUMN IF NOT EXISTS access_backoffice boolean NOT NULL DEFAULT false;

-- Same split the per-user flags started from (20260816130000): every role but
-- `crew` worked in the back office.
UPDATE public.roles SET access_backoffice = (name <> 'crew');
