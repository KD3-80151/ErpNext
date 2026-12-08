CREATE TYPE "public"."item_status" AS ENUM('in_stock', 'sold', 'reserved', 'on_approval');--> statement-breakpoint
CREATE TYPE "public"."making_type" AS ENUM('per_gram', 'percent', 'fixed');--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" uuid NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "categories_unique_name" UNIQUE("shop_id","name")
);
--> statement-breakpoint
CREATE TABLE "item_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"original_url" text NOT NULL,
	"processed_url" text,
	"is_primary" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" uuid NOT NULL,
	"tag_no" text NOT NULL,
	"name" text,
	"category_id" uuid NOT NULL,
	"metal" "metal_type" NOT NULL,
	"purity" "purity_type" NOT NULL,
	"gross_wt" numeric(10, 3) NOT NULL,
	"stone_wt" numeric(10, 3) DEFAULT '0' NOT NULL,
	"net_wt" numeric(10, 3) NOT NULL,
	"huid" text,
	"making_type" "making_type" NOT NULL,
	"making_value" integer DEFAULT 0 NOT NULL,
	"stone_charges_paise" integer DEFAULT 0 NOT NULL,
	"other_charges_paise" integer DEFAULT 0 NOT NULL,
	"status" "item_status" DEFAULT 'in_stock' NOT NULL,
	"supplier" text,
	"purchase_cost_paise" integer,
	"notes" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "items_unique_tag" UNIQUE("shop_id","tag_no")
);
--> statement-breakpoint
ALTER TABLE "shops" ADD COLUMN "tag_seq" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_images" ADD CONSTRAINT "item_images_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_images" ADD CONSTRAINT "item_images_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "item_images_item_idx" ON "item_images" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "items_shop_status_idx" ON "items" USING btree ("shop_id","status");