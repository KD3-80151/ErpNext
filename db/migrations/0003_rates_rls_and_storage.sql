-- Sanity checks
ALTER TABLE public.metal_rates
  ADD CONSTRAINT metal_rates_rate_positive CHECK (rate_per_gram_paise > 0);
--> statement-breakpoint
ALTER TABLE public.shops
  ADD CONSTRAINT shops_gst_percent_range CHECK (gst_percent >= 0 AND gst_percent <= 100);
--> statement-breakpoint

-- ---------- RLS: metal_rates (everyone in the shop reads; only the owner writes)
ALTER TABLE public.metal_rates ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "metal_rates: members can read" ON public.metal_rates
  FOR SELECT TO authenticated
  USING (shop_id = public.current_shop_id());
--> statement-breakpoint
CREATE POLICY "metal_rates: owner can insert" ON public.metal_rates
  FOR INSERT TO authenticated
  WITH CHECK (shop_id = public.current_shop_id() AND public.is_owner());
--> statement-breakpoint
CREATE POLICY "metal_rates: owner can update" ON public.metal_rates
  FOR UPDATE TO authenticated
  USING (shop_id = public.current_shop_id() AND public.is_owner())
  WITH CHECK (shop_id = public.current_shop_id() AND public.is_owner());
--> statement-breakpoint
CREATE POLICY "metal_rates: owner can delete" ON public.metal_rates
  FOR DELETE TO authenticated
  USING (shop_id = public.current_shop_id() AND public.is_owner());
--> statement-breakpoint

-- ---------- Storage: public bucket for shop logos (files live under "<shop_id>/...")
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('shop-assets', 'shop-assets', true, 2097152, ARRAY['image/webp', 'image/png', 'image/jpeg'])
ON CONFLICT (id) DO NOTHING;
--> statement-breakpoint
-- Anyone can view (the bucket is public); only the owner of that shop can change files in their own folder.
CREATE POLICY "shop-assets: owner can upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'shop-assets'
    AND (storage.foldername(name))[1] = public.current_shop_id()::text
    AND public.is_owner()
  );
--> statement-breakpoint
CREATE POLICY "shop-assets: owner can update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'shop-assets'
    AND (storage.foldername(name))[1] = public.current_shop_id()::text
    AND public.is_owner()
  );
--> statement-breakpoint
CREATE POLICY "shop-assets: owner can delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'shop-assets'
    AND (storage.foldername(name))[1] = public.current_shop_id()::text
    AND public.is_owner()
  );
