import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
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
    // Gold: paise per gram. Silver: paise per KG (column name kept for history).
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
    // 24K/22K/18K/14K/999/925, or the shop's own gold purity like "60%".
    purity: text("purity").notNull(),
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

// ---------- Billing (Step 7)
export const invoiceType = pgEnum("invoice_type", ["tax_invoice", "estimate"]);
export const invoiceStatus = pgEnum("invoice_status", ["final", "cancelled"]);
export const discountMode = pgEnum("discount_mode", ["before_gst", "after_gst"]);
export const paymentMode = pgEnum("payment_mode", ["cash", "upi", "card", "bank"]);

// Bill totals can pass ₹2.1 crore, so they are bigint paise.
const bigPaise = (name: string) => bigint(name, { mode: "number" }).notNull().default(0);
const paise = (name: string) => integer(name).notNull().default(0);

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    type: invoiceType("type").notNull(),
    // PREFIX/2026-27/0001 (estimates: EST/2026-27/0001). Number series resets every April.
    invoiceNo: text("invoice_no").notNull(),
    fy: text("fy").notNull(),
    seq: integer("seq").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    customerId: uuid("customer_id").references(() => customers.id, { onDelete: "restrict" }),
    // Copied at billing time so old bills never change if the customer is edited.
    customerName: text("customer_name"),
    customerPhone: text("customer_phone"),
    customerState: text("customer_state"),
    interState: boolean("inter_state").notNull().default(false),
    // GST rate in basis points (3% = 300). 0 on estimates.
    gstBp: integer("gst_bp").notNull(),
    subtotalPaise: bigPaise("subtotal_paise"),
    discountMode: discountMode("discount_mode").notNull().default("before_gst"),
    // What was typed. discount_paise is what came off the taxable value.
    discountEnteredPaise: bigPaise("discount_entered_paise"),
    discountPaise: bigPaise("discount_paise"),
    taxablePaise: bigPaise("taxable_paise"),
    cgstPaise: bigPaise("cgst_paise"),
    sgstPaise: bigPaise("sgst_paise"),
    igstPaise: bigPaise("igst_paise"),
    invoiceTotalPaise: bigPaise("invoice_total_paise"),
    oldGoldPaise: bigPaise("old_gold_paise"),
    roundOffPaise: integer("round_off_paise").notNull().default(0),
    // Amount the customer pays after old gold and round off.
    totalPaise: bigPaise("total_paise"),
    paidPaise: bigPaise("paid_paise"),
    balancePaise: bigPaise("balance_paise"),
    status: invoiceStatus("status").notNull().default("final"),
    // Tax invoice made from an estimate.
    estimateId: uuid("estimate_id"),
    notes: text("notes"),
    createdBy: uuid("created_by").references(() => authUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancelledBy: uuid("cancelled_by").references(() => authUsers.id, { onDelete: "set null" }),
    cancelReason: text("cancel_reason"),
  },
  (t) => [
    unique("invoices_unique_no").on(t.shopId, t.type, t.invoiceNo),
    index("invoices_shop_date_idx").on(t.shopId, t.date),
    index("invoices_customer_idx").on(t.customerId),
    index("invoices_estimate_idx").on(t.estimateId),
  ],
);

export const invoiceLines = pgTable(
  "invoice_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id, { onDelete: "cascade" }),
    sort: integer("sort").notNull(),
    // Empty for a manual line (custom or order item).
    itemId: uuid("item_id").references(() => items.id, { onDelete: "restrict" }),
    tagNo: text("tag_no"),
    description: text("description").notNull(),
    hsn: text("hsn").notNull().default("7113"),
    metal: metalType("metal").notNull(),
    // 24K/22K/18K/14K/999/925, or the shop's own gold purity like "60%".
    purity: text("purity").notNull(),
    huid: text("huid"),
    grossWt: weight("gross_wt"),
    netWt: weight("net_wt"),
    // The rate used on this bill is copied here, so history never changes.
    ratePerGramPaise: integer("rate_per_gram_paise").notNull(),
    makingType: makingType("making_type").notNull(),
    makingValue: integer("making_value").notNull().default(0),
    metalValuePaise: paise("metal_value_paise"),
    makingPaise: paise("making_paise"),
    stonePaise: paise("stone_paise"),
    otherPaise: paise("other_paise"),
    lineTotalPaise: paise("line_total_paise"),
  },
  (t) => [index("invoice_lines_invoice_idx").on(t.invoiceId), index("invoice_lines_item_idx").on(t.itemId)],
);

export const oldGoldEntries = pgTable(
  "old_gold_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id, { onDelete: "cascade" }),
    sort: integer("sort").notNull(),
    description: text("description"),
    metal: metalType("metal").notNull(),
    // 24K/22K/18K/14K/999/925, or the shop's own gold purity like "60%".
    purity: text("purity").notNull(),
    grossWt: weight("gross_wt"),
    // Melting loss in basis points (10% = 1000).
    lessBp: integer("less_bp").notNull().default(0),
    netWt: weight("net_wt"),
    // Shop's buying rate, usually lower than the selling rate.
    ratePerGramPaise: integer("rate_per_gram_paise").notNull(),
    valuePaise: paise("value_paise"),
  },
  (t) => [index("old_gold_invoice_idx").on(t.invoiceId)],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    invoiceId: uuid("invoice_id").references(() => invoices.id, { onDelete: "cascade" }),
    mode: paymentMode("mode").notNull(),
    amountPaise: bigint("amount_paise", { mode: "number" }).notNull(),
    reference: text("reference"),
    date: date("date", { mode: "string" }).notNull(),
    createdBy: uuid("created_by").references(() => authUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("payments_invoice_idx").on(t.invoiceId), index("payments_shop_date_idx").on(t.shopId, t.date)],
);

// Last used bill number per shop, type and financial year.
export const invoiceCounters = pgTable(
  "invoice_counters",
  {
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    type: invoiceType("type").notNull(),
    fy: text("fy").notNull(),
    lastSeq: integer("last_seq").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.shopId, t.type, t.fy] })],
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => authUsers.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: uuid("entity_id"),
    data: jsonb("data").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_log_shop_created_idx").on(t.shopId, t.createdAt)],
);

// ---------- Catalogues (Step 12): a public link showing chosen items that are still in stock.
export const catalogues = pgTable(
  "catalogues",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    // Long random text in the public link (/c/<slug>), so links cannot be guessed.
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    note: text("note"),
    showPrice: boolean("show_price").notNull().default(false),
    // The link stops working after this date (IST). Empty = never expires.
    expiresOn: date("expires_on", { mode: "string" }),
    createdBy: uuid("created_by").references(() => authUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("catalogues_shop_idx").on(t.shopId, t.createdAt)],
);

export const catalogueItems = pgTable(
  "catalogue_items",
  {
    catalogueId: uuid("catalogue_id")
      .notNull()
      .references(() => catalogues.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.catalogueId, t.itemId] })],
);

// ---------- Expenses (Step 15): money going out, for the cash book.
export const expenses = pgTable(
  "expenses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    category: text("category").notNull(),
    amountPaise: bigint("amount_paise", { mode: "number" }).notNull(),
    mode: paymentMode("mode").notNull().default("cash"),
    note: text("note"),
    createdBy: uuid("created_by").references(() => authUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("expenses_shop_date_idx").on(t.shopId, t.date)],
);

// ---------- Enquiries from the public website (shop owners interested in the app)
export const leads = pgTable(
  "leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    shopName: text("shop_name").notNull(),
    phone: text("phone").notNull(),
    city: text("city"),
    plan: text("plan"),
    message: text("message"),
    status: text("status").notNull().default("new"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("leads_created_idx").on(t.createdAt), index("leads_phone_idx").on(t.phone)],
);

export type Shop = typeof shops.$inferSelect;
export type Profile = typeof profiles.$inferSelect;
export type MetalRate = typeof metalRates.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Item = typeof items.$inferSelect;
export type Customer = typeof customers.$inferSelect;
export type Invoice = typeof invoices.$inferSelect;
export type InvoiceLine = typeof invoiceLines.$inferSelect;
