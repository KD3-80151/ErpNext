ALTER TABLE public.customers
  ADD CONSTRAINT customers_phone_valid CHECK (phone ~ '^[0-9]{10}$'),
  ADD CONSTRAINT customers_aadhaar_last4_only CHECK (aadhaar_last4 IS NULL OR aadhaar_last4 ~ '^[0-9]{4}$');
--> statement-breakpoint
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "customers: members can read" ON public.customers
  FOR SELECT TO authenticated USING (shop_id = public.current_shop_id());
--> statement-breakpoint
CREATE POLICY "customers: members can add" ON public.customers
  FOR INSERT TO authenticated WITH CHECK (shop_id = public.current_shop_id());
--> statement-breakpoint
CREATE POLICY "customers: members can edit" ON public.customers
  FOR UPDATE TO authenticated
  USING (shop_id = public.current_shop_id())
  WITH CHECK (shop_id = public.current_shop_id());
--> statement-breakpoint
CREATE POLICY "customers: owner can delete" ON public.customers
  FOR DELETE TO authenticated USING (shop_id = public.current_shop_id() AND public.is_owner());
