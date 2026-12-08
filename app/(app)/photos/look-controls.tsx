"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EXPORT_SIZES, type ExportSizeId } from "@/lib/photo/adjust";
import { BACKGROUNDS, type Look } from "@/lib/photo/render";
import { cn } from "@/lib/utils";

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  display,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  display?: string;
}) {
  return (
    <label className="grid gap-1">
      <span className="flex justify-between text-xs font-medium text-muted-foreground">
        {label} <span className="num">{display ?? value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-6 w-full accent-[var(--primary)]"
        aria-label={label}
      />
    </label>
  );
}

/** Background template + padding, used after the background is removed. */
export function BackgroundPicker({ look, setLook }: { look: Look; setLook: (f: (l: Look) => Look) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Background">
        {BACKGROUNDS.map((b) => (
          <button
            key={b.id}
            type="button"
            role="radio"
            aria-checked={look.background === b.id}
            onClick={() => setLook((l) => ({ ...l, background: b.id }))}
            className={cn(
              "flex flex-col items-center gap-1 rounded-xl border p-1.5 text-[11px] font-medium",
              look.background === b.id ? "border-primary ring-2 ring-primary/30" : "border-border",
            )}
          >
            <span className="h-10 w-full rounded-lg border border-black/5" style={{ background: b.swatch }} />
            {b.label}
          </button>
        ))}
      </div>
      <Slider
        label="Space around the piece"
        value={Math.round(look.padding * 100)}
        min={0}
        max={30}
        display={`${Math.round(look.padding * 100)}%`}
        onChange={(v) => setLook((l) => ({ ...l, padding: v / 100 }))}
      />
    </div>
  );
}

export function LogoTextControls({
  look,
  setLook,
  hasLogo,
  textHint,
}: {
  look: Look;
  setLook: (f: (l: Look) => Look) => void;
  hasLogo: boolean;
  /** Batch mode fills the text from each item, so no text box. */
  textHint?: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Logo and text</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        <label className={cn("flex items-center gap-2", !hasLogo && "opacity-50")}>
          <input
            type="checkbox"
            className="size-5 accent-[var(--primary)]"
            checked={look.watermark}
            disabled={!hasLogo}
            onChange={(e) => setLook((l) => ({ ...l, watermark: e.target.checked }))}
          />
          Shop logo (bottom right){!hasLogo && " · add a logo in Settings"}
        </label>
        {look.watermark && (
          <Slider
            label="Logo strength"
            value={Math.round(look.watermarkOpacity * 100)}
            min={10}
            max={100}
            display={`${Math.round(look.watermarkOpacity * 100)}%`}
            onChange={(v) => setLook((l) => ({ ...l, watermarkOpacity: v / 100 }))}
          />
        )}
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="size-5 accent-[var(--primary)]"
            checked={look.text}
            onChange={(e) => setLook((l) => ({ ...l, text: e.target.checked }))}
          />
          {textHint ?? "Text on photo"}
        </label>
        {look.text && !textHint && (
          <Input
            value={look.textValue}
            maxLength={60}
            onChange={(e) => setLook((l) => ({ ...l, textValue: e.target.value }))}
            placeholder="e.g. 22K BIS Hallmark · 5.25 g"
            aria-label="Text on photo"
          />
        )}
      </CardContent>
    </Card>
  );
}

export function SizePicker({ size, setSize }: { size: ExportSizeId; setSize: (s: ExportSizeId) => void }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Size</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2">
        {EXPORT_SIZES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSize(s.id)}
            className={cn(
              "flex items-center justify-between rounded-xl border px-3 py-2 text-left text-sm",
              size === s.id ? "border-primary bg-primary/5 font-semibold" : "bg-card",
            )}
            aria-pressed={size === s.id}
          >
            <span>{s.label}</span>
            <span className="text-xs font-normal text-muted-foreground">{s.hint}</span>
          </button>
        ))}
      </CardContent>
    </Card>
  );
}
