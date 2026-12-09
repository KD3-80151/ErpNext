ALTER TABLE public.expenses
  ADD CONSTRAINT expenses_amount_positive CHECK (amount_paise > 0),
  ADD CONSTRAINT expenses_category_valid CHECK (char_length(category) BETWEEN 1 AND 40);
--> statement-breakpoint
-- Expenses are owner-only (they are part of the owner's reports).
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "expenses: owner manages" ON public.expenses
  FOR ALL TO authenticated
  USING (shop_id = public.current_shop_id() AND public.is_owner())
  WITH CHECK (shop_id = public.current_shop_id() AND public.is_owner());
