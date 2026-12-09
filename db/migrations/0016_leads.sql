CREATE TABLE "leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"shop_name" text NOT NULL,
	"phone" text NOT NULL,
	"city" text,
	"plan" text,
	"message" text,
	"status" text DEFAULT 'new' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "leads_created_idx" ON "leads" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "leads_phone_idx" ON "leads" USING btree ("phone");--> statement-breakpoint
ALTER TABLE "leads"
  ADD CONSTRAINT leads_phone_valid CHECK (phone ~ '^[0-9]{10}$'),
  ADD CONSTRAINT leads_status_valid CHECK (status IN ('new', 'contacted', 'closed')),
  ADD CONSTRAINT leads_lengths CHECK (char_length(name) <= 80 AND char_length(shop_name) <= 100 AND char_length(coalesce(message, '')) <= 600);
--> statement-breakpoint
-- Written and read only through the server; no access through the public API.
ALTER TABLE "leads" ENABLE ROW LEVEL SECURITY;
