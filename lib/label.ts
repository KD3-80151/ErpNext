// Tag label settings, stored in shops.settings.label.
export type LabelSettings = { widthMm: number; heightMm: number; shortName: string };

export const LABEL_LIMITS = { minWidth: 25, maxWidth: 110, minHeight: 10, maxHeight: 80, maxName: 20 };

export function getLabelSettings(settings: unknown, shopName: string): LabelSettings {
  const saved = (settings as { label?: Partial<LabelSettings> } | null)?.label;
  return {
    widthMm: saved?.widthMm ?? 50,
    heightMm: saved?.heightMm ?? 25,
    shortName: saved?.shortName || shopName.slice(0, LABEL_LIMITS.maxName),
  };
}
