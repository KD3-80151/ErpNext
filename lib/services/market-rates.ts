import "server-only";

// Live market rates from a free service, behind an interface so the source can be swapped.
// These are INTERNATIONAL spot prices converted to rupees: they do not include Indian
// import duty or GST, so they are lower than Indian shop rates. Shown for reference only.

export type MarketRates = {
  /** 24K (pure) gold, paise per gram. */
  goldPerGramPaise: number;
  /** Pure silver, paise per kg. */
  silverPerKgPaise: number;
  updatedAt: string;
  source: string;
};

export interface MarketRateService {
  getRates(): Promise<MarketRates | null>;
}

const GRAMS_PER_TROY_OUNCE = 31.1034768;

/** https://gold-api.com: free, no account or key. Prices are per troy ounce. */
class GoldApiService implements MarketRateService {
  private async price(symbol: "XAU" | "XAG") {
    const res = await fetch(`https://api.gold-api.com/price/${symbol}/INR`, {
      // Cached for 15 minutes, so the dashboard stays fast and we stay polite to the free service.
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error(`gold-api ${symbol}: ${res.status}`);
    const data = (await res.json()) as { price?: unknown; currency?: unknown; updatedAt?: unknown };
    if (data.currency !== "INR" || typeof data.price !== "number" || !(data.price > 0)) {
      throw new Error(`gold-api ${symbol}: unexpected reply`);
    }
    return { perOunce: data.price, updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : "" };
  }

  async getRates(): Promise<MarketRates | null> {
    try {
      const [gold, silver] = await Promise.all([this.price("XAU"), this.price("XAG")]);
      return {
        goldPerGramPaise: Math.round((gold.perOunce / GRAMS_PER_TROY_OUNCE) * 100),
        silverPerKgPaise: Math.round((silver.perOunce / GRAMS_PER_TROY_OUNCE) * 1000 * 100),
        updatedAt: gold.updatedAt,
        source: "gold-api.com",
      };
    } catch (err) {
      console.warn("Market rates unavailable:", err instanceof Error ? err.message : err);
      return null;
    }
  }
}

export const marketRates: MarketRateService = new GoldApiService();
