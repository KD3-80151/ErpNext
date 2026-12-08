import "server-only";
import path from "node:path";
import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { InvoiceLine, Shop } from "@/db/schema";
import type { getBill } from "@/lib/billing";
import { BILL_TYPE_LABEL, metalLabel, paymentModeLabel } from "@/lib/billing-config";
import { amountInWords } from "@/lib/calc/words";
import { formatDate } from "@/lib/date";
import { getInvoiceTerms } from "@/lib/invoice-terms";
import { formatINR, paiseToRupeesInput } from "@/lib/money";
import { rateUnitLabel } from "@/lib/purity";

// Noto Sans (open font licence) has the ₹ sign, which the PDF built-in fonts do not.
const fontDir = path.join(process.cwd(), "lib/pdf/fonts");
Font.register({
  family: "Noto",
  fonts: [
    { src: path.join(fontDir, "NotoSans-Regular.ttf") },
    { src: path.join(fontDir, "NotoSans-Bold.ttf"), fontWeight: "bold" },
  ],
});
Font.registerHyphenationCallback((word) => [word]);

export type PdfSize = "a4" | "thermal";
type BillData = NonNullable<Awaited<ReturnType<typeof getBill>>>;

const MAROON = "#7a1f2b";
const GREY = "#6b6259";
const LINE = "#e6ddd2";
const gm = (g: string) => `${Number(g).toFixed(3)} g`;
const pct = (bp: number) => `${paiseToRupeesInput(bp)}%`;

function makingText(l: InvoiceLine) {
  if (l.makingType === "percent") return pct(l.makingValue);
  if (l.makingType === "per_gram") return `${formatINR(l.makingValue)}/g`;
  return "Fixed";
}

/** Logos are stored as WebP; the PDF library needs PNG or JPEG. */
async function loadLogo(url: string | null): Promise<Buffer | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const sharp = (await import("sharp")).default;
    return await sharp(Buffer.from(await res.arrayBuffer())).resize(240, 240, { fit: "inside" }).png().toBuffer();
  } catch {
    return null;
  }
}

function totalsRows(bill: BillData["bill"]) {
  const isEstimate = bill.type === "estimate";
  const rows: { label: string; value: string; strong?: boolean }[] = [{ label: "Items total", value: formatINR(bill.subtotalPaise) }];
  if (bill.discountPaise > 0) rows.push({ label: "Discount", value: `- ${formatINR(bill.discountPaise)}` });
  if (!isEstimate) {
    rows.push({ label: "Taxable value", value: formatINR(bill.taxablePaise), strong: true });
    if (bill.interState) rows.push({ label: `IGST ${bill.gstBp / 100}%`, value: formatINR(bill.igstPaise) });
    else {
      rows.push({ label: `CGST ${bill.gstBp / 200}%`, value: formatINR(bill.cgstPaise) });
      rows.push({ label: `SGST ${bill.gstBp / 200}%`, value: formatINR(bill.sgstPaise) });
    }
    rows.push({ label: "Invoice total", value: formatINR(bill.invoiceTotalPaise), strong: true });
  }
  if (bill.oldGoldPaise > 0) rows.push({ label: "Less: old gold", value: `- ${formatINR(bill.oldGoldPaise)}` });
  if (bill.roundOffPaise !== 0) {
    rows.push({ label: "Round off", value: `${bill.roundOffPaise > 0 ? "+" : "-"} ${formatINR(Math.abs(bill.roundOffPaise))}` });
  }
  return rows;
}

// ---------- A4

const a4 = StyleSheet.create({
  page: { fontFamily: "Noto", fontSize: 8.5, color: "#231b16", padding: 32, paddingBottom: 40 },
  row: { flexDirection: "row" },
  shop: { fontSize: 16, fontWeight: "bold", color: MAROON },
  muted: { color: GREY },
  title: { fontSize: 13, fontWeight: "bold", color: MAROON, textAlign: "right" },
  box: { borderWidth: 1, borderColor: LINE, borderRadius: 4, padding: 8 },
  th: { backgroundColor: "#f6efe6", fontWeight: "bold", paddingVertical: 4, paddingHorizontal: 3 },
  td: { paddingVertical: 4, paddingHorizontal: 3, borderBottomWidth: 0.5, borderBottomColor: LINE },
  r: { textAlign: "right" },
  watermark: {
    position: "absolute",
    top: 330,
    left: 90,
    fontSize: 72,
    color: "#d94040",
    opacity: 0.18,
    transform: "rotate(-30deg)",
    fontWeight: "bold",
  },
});

const COLS = [
  { key: "no", label: "#", w: "4%" },
  { key: "desc", label: "Item", w: "27%" },
  { key: "purity", label: "Purity", w: "9%" },
  { key: "wt", label: "Net wt", w: "10%", r: true },
  { key: "rate", label: "Rate", w: "11%", r: true },
  { key: "metal", label: "Metal value", w: "11%", r: true },
  { key: "making", label: "Making", w: "10%", r: true },
  { key: "stone", label: "Stone + other", w: "8%", r: true },
  { key: "amt", label: "Amount", w: "10%", r: true },
] as const;

function A4Invoice({ data, shop, logo }: { data: BillData; shop: Shop; logo: Buffer | null }) {
  const { bill, lines, oldGold, payments } = data;
  const isEstimate = bill.type === "estimate";
  const terms = getInvoiceTerms(shop.settings).split("\n").filter(Boolean);

  return (
    <Page size="A4" style={a4.page}>
      {bill.status === "cancelled" && <Text style={a4.watermark}>CANCELLED</Text>}

      <View style={[a4.row, { justifyContent: "space-between", alignItems: "flex-start" }]}>
        <View style={[a4.row, { gap: 10, maxWidth: "62%" }]}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          {logo && <Image src={logo} style={{ width: 54, height: 54, objectFit: "contain" }} />}
          <View style={{ gap: 2 }}>
            <Text style={a4.shop}>{shop.name}</Text>
            {shop.address && <Text style={a4.muted}>{shop.address}</Text>}
            <Text style={a4.muted}>
              {[shop.phone && `Phone: ${shop.phone}`, shop.state].filter(Boolean).join("  ·  ")}
            </Text>
            {shop.gstin && <Text style={{ fontWeight: "bold" }}>GSTIN: {shop.gstin}</Text>}
          </View>
        </View>
        <View style={{ gap: 2, alignItems: "flex-end" }}>
          <Text style={a4.title}>{isEstimate ? "ESTIMATE" : "TAX INVOICE"}</Text>
          <Text>
            No. <Text style={{ fontWeight: "bold" }}>{bill.invoiceNo}</Text>
          </Text>
          <Text>Date: {formatDate(bill.date)}</Text>
          {isEstimate && <Text style={a4.muted}>Not a tax invoice</Text>}
        </View>
      </View>

      <View style={[a4.row, { gap: 10, marginTop: 14 }]}>
        <View style={[a4.box, { flex: 1, gap: 2 }]}>
          <Text style={[a4.muted, { fontSize: 7.5 }]}>BILL TO</Text>
          <Text style={{ fontWeight: "bold", fontSize: 10 }}>{bill.customerName ?? "Walk-in customer"}</Text>
          {bill.customerPhone && <Text>Mobile: +91 {bill.customerPhone}</Text>}
        </View>
        {!isEstimate && (
          <View style={[a4.box, { width: "38%", gap: 2 }]}>
            <Text style={[a4.muted, { fontSize: 7.5 }]}>PLACE OF SUPPLY</Text>
            <Text style={{ fontWeight: "bold" }}>{bill.customerState ?? shop.state ?? "-"}</Text>
            <Text style={a4.muted}>{bill.interState ? "Inter-state: IGST" : "Intra-state: CGST + SGST"}</Text>
          </View>
        )}
      </View>

      <View style={{ marginTop: 14 }}>
        <View style={a4.row}>
          {COLS.map((c) => (
            <Text key={c.key} style={[a4.th, { width: c.w }, "r" in c ? a4.r : {}]}>
              {c.label}
            </Text>
          ))}
        </View>
        {lines.map((l, i) => (
          <View key={l.id} style={a4.row} wrap={false}>
            <Text style={[a4.td, { width: COLS[0].w }]}>{i + 1}</Text>
            <View style={[a4.td, { width: COLS[1].w, gap: 1 }]}>
              <Text style={{ fontWeight: "bold" }}>{l.description}</Text>
              <Text style={[a4.muted, { fontSize: 7 }]}>
                {[l.tagNo && `Tag ${l.tagNo}`, l.huid && `HUID ${l.huid}`, `HSN ${l.hsn}`].filter(Boolean).join(" · ")}
              </Text>
              {l.grossWt !== l.netWt && <Text style={[a4.muted, { fontSize: 7 }]}>Gross {gm(l.grossWt)}</Text>}
            </View>
            <Text style={[a4.td, { width: COLS[2].w }]}>
              {metalLabel(l.metal)} {l.purity}
            </Text>
            <Text style={[a4.td, a4.r, { width: COLS[3].w }]}>{gm(l.netWt)}</Text>
            <Text style={[a4.td, a4.r, { width: COLS[4].w }]}>
              {formatINR(l.ratePerGramPaise)}/{rateUnitLabel(l.metal)}
            </Text>
            <Text style={[a4.td, a4.r, { width: COLS[5].w }]}>{formatINR(l.metalValuePaise)}</Text>
            <View style={[a4.td, { width: COLS[6].w }]}>
              <Text style={a4.r}>{formatINR(l.makingPaise)}</Text>
              <Text style={[a4.r, a4.muted, { fontSize: 6.5 }]}>{makingText(l)}</Text>
            </View>
            <Text style={[a4.td, a4.r, { width: COLS[7].w }]}>
              {l.stonePaise + l.otherPaise ? formatINR(l.stonePaise + l.otherPaise) : "-"}
            </Text>
            <Text style={[a4.td, a4.r, { width: COLS[8].w, fontWeight: "bold" }]}>{formatINR(l.lineTotalPaise)}</Text>
          </View>
        ))}
      </View>

      <View style={[a4.row, { gap: 14, marginTop: 12 }]} wrap={false}>
        <View style={{ flex: 1, gap: 8 }}>
          {oldGold.length > 0 && (
            <View style={[a4.box, { gap: 3 }]}>
              <Text style={{ fontWeight: "bold" }}>Old gold received</Text>
              {oldGold.map((o) => (
                <View key={o.id} style={[a4.row, { justifyContent: "space-between" }]}>
                  <Text>
                    {o.description || "Old"} · {metalLabel(o.metal)} {o.purity} · {gm(o.grossWt)} less {pct(o.lessBp)} ={" "}
                    {gm(o.netWt)} @ {formatINR(o.ratePerGramPaise)}/{rateUnitLabel(o.metal)}
                  </Text>
                  <Text style={{ fontWeight: "bold" }}>{formatINR(o.valuePaise)}</Text>
                </View>
              ))}
            </View>
          )}
          <View style={[a4.box, { gap: 3 }]}>
            <Text style={[a4.muted, { fontSize: 7.5 }]}>AMOUNT IN WORDS</Text>
            <Text style={{ fontWeight: "bold" }}>{amountInWords(bill.totalPaise)}</Text>
          </View>
          {!isEstimate && (
            <View style={[a4.box, { gap: 2 }]}>
              <Text style={{ fontWeight: "bold" }}>Payment</Text>
              {payments.length === 0 && <Text style={a4.muted}>No payment yet.</Text>}
              {payments.map((p) => (
                <View key={p.id} style={[a4.row, { justifyContent: "space-between" }]}>
                  <Text>
                    {paymentModeLabel(p.mode)}
                    {p.reference ? ` (${p.reference})` : ""} · {formatDate(p.date)}
                  </Text>
                  <Text>{formatINR(p.amountPaise)}</Text>
                </View>
              ))}
              <View style={[a4.row, { justifyContent: "space-between", marginTop: 2 }]}>
                <Text style={{ fontWeight: "bold" }}>Balance due</Text>
                <Text style={{ fontWeight: "bold" }}>{formatINR(bill.balancePaise)}</Text>
              </View>
            </View>
          )}
        </View>

        <View style={{ width: "40%" }}>
          <View style={[a4.box, { gap: 3 }]}>
            {totalsRows(bill).map((r) => (
              <View key={r.label} style={[a4.row, { justifyContent: "space-between" }]}>
                <Text style={r.strong ? { fontWeight: "bold" } : a4.muted}>{r.label}</Text>
                <Text style={r.strong ? { fontWeight: "bold" } : {}}>{r.value}</Text>
              </View>
            ))}
            <View
              style={[
                a4.row,
                { justifyContent: "space-between", marginTop: 4, paddingTop: 5, borderTopWidth: 1, borderTopColor: MAROON },
              ]}
            >
              <Text style={{ fontWeight: "bold", fontSize: 10 }}>{isEstimate ? "Estimate total" : "Net payable"}</Text>
              <Text style={{ fontWeight: "bold", fontSize: 12, color: MAROON }}>{formatINR(bill.totalPaise)}</Text>
            </View>
          </View>
        </View>
      </View>

      {bill.notes && <Text style={[a4.muted, { marginTop: 8 }]}>Note: {bill.notes}</Text>}

      <View style={[a4.row, { marginTop: 18, justifyContent: "space-between", alignItems: "flex-end" }]} wrap={false}>
        <View style={{ width: "60%", gap: 2 }}>
          <Text style={{ fontWeight: "bold" }}>Terms & conditions</Text>
          {terms.map((t, i) => (
            <Text key={i} style={[a4.muted, { fontSize: 7.5 }]}>
              {i + 1}. {t}
            </Text>
          ))}
        </View>
        <View style={{ alignItems: "center", gap: 26 }}>
          <Text style={a4.muted}>For {shop.name}</Text>
          <Text style={{ borderTopWidth: 0.5, borderTopColor: GREY, paddingTop: 2, width: 130, textAlign: "center" }}>
            Authorised signatory
          </Text>
        </View>
      </View>

      <Text
        fixed
        style={{ position: "absolute", bottom: 18, left: 32, right: 32, textAlign: "center", fontSize: 7, color: GREY }}
        render={({ pageNumber, totalPages }) => `${BILL_TYPE_LABEL[bill.type]} ${bill.invoiceNo} · Page ${pageNumber} of ${totalPages}`}
      />
    </Page>
  );
}

// ---------- 80 mm thermal receipt

const T_WIDTH = 226; // 80 mm in points (72 per inch)
const t = StyleSheet.create({
  page: { fontFamily: "Noto", fontSize: 7.5, color: "#000", paddingHorizontal: 10, paddingVertical: 12 },
  center: { textAlign: "center" },
  row: { flexDirection: "row", justifyContent: "space-between" },
  rule: { borderBottomWidth: 0.6, borderBottomColor: "#000", borderStyle: "dashed", marginVertical: 4 },
  b: { fontWeight: "bold" },
});

function ThermalReceipt({ data, shop, logo }: { data: BillData; shop: Shop; logo: Buffer | null }) {
  const { bill, lines, oldGold, payments } = data;
  const isEstimate = bill.type === "estimate";
  const terms = getInvoiceTerms(shop.settings).split("\n").filter(Boolean);
  // Rough page height so the receipt is one long strip.
  const height = 330 + lines.length * 46 + oldGold.length * 22 + payments.length * 11 + terms.length * 18 + (logo ? 50 : 0);

  return (
    <Page size={[T_WIDTH, height]} style={t.page}>
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      {logo && <Image src={logo} style={{ width: 44, height: 44, objectFit: "contain", alignSelf: "center", marginBottom: 3 }} />}
      <Text style={[t.center, t.b, { fontSize: 11 }]}>{shop.name}</Text>
      {shop.address && <Text style={t.center}>{shop.address}</Text>}
      {shop.phone && <Text style={t.center}>Ph: {shop.phone}</Text>}
      {shop.gstin && <Text style={[t.center, t.b]}>GSTIN: {shop.gstin}</Text>}
      <View style={t.rule} />
      <Text style={[t.center, t.b, { fontSize: 9 }]}>
        {isEstimate ? "ESTIMATE" : "TAX INVOICE"}
        {bill.status === "cancelled" ? " (CANCELLED)" : ""}
      </Text>
      <View style={t.row}>
        <Text>{bill.invoiceNo}</Text>
        <Text>{formatDate(bill.date)}</Text>
      </View>
      <Text>
        {bill.customerName ?? "Walk-in customer"}
        {bill.customerPhone ? ` · ${bill.customerPhone}` : ""}
      </Text>
      <View style={t.rule} />
      {lines.map((l) => (
        <View key={l.id} style={{ marginBottom: 4 }} wrap={false}>
          <View style={t.row}>
            <Text style={[t.b, { maxWidth: "68%" }]}>{l.description}</Text>
            <Text style={t.b}>{formatINR(l.lineTotalPaise)}</Text>
          </View>
          <Text>
            {metalLabel(l.metal)} {l.purity} · {gm(l.netWt)} @ {formatINR(l.ratePerGramPaise)}/{rateUnitLabel(l.metal)}
          </Text>
          <Text>
            Metal {formatINR(l.metalValuePaise)} · Making {formatINR(l.makingPaise)}
            {l.stonePaise + l.otherPaise ? ` · Stone/other ${formatINR(l.stonePaise + l.otherPaise)}` : ""}
          </Text>
          <Text>{[l.huid && `HUID ${l.huid}`, `HSN ${l.hsn}`].filter(Boolean).join(" · ")}</Text>
        </View>
      ))}
      <View style={t.rule} />
      {totalsRows(bill).map((r) => (
        <View key={r.label} style={t.row}>
          <Text style={r.strong ? t.b : {}}>{r.label}</Text>
          <Text style={r.strong ? t.b : {}}>{r.value}</Text>
        </View>
      ))}
      {oldGold.map((o) => (
        <Text key={o.id} style={{ fontSize: 6.5 }}>
          Old {metalLabel(o.metal)} {o.purity}: {gm(o.grossWt)} less {pct(o.lessBp)} @ {formatINR(o.ratePerGramPaise)}/
          {rateUnitLabel(o.metal)}
        </Text>
      ))}
      <View style={[t.row, { marginTop: 3 }]}>
        <Text style={[t.b, { fontSize: 10 }]}>{isEstimate ? "TOTAL" : "NET PAYABLE"}</Text>
        <Text style={[t.b, { fontSize: 10 }]}>{formatINR(bill.totalPaise)}</Text>
      </View>
      <Text style={{ fontSize: 6.5 }}>{amountInWords(bill.totalPaise)}</Text>
      {!isEstimate && (
        <>
          <View style={t.rule} />
          {payments.map((p) => (
            <View key={p.id} style={t.row}>
              <Text>{paymentModeLabel(p.mode)}</Text>
              <Text>{formatINR(p.amountPaise)}</Text>
            </View>
          ))}
          <View style={t.row}>
            <Text style={t.b}>Balance due</Text>
            <Text style={t.b}>{formatINR(bill.balancePaise)}</Text>
          </View>
        </>
      )}
      <View style={t.rule} />
      {terms.map((x, i) => (
        <Text key={i} style={{ fontSize: 6.5 }}>
          {i + 1}. {x}
        </Text>
      ))}
      <Text style={[t.center, { marginTop: 6 }]}>Thank you! Visit again.</Text>
    </Page>
  );
}

export async function renderInvoicePdf(data: BillData, shop: Shop, size: PdfSize): Promise<Buffer> {
  const logo = await loadLogo(shop.logoUrl);
  return renderToBuffer(
    <Document title={`${BILL_TYPE_LABEL[data.bill.type]} ${data.bill.invoiceNo}`} author={shop.name} creator="Jewellery ERP">
      {size === "thermal" ? <ThermalReceipt data={data} shop={shop} logo={logo} /> : <A4Invoice data={data} shop={shop} logo={logo} />}
    </Document>,
  );
}
