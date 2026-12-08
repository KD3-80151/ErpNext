// Shapes passed between the billing screen and the server. Amounts and weights are
// strings exactly as typed (rupees / grams / percent); the server converts and checks them.

export type BillCustomer = { id: string; name: string; phone: string; state: string | null };

/** A stock item as offered on the billing screen. */
export type BillItemOption = {
  id: string;
  tagNo: string;
  description: string;
  metal: "gold" | "silver";
  purity: string;
  huid: string | null;
  grossWt: string;
  netWt: string;
  makingType: "per_gram" | "percent" | "fixed";
  makingValue: string;
  stone: string;
  other: string;
  photo: string | null;
};

export type BillLineInput = {
  itemId: string | null;
  description: string;
  metal: "gold" | "silver";
  purity: string;
  grossWt: string;
  netWt: string;
  rate: string;
  makingType: "per_gram" | "percent" | "fixed";
  makingValue: string;
  stone: string;
  other: string;
};

export type OldGoldInputRow = {
  description: string;
  metal: "gold" | "silver";
  purity: string;
  grossWt: string;
  lessPct: string;
  rate: string;
};

export type PaymentInputRow = { mode: "cash" | "upi" | "card" | "bank"; amount: string; reference: string };

export type BillPayload = {
  type: "tax_invoice" | "estimate";
  customerId: string | null;
  discountMode: "before_gst" | "after_gst";
  discount: string;
  lines: BillLineInput[];
  oldGold: OldGoldInputRow[];
  payments: PaymentInputRow[];
  notes: string;
  estimateId: string | null;
};
