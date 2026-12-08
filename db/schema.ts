import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { authUsers } from "drizzle-orm/supabase";

export const userRole = pgEnum("user_role", ["owner", "staff"]);

export const shops = pgTable("shops", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  address: text("address"),
  phone: text("phone"),
  gstin: text("gstin"),
  state: text("state"),
  logoUrl: text("logo_url"),
  invoicePrefix: text("invoice_prefix").notNull().default("INV"),
  // GST % on jewellery (default 3). Returned as a string by Postgres numeric.
  gstPercent: numeric("gst_percent", { precision: 5, scale: 2 }).notNull().default("3.00"),
  settings: jsonb("settings").notNull().default({}),
  // Last used stock tag number; incremented when an item is added.
  tagSeq: integer("tag_seq").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const profiles = pgTable("profiles", {
  // Same id as the Supabase auth user.
  id: uuid("id")
    .primaryKey()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  shopId: uuid("shop_id")
    .notNull()
    .references(() => shops.id, { onDelete: "cascade" }),
  fullName: text("full_name"),
  role: userRole("role").notNull().default("staff"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const metalType = pgEnum("metal_type", ["gold", "silver", "platinum"]);
export const purityType = pgEnum("purity_type", ["24K", "22K", "18K", "14K", "999", "925"]);

// One row per shop / date / metal / purity. Rate is in paise per gram.
export const metalRates = pgTable(
  "metal_rates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    metal: metalType("metal").notNull(),
    purity: purityType("purity").notNull(),
    ratePerGramPaise: integer("rate_per_gram_paise").notNull(),
    createdBy: uuid("created_by").references(() => authUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("metal_rates_unique_per_day").on(t.shopId, t.date, t.metal, t.purity)],
);

export const makingType = pgEnum("making_type", ["per_gram", "percent", "fixed"]);
export const itemStatus = pgEnum("item_status", ["in_stock", "sold", "reserved", "on_approval"]);

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
  },
  (t) => [unique("categories_unique_name").on(t.shopId, t.name)],
);

// Weights are grams with 3 decimals (returned as strings). Money is integer paise.
const weight = (name: string) => numeric(name, { precision: 10, scale: 3 }).notNull();

export const items = pgTable(
  "items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    tagNo: text("tag_no").notNull(),
    name: text("name"),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id),
    metal: metalType("metal").notNull(),
    purity: purityType("purity").notNull(),
    grossWt: weight("gross_wt"),
    stoneWt: weight("stone_wt").default("0"),
    netWt: weight("net_wt"),
    huid: text("huid"),
    makingType: makingType("making_type").notNull(),
    // per_gram / fixed: paise. percent: percent x 100 (12.5% = 1250).
    makingValue: integer("making_value").notNull().default(0),
    stoneChargesPaise: integer("stone_charges_paise").notNull().default(0),
    otherChargesPaise: integer("other_charges_paise").notNull().default(0),
    status: itemStatus("status").notNull().default("in_stock"),
    supplier: text("supplier"),
    purchaseCostPaise: integer("purchase_cost_paise"),
    notes: text("notes"),
    createdBy: uuid("created_by").references(() => authUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("items_unique_tag").on(t.shopId, t.tagNo),
    index("items_shop_status_idx").on(t.shopId, t.status),
  ],
);

export const itemImages = pgTable(
  "item_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    originalUrl: text("original_url").notNull(),
    processedUrl: text("processed_url"),
    isPrimary: boolean("is_primary").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("item_images_item_idx").on(t.itemId)],
);

export const customers = pgTable(
  "customers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    // 10-digit Indian mobile number, without +91.
    phone: text("phone").notNull(),
    address: text("address"),
    // Decides CGST+SGST vs IGST on bills.
    state: text("state"),
    pan: text("pan"),
    // Only the last 4 digits are ever stored.
    aadhaarLast4: text("aadhaar_last4"),
    dob: date("dob", { mode: "string" }),
    anniversary: date("anniversary", { mode: "string" }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("customers_shop_phone_idx").on(t.shopId, t.phone)],
);

export type Shop = typeof shops.$inferSelect;
export type Profile = typeof profiles.$inferSelect;
export type MetalRate = typeof metalRates.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Item = typeof items.$inferSelect;
export type Customer = typeof customers.$inferSelect;
