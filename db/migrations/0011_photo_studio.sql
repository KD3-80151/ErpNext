-- Step 10: edited photos (background removed, 2000 x 2000) can be larger than 1 MB.
UPDATE storage.buckets SET file_size_limit = 3145728 WHERE id = 'item-photos';
--> statement-breakpoint
-- At most one main photo per item.
UPDATE public.item_images SET is_primary = false
WHERE id IN (
  SELECT id FROM (
    SELECT id, row_number() OVER (PARTITION BY item_id ORDER BY created_at DESC) AS rn
    FROM public.item_images WHERE is_primary
  ) t WHERE rn > 1
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS item_images_one_primary ON public.item_images (item_id) WHERE is_primary;
