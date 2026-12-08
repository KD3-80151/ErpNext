ALTER TABLE "invoice_lines" ALTER COLUMN "purity" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "items" ALTER COLUMN "purity" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "old_gold_entries" ALTER COLUMN "purity" SET DATA TYPE text;--> statement-breakpoint
-- Only known purities: standard ones, or a gold percentage like "60%" / "58.5%".
ALTER TABLE "items" ADD CONSTRAINT items_purity_valid CHECK (
  purity IN ('24K','22K','18K','14K','999','925') OR (metal = 'gold' AND purity ~ '^[0-9]{1,2}(\.[0-9]{1,2})?%$')
);--> statement-breakpoint
ALTER TABLE "invoice_lines" ADD CONSTRAINT invoice_lines_purity_valid CHECK (
  purity IN ('24K','22K','18K','14K','999','925') OR (metal = 'gold' AND purity ~ '^[0-9]{1,2}(\.[0-9]{1,2})?%$')
);--> statement-breakpoint
ALTER TABLE "old_gold_entries" ADD CONSTRAINT old_gold_purity_valid CHECK (
  purity IN ('24K','22K','18K','14K','999','925') OR (metal = 'gold' AND purity ~ '^[0-9]{1,2}(\.[0-9]{1,2})?%$')
);--> statement-breakpoint
-- Silver rates are now per kg (they were per gram).
UPDATE "metal_rates" SET "rate_per_gram_paise" = "rate_per_gram_paise" * 1000 WHERE "metal" = 'silver';--> statement-breakpoint
UPDATE "old_gold_entries" SET "rate_per_gram_paise" = "rate_per_gram_paise" * 1000 WHERE "metal" = 'silver';--> statement-breakpoint
UPDATE "invoice_lines" SET "rate_per_gram_paise" = "rate_per_gram_paise" * 1000 WHERE "metal" = 'silver';
