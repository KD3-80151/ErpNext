-- Sanity checks on weights and charges
ALTER TABLE public.items
  ADD CONSTRAINT items_weights_valid CHECK (
    gross_wt > 0 AND stone_wt >= 0 AND stone_wt < gross_wt AND net_wt = gross_wt - stone_wt
  ),
  ADD CONSTRAINT items_charges_valid CHECK (
    making_value >= 0 AND stone_charges_paise >= 0 AND other_charges_paise >= 0
    AND (purchase_cost_paise IS NULL OR purchase_cost_paise >= 0)
  );
--> statement-breakpoint

-- ---------- Default categories for every shop
CREATE OR REPLACE FUNCTION public.seed_default_categories()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.categories (shop_id, name)
  SELECT NEW.id, c FROM unnest(ARRAY['Ring','Chain','Necklace','Earring','Bangle','Bracelet','Pendant','Mangalsutra','Coin','Other']) AS c
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER on_shop_created_seed_categories
  AFTER INSERT ON public.shops
  FOR EACH ROW EXECUTE FUNCTION public.seed_default_categories();
--> statement-breakpoint
-- Shops that already exist
INSERT INTO public.categories (shop_id, name)
SELECT s.id, c FROM public.shops s
CROSS JOIN unnest(ARRAY['Ring','Chain','Necklace','Earring','Bangle','Bracelet','Pendant','Mangalsutra','Coin','Other']) AS c
ON CONFLICT DO NOTHING;
--> statement-breakpoint

-- ---------- RLS
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "categories: members can read" ON public.categories
  FOR SELECT TO authenticated USING (shop_id = public.current_shop_id());
--> statement-breakpoint
CREATE POLICY "categories: owner can manage" ON public.categories
  FOR ALL TO authenticated
  USING (shop_id = public.current_shop_id() AND public.is_owner())
  WITH CHECK (shop_id = public.current_shop_id() AND public.is_owner());
--> statement-breakpoint
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "items: members can read" ON public.items
  FOR SELECT TO authenticated USING (shop_id = public.current_shop_id());
--> statement-breakpoint
CREATE POLICY "items: members can add" ON public.items
  FOR INSERT TO authenticated WITH CHECK (shop_id = public.current_shop_id());
--> statement-breakpoint
CREATE POLICY "items: members can edit" ON public.items
  FOR UPDATE TO authenticated
  USING (shop_id = public.current_shop_id())
  WITH CHECK (shop_id = public.current_shop_id());
--> statement-breakpoint
CREATE POLICY "items: owner can delete" ON public.items
  FOR DELETE TO authenticated USING (shop_id = public.current_shop_id() AND public.is_owner());
--> statement-breakpoint
ALTER TABLE public.item_images ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "item_images: members can manage" ON public.item_images
  FOR ALL TO authenticated
  USING (shop_id = public.current_shop_id())
  WITH CHECK (shop_id = public.current_shop_id());
--> statement-breakpoint

-- ---------- Storage: item photos live under "<shop_id>/..."
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('item-photos', 'item-photos', true, 1048576, ARRAY['image/webp', 'image/jpeg'])
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
CREATE POLICY "item-photos: members can upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'item-photos' AND (storage.foldername(name))[1] = public.current_shop_id()::text);
--> statement-breakpoint
-- SELECT is needed for the delete call to find the file.
CREATE POLICY "item-photos: members can list own" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'item-photos' AND (storage.foldername(name))[1] = public.current_shop_id()::text);
--> statement-breakpoint
CREATE POLICY "item-photos: members can delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'item-photos' AND (storage.foldername(name))[1] = public.current_shop_id()::text);
--> statement-breakpoint
-- Same fix for logos: without SELECT, deleting the old logo file silently does nothing.
CREATE POLICY "shop-assets: owner can list own" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'shop-assets' AND (storage.foldername(name))[1] = public.current_shop_id()::text);
