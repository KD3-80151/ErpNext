import "server-only";
import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { CatalogueEntry } from "@/lib/catalogues";
import { metalLabel } from "@/lib/billing-config";
import { formatDate } from "@/lib/date";
import { formatINR } from "@/lib/money";
import { pdfImage } from "./fonts";

const MAROON = "#7a1f2b";
const GREY = "#6b6259";

const s = StyleSheet.create({
  page: { fontFamily: "Noto", fontSize: 9, color: "#231b16", padding: 28, paddingBottom: 40, backgroundColor: "#fdfbf8" },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: "#e6ddd2" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 14 },
  card: { width: "31.8%", backgroundColor: "#ffffff", borderRadius: 6, borderWidth: 0.6, borderColor: "#e6ddd2", overflow: "hidden" },
  photo: { width: "100%", height: 160, objectFit: "cover", backgroundColor: "#f3eee6" },
  body: { padding: 6, gap: 1 },
});

export async function renderCataloguePdf(input: {
  title: string;
  note: string | null;
  shop: { name: string; address: string | null; phone: string | null; logoUrl: string | null };
  entries: CatalogueEntry[];
  link: string;
  date: string;
}): Promise<Buffer> {
  const [logo, photos] = await Promise.all([
    pdfImage(input.shop.logoUrl, 200),
    // A few at a time, to stay light on the server.
    (async () => {
      const out: (Buffer | null)[] = [];
      for (let i = 0; i < input.entries.length; i += 6) {
        out.push(...(await Promise.all(input.entries.slice(i, i + 6).map((e) => pdfImage(e.photo)))));
      }
      return out;
    })(),
  ]);

  return renderToBuffer(
    <Document title={input.title} author={input.shop.name} creator="Jewellery ERP">
      <Page size="A4" style={s.page}>
        <View style={s.header} fixed>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          {logo && <Image src={logo} style={{ width: 46, height: 46, objectFit: "contain" }} />}
          <View style={{ flex: 1, gap: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: "bold", color: MAROON }}>{input.shop.name}</Text>
            <Text style={{ color: GREY }}>{[input.shop.address, input.shop.phone && `Phone ${input.shop.phone}`].filter(Boolean).join("  ·  ")}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ fontSize: 12, fontWeight: "bold" }}>{input.title}</Text>
            <Text style={{ color: GREY }}>{formatDate(input.date)}</Text>
          </View>
        </View>
        {input.note && <Text style={{ marginTop: 8, color: GREY }}>{input.note}</Text>}

        <View style={s.grid}>
          {input.entries.map((e, i) => (
            <View key={e.id} style={s.card} wrap={false}>
              {photos[i] ? (
                // eslint-disable-next-line jsx-a11y/alt-text
                <Image src={photos[i]!} style={s.photo} />
              ) : (
                <View style={[s.photo, { alignItems: "center", justifyContent: "center" }]}>
                  <Text style={{ color: GREY }}>No photo</Text>
                </View>
              )}
              <View style={s.body}>
                <Text style={{ fontWeight: "bold" }}>{e.title}</Text>
                <Text style={{ color: GREY }}>
                  {metalLabel(e.metal)} {e.purity} · {Number(e.netWt).toFixed(2)} g{e.huid ? " · Hallmarked" : ""}
                </Text>
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 2 }}>
                  <Text style={{ color: GREY, fontSize: 8 }}>Code {e.tagNo}</Text>
                  {e.pricePaise !== null && <Text style={{ fontWeight: "bold", color: MAROON }}>{formatINR(e.pricePaise)}</Text>}
                </View>
              </View>
            </View>
          ))}
        </View>

        <Text
          fixed
          style={{ position: "absolute", bottom: 16, left: 28, right: 28, textAlign: "center", fontSize: 7.5, color: GREY }}
          render={({ pageNumber, totalPages }) =>
            `${input.entries.some((e) => e.pricePaise !== null) ? "Prices are approximate, at today's rate incl. GST, and may change. " : ""}See it online: ${input.link} · Page ${pageNumber} of ${totalPages}`
          }
        />
      </Page>
    </Document>,
  );
}
