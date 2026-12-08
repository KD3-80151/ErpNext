export const DEFAULT_INVOICE_TERMS = [
  "Goods once sold will not be taken back or exchanged without this bill.",
  "Making, stone and other charges are not refundable on exchange or return.",
  "All disputes are subject to local jurisdiction.",
].join("\n");

export function getInvoiceTerms(settings: unknown): string {
  const t = (settings as { invoiceTerms?: unknown } | null)?.invoiceTerms;
  return typeof t === "string" && t.trim() ? t.trim() : DEFAULT_INVOICE_TERMS;
}
