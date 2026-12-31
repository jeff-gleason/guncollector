const whole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export const money = (value: number) => whole.format(value);

export function signedMoney(value: number) {
  const rounded = Math.round(value);
  if (rounded === 0) return money(0);
  return `${rounded > 0 ? "+" : "−"}${money(Math.abs(rounded))}`;
}

/** Formats a YYYY-MM-DD date without shifting it across time zones. */
export function shortDate(isoDate: string) {
  return new Date(`${isoDate.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;
