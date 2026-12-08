"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import JsBarcode from "jsbarcode";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LabelSettings } from "@/lib/label";

export type LabelItem = { id: string; tagNo: string; purity: string; netWt: string };

function Barcode({ value }: { value: string }) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    JsBarcode(svg, value, { format: "CODE128", displayValue: false, margin: 0, width: 2, height: 50 });
    // Let the barcode stretch to the label: bars scale evenly, so it still scans.
    svg.setAttribute("preserveAspectRatio", "none");
    svg.style.width = "100%";
    svg.style.height = "100%";
  }, [value]);

  return <svg ref={ref} aria-label={`Barcode ${value}`} />;
}

export function LabelSheet({ items, label }: { items: LabelItem[]; label: LabelSettings }) {
  const router = useRouter();
  const { widthMm: w, heightMm: h, shortName } = label;
  const font = Math.min(h * 0.13, w * 0.07); // mm

  return (
    <main className="min-h-dvh bg-muted/40 print:min-h-0 print:bg-white">
      {/* The printed page is exactly one label. */}
      <style>{`@page { size: ${w}mm ${h}mm; margin: 0; }
@media print { html, body { margin: 0; padding: 0; background: #fff; } }`}</style>

      <div className="flex flex-wrap items-center gap-3 border-b bg-background p-4 print:hidden">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          <ArrowLeft /> Back
        </Button>
        <Button type="button" onClick={() => window.print()}>
          <Printer /> Print {items.length} {items.length === 1 ? "label" : "labels"}
        </Button>
        <p className="text-sm text-muted-foreground">
          {w} × {h} mm. In the print window set Margins to “None” and Scale to 100%.
        </p>
      </div>

      <div className="flex flex-wrap gap-3 p-4 print:block print:p-0">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-col items-center justify-between overflow-hidden bg-white text-black shadow print:break-after-page print:shadow-none print:last:break-after-auto"
            style={{
              width: `${w}mm`,
              height: `${h}mm`,
              padding: `${h * 0.04}mm ${Math.max(2, w * 0.06)}mm`,
              fontSize: `${font}mm`,
              lineHeight: 1.15,
              fontFamily: "Arial, sans-serif",
            }}
          >
            <div className="w-full truncate text-center font-bold">{shortName}</div>
            <div className="min-h-0 w-full flex-1">
              <Barcode value={item.tagNo} />
            </div>
            <div className="flex w-full justify-between font-semibold whitespace-nowrap">
              <span>{item.tagNo}</span>
              <span>{item.purity}</span>
              <span>{item.netWt} g</span>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
