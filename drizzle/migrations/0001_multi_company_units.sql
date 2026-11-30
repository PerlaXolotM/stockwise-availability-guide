ALTER TABLE public.companies ADD COLUMN id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE public.companies DROP CONSTRAINT companies_pkey;
ALTER TABLE public.companies ADD PRIMARY KEY (id);
CREATE INDEX companies_user_idx ON public.companies(user_id);
ALTER TABLE public.products ADD COLUMN company_id uuid REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.products ADD COLUMN unit text NOT NULL DEFAULT 'piezas';
UPDATE public.products p SET company_id = c.id FROM public.companies c WHERE c.user_id = p.user_id;
ALTER TABLE public.movements DROP CONSTRAINT movements_product_id_fkey;
ALTER TABLE public.movements ADD CONSTRAINT movements_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;