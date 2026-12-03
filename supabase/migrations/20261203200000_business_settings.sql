-- General settings: the business profile (name, address, contact, logo).
-- Singleton row, same shape as loyalty_settings. Everyone signed in can read
-- it; only admins change it. The logo lives in the public "product-images"
-- bucket under business/ (admins already write there), which now also takes
-- SVG so a logo can be a vector file.

CREATE TABLE IF NOT EXISTS public.business_settings (
  id         INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  name       TEXT NOT NULL DEFAULT '',
  address    TEXT NOT NULL DEFAULT '',
  phone      TEXT NOT NULL DEFAULT '',
  email      TEXT NOT NULL DEFAULT '',
  website    TEXT NOT NULL DEFAULT '',
  logo_url   TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL
);

INSERT INTO public.business_settings (id, name, address)
VALUES (1, 'Machimoto', 'Ruko DelRey Biztown, Blok C2 No. 8, BSD, Tangerang Selatan, Banten')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "business settings read" ON public.business_settings;
CREATE POLICY "business settings read"
  ON public.business_settings FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "business settings admin update" ON public.business_settings;
CREATE POLICY "business settings admin update"
  ON public.business_settings FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

UPDATE storage.buckets
SET allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
WHERE id = 'product-images';
