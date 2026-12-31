export type Comparable = {
  price_usd: number;
  kind: "sold" | "asking";
  url: string;
};

export type Estimate = {
  basis: "sold" | "asking";
  low: number;
  mid: number;
  high: number;
  sampleSize: number;
  sourceUrls: string[];
};

export const MIN_COMPARABLES = 3;

/** Same page, ignoring the protocol, "www.", a trailing slash and the fragment. */
export function normalizeUrl(url: string): string | null {
  try {
    const { protocol, hostname, pathname, search } = new URL(url);
    if (protocol !== "https:" && protocol !== "http:") return null;
    return hostname.replace(/^www\./, "") + pathname.replace(/\/+$/, "") + search;
  } catch {
    return null;
  }
}

function quantile(sorted: number[], q: number) {
  const position = (sorted.length - 1) * q;
  const below = Math.floor(position);
  const above = Math.ceil(position);
  return sorted[below] + (sorted[above] - sorted[below]) * (position - below);
}

/**
 * Turns listed prices into a low / mid / high. The maths happens here rather
 * than in the model, and a price only counts if its page really came back from
 * the search. Sold and asking prices are never mixed: sold wins when there are
 * enough of them. Returns null when there is too little to go on.
 */
export function buildEstimate(found: Comparable[], searchedUrls: string[]): Estimate | null {
  const known = new Set(searchedUrls.map(normalizeUrl).filter((url) => url !== null));
  const seen = new Set<string>();
  const usable = found.filter((item) => {
    const url = normalizeUrl(item.url);
    if (!url || !known.has(url) || !Number.isFinite(item.price_usd) || item.price_usd <= 0) {
      return false;
    }
    const key = `${url}|${item.price_usd}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  for (const basis of ["sold", "asking"] as const) {
    const matching = usable.filter((item) => item.kind === basis);
    if (matching.length < MIN_COMPARABLES) continue;
    const prices = matching.map((item) => item.price_usd).sort((a, b) => a - b);
    return {
      basis,
      low: Math.round(quantile(prices, 0.25)),
      mid: Math.round(quantile(prices, 0.5)),
      high: Math.round(quantile(prices, 0.75)),
      sampleSize: prices.length,
      sourceUrls: [...new Set(matching.map((item) => item.url))].slice(0, 12),
    };
  }
  return null;
}
