import { describe, expect, it } from "vitest";
import { buildEstimate, normalizeUrl, type Comparable } from "./estimate";

const at = (price_usd: number, kind: Comparable["kind"], page: string): Comparable => ({
  price_usd,
  kind,
  url: `https://example.com/${page}`,
});
const urls = (...pages: string[]) => pages.map((page) => `https://www.example.com/${page}/`);

describe("buildEstimate", () => {
  it("takes the quartiles and median", () => {
    const found = [at(400, "sold", "a"), at(500, "sold", "b"), at(700, "sold", "c")];
    expect(buildEstimate(found, urls("a", "b", "c"))).toMatchObject({
      basis: "sold",
      low: 450,
      mid: 500,
      high: 600,
      sampleSize: 3,
    });
  });

  it("ignores prices whose page never came back from the search", () => {
    const found = [at(400, "sold", "a"), at(500, "sold", "b"), at(9000, "sold", "invented")];
    expect(buildEstimate(found, urls("a", "b"))).toBeNull();
  });

  it("prefers sold prices and never mixes them with asking prices", () => {
    const sold = [at(400, "sold", "a"), at(410, "sold", "b"), at(420, "sold", "c")];
    const asking = [at(900, "asking", "d"), at(910, "asking", "e"), at(920, "asking", "f")];
    const all = urls("a", "b", "c", "d", "e", "f");
    expect(buildEstimate([...asking, ...sold], all)).toMatchObject({ basis: "sold", mid: 410 });
    expect(buildEstimate([...asking, ...sold.slice(1)], all)).toMatchObject({ basis: "asking", mid: 910 });
    expect(buildEstimate([...asking.slice(1), ...sold.slice(1)], all)).toBeNull();
  });

  it("drops repeats and unusable prices", () => {
    const found = [at(400, "sold", "a"), at(400, "sold", "a"), at(0, "sold", "b"), at(NaN, "sold", "c")];
    expect(buildEstimate(found, urls("a", "b", "c"))).toBeNull();
  });
});

describe("normalizeUrl", () => {
  it("rejects anything that isn't a web address", () => {
    expect(normalizeUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeUrl("nope")).toBeNull();
  });
});
