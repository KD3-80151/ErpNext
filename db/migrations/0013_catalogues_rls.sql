ALTER TABLE public.catalogues
  ADD CONSTRAINT catalogues_slug_valid CHECK (slug ~ '^[A-Za-z0-9]{12,40}$'),
  ADD CONSTRAINT catalogues_title_valid CHECK (char_length(title) BETWEEN 1 AND 100);
--> statement-breakpoint
-- Staff and owner manage their shop's catalogues. The public page reads through the server,
-- which only shows unexpired catalogues and in-stock items, so there is no public policy here.
ALTER TABLE public.catalogues ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "catalogues: members manage" ON public.catalogues
  FOR ALL TO authenticated
  USING (shop_id = public.current_shop_id())
  WITH CHECK (shop_id = public.current_shop_id());
--> statement-breakpoint
ALTER TABLE public.catalogue_items ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "catalogue_items: members manage" ON public.catalogue_items
  FOR ALL TO authenticated
  USING (shop_id = public.current_shop_id())
  WITH CHECK (shop_id = public.current_shop_id());
