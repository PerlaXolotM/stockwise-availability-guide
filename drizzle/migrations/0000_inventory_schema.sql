CREATE TABLE public.companies (
  user_id uuid PRIMARY KEY,
  company text NOT NULL,
  sector text NOT NULL,
  size text NOT NULL DEFAULT 'pequeña',
  branches int NOT NULL DEFAULT 1,
  online boolean NOT NULL DEFAULT false,
  manufactures boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.companies TO authenticated;
GRANT ALL ON public.companies TO service_role;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own company" ON public.companies FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  sku text NOT NULL, name text NOT NULL, category text NOT NULL DEFAULT '', branch text NOT NULL DEFAULT 'Almacén principal',
  stock int NOT NULL DEFAULT 0 CHECK (stock >= 0), min int NOT NULL DEFAULT 0, max int NOT NULL DEFAULT 0,
  cost numeric NOT NULL DEFAULT 0, price numeric NOT NULL DEFAULT 0, daily_sales numeric NOT NULL DEFAULT 0,
  lead_time_days int NOT NULL DEFAULT 1, online boolean NOT NULL DEFAULT false, stage text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own products" ON public.products FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE INDEX ON public.products(user_id);

CREATE TABLE public.movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('entrada','salida')),
  qty int NOT NULL CHECK (qty > 0),
  note text NOT NULL DEFAULT '',
  date timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.movements TO authenticated;
GRANT ALL ON public.movements TO service_role;
ALTER TABLE public.movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own movements read" ON public.movements FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own movements delete" ON public.movements FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE INDEX ON public.movements(user_id, date DESC);

-- Registers a movement and updates stock atomically; only for the caller's own products.
CREATE OR REPLACE FUNCTION public.register_movement(_product_id uuid, _type text, _qty int, _note text)
RETURNS int LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE new_stock int;
BEGIN
  IF _qty <= 0 THEN RAISE EXCEPTION 'La cantidad debe ser mayor a cero'; END IF;
  UPDATE products SET stock = stock + CASE WHEN _type = 'entrada' THEN _qty ELSE -_qty END
   WHERE id = _product_id AND user_id = auth.uid()
     AND (_type = 'entrada' OR stock >= _qty)
  RETURNING stock INTO new_stock;
  IF new_stock IS NULL THEN RAISE EXCEPTION 'No hay existencias suficientes'; END IF;
  INSERT INTO movements(user_id, product_id, type, qty, note) VALUES (auth.uid(), _product_id, _type, _qty, _note);
  RETURN new_stock;
END $$;
CREATE POLICY "own movements insert" ON public.movements FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
REVOKE EXECUTE ON FUNCTION public.register_movement FROM anon, public;
GRANT EXECUTE ON FUNCTION public.register_movement TO authenticated;