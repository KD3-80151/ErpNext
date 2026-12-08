-- Billing: sanity checks + Row Level Security.
-- The app saves bills through the server (Drizzle), which checks the shop and the role first.
-- These policies are a second line of defence for anyone using the Supabase API directly.

ALTER TABLE public.invoices
  ADD CONSTRAINT invoices_estimate_fk FOREIGN KEY (estimate_id) REFERENCES public.invoices(id) ON DELETE SET NULL,
  ADD CONSTRAINT invoices_amounts_valid CHECK (
    subtotal_paise >= 0 AND discount_paise >= 0 AND discount_paise <= subtotal_paise
    AND taxable_paise = subtotal_paise - discount_paise
    AND cgst_paise >= 0 AND sgst_paise >= 0 AND igst_paise >= 0
    AND invoice_total_paise = taxable_paise + cgst_paise + sgst_paise + igst_paise
    AND old_gold_paise >= 0 AND total_paise >= 0
    AND total_paise = invoice_total_paise - old_gold_paise + round_off_paise
    AND paid_paise >= 0 AND balance_paise >= 0 AND paid_paise + balance_paise = total_paise
  ),
  ADD CONSTRAINT invoices_estimate_has_no_gst CHECK (type = 'tax_invoice' OR gst_bp = 0);
--> statement-breakpoint
ALTER TABLE public.invoice_lines
  ADD CONSTRAINT invoice_lines_amounts_valid CHECK (
    net_wt > 0 AND gross_wt >= net_wt AND rate_per_gram_paise >= 0
    AND metal_value_paise >= 0 AND making_paise >= 0 AND stone_paise >= 0 AND other_paise >= 0
    AND line_total_paise = metal_value_paise + making_paise + stone_paise + other_paise
  );
--> statement-breakpoint
ALTER TABLE public.old_gold_entries
  ADD CONSTRAINT old_gold_valid CHECK (
    gross_wt > 0 AND less_bp BETWEEN 0 AND 10000 AND net_wt >= 0 AND net_wt <= gross_wt
    AND rate_per_gram_paise >= 0 AND value_paise >= 0
  );
--> statement-breakpoint
ALTER TABLE public.payments ADD CONSTRAINT payments_amount_positive CHECK (amount_paise > 0);
--> statement-breakpoint

-- ---------- invoices: everyone in the shop can read and create; only the owner can change (cancel).
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "invoices: members can read" ON public.invoices
  FOR SELECT TO authenticated USING (shop_id = public.current_shop_id());
--> statement-breakpoint
CREATE POLICY "invoices: members can add" ON public.invoices
  FOR INSERT TO authenticated WITH CHECK (shop_id = public.current_shop_id());
--> statement-breakpoint
CREATE POLICY "invoices: owner can update" ON public.invoices
  FOR UPDATE TO authenticated
  USING (shop_id = public.current_shop_id() AND public.is_owner())
  WITH CHECK (shop_id = public.current_shop_id() AND public.is_owner());
--> statement-breakpoint

ALTER TABLE public.invoice_lines ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "invoice_lines: members can read" ON public.invoice_lines
  FOR SELECT TO authenticated USING (shop_id = public.current_shop_id());
--> statement-breakpoint
CREATE POLICY "invoice_lines: members can add" ON public.invoice_lines
  FOR INSERT TO authenticated WITH CHECK (shop_id = public.current_shop_id());
--> statement-breakpoint

ALTER TABLE public.old_gold_entries ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "old_gold: members can read" ON public.old_gold_entries
  FOR SELECT TO authenticated USING (shop_id = public.current_shop_id());
--> statement-breakpoint
CREATE POLICY "old_gold: members can add" ON public.old_gold_entries
  FOR INSERT TO authenticated WITH CHECK (shop_id = public.current_shop_id());
--> statement-breakpoint

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "payments: members can read" ON public.payments
  FOR SELECT TO authenticated USING (shop_id = public.current_shop_id());
--> statement-breakpoint
CREATE POLICY "payments: members can add" ON public.payments
  FOR INSERT TO authenticated WITH CHECK (shop_id = public.current_shop_id());
--> statement-breakpoint

-- Bill number counters: server only, so no policies (RLS on = no API access).
ALTER TABLE public.invoice_counters ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

-- Audit log: owner can read; written by the server.
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "audit_log: owner can read" ON public.audit_log
  FOR SELECT TO authenticated USING (shop_id = public.current_shop_id() AND public.is_owner());
