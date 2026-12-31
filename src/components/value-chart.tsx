"use client";

import { useEffect, useId, useRef, useState } from "react";
import { money, shortDate } from "@/lib/format";

export type ChartPoint = {
  date: string;
  value: number;
  low?: number | null;
  high?: number | null;
  detail?: string;
};

const HEIGHT = 240;
const PAD = { top: 20, right: 16, bottom: 28, left: 60 };
const time = (date: string) => Date.parse(`${date}T00:00:00Z`);

/** Round tick values that cover the data, always starting at zero. */
export function ticksFor(max: number) {
  if (max <= 0) return [0, 1];
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
  const ticks = [0];
  while (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
}

export function ValueChart({
  points,
  label,
  paid,
}: {
  points: ChartPoint[];
  label: string;
  paid?: number | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);
  const titleId = useId();

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  if (points.length === 0) return null;

  const first = time(points[0].date);
  const last = time(points[points.length - 1].date);
  const ticks = ticksFor(Math.max(...points.map((p) => p.high ?? p.value), paid ?? 0));
  const top = ticks[ticks.length - 1];
  const plotRight = width - PAD.right;
  const plotBottom = HEIGHT - PAD.bottom;

  const x = (date: string) =>
    first === last
      ? (PAD.left + plotRight) / 2
      : PAD.left + ((time(date) - first) / (last - first)) * (plotRight - PAD.left);
  const y = (value: number) => plotBottom - (value / top) * (plotBottom - PAD.top);

  const line = points.map((p, i) => `${i ? "L" : "M"}${x(p.date)},${y(p.value)}`).join("");
  const band =
    points.some((p) => p.low != null || p.high != null) && points.length > 1
      ? points.map((p, i) => `${i ? "L" : "M"}${x(p.date)},${y(p.high ?? p.value)}`).join("") +
        points.toReversed().map((p) => `L${x(p.date)},${y(p.low ?? p.value)}`).join("") +
        "Z"
      : null;
  const showDots = points.length <= 24;
  const current = active === null ? null : points[active];

  function pick(clientX: number) {
    const left = box.current!.getBoundingClientRect().left;
    let nearest = 0;
    points.forEach((p, i) => {
      if (Math.abs(x(p.date) - (clientX - left)) < Math.abs(x(points[nearest].date) - (clientX - left))) {
        nearest = i;
      }
    });
    setActive(nearest);
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    setActive((index) => Math.min(points.length - 1, Math.max(0, (index ?? points.length - 1) + move)));
  }

  return (
    <div
      ref={box}
      className="relative"
      tabIndex={0}
      role="group"
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
      onBlur={() => setActive(null)}
      onPointerMove={(event) => pick(event.clientX)}
      onPointerDown={(event) => pick(event.clientX)}
      onPointerLeave={() => setActive(null)}
    >
      <p id={titleId} className="mb-1 text-muted">
        {label}
      </p>
      <svg width="100%" height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} aria-hidden className="block touch-pan-y">
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={plotRight} y1={y(tick)} y2={y(tick)} className="stroke-line" />
            <text x={PAD.left - 8} y={y(tick)} dy="0.35em" textAnchor="end" className="fill-muted text-xs tabular-nums">
              {money(tick)}
            </text>
          </g>
        ))}
        {band && <path d={band} className="fill-accent" opacity={0.12} />}
        {paid != null && (
          <>
            <line
              x1={PAD.left}
              x2={plotRight}
              y1={y(paid)}
              y2={y(paid)}
              className="stroke-muted"
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
            <text x={PAD.left + 4} y={y(paid) - 6} className="fill-muted text-xs">
              Paid {money(paid)}
            </text>
          </>
        )}
        <path d={line} fill="none" className="stroke-accent" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {current && (
          <line x1={x(current.date)} x2={x(current.date)} y1={PAD.top} y2={plotBottom} className="stroke-muted" />
        )}
        {points.map((p, i) =>
          showDots || i === active ? (
            <circle
              key={`${p.date}-${i}`}
              cx={x(p.date)}
              cy={y(p.value)}
              r={i === active ? 6 : 4}
              className="fill-accent stroke-surface"
              strokeWidth={2}
            />
          ) : null,
        )}
        {first === last ? (
          <text x={(PAD.left + plotRight) / 2} y={HEIGHT - 8} textAnchor="middle" className="fill-muted text-xs">
            {shortDate(points[0].date)}
          </text>
        ) : (
          <>
            <text x={PAD.left} y={HEIGHT - 8} className="fill-muted text-xs">
              {shortDate(points[0].date)}
            </text>
            <text x={plotRight} y={HEIGHT - 8} textAnchor="end" className="fill-muted text-xs">
              {shortDate(points[points.length - 1].date)}
            </text>
          </>
        )}
      </svg>
      <div aria-live="polite">
        {current && (
          <div
            className="pointer-events-none absolute top-8 z-10 w-max max-w-52 rounded-md border border-line bg-surface px-3 py-2 text-sm shadow-lg"
            style={
              x(current.date) > width / 2
                ? { right: width - x(current.date) + 12 }
                : { left: x(current.date) + 12 }
            }
          >
            <p className="font-semibold">{money(current.value)}</p>
            {current.low != null && current.high != null && (
              <p>
                {money(current.low)} to {money(current.high)}
              </p>
            )}
            <p className="text-muted">
              {shortDate(current.date)}
              {current.detail && `, ${current.detail}`}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
