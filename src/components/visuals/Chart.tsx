import type { ChartSpec } from "@/lib/visuals";
import { seriesColor } from "./series";

const W = 640;
const H = 320;
const M = { top: 16, right: 16, bottom: 52, left: 52 };

/** A bar chart (bars side by side for each x value) or a line chart, with its axes and a legend. */
export function Chart({ spec }: { spec: ChartSpec }) {
  const innerW = W - M.left - M.right;
  const innerH = H - M.top - M.bottom;
  // Each series is matched to the x values; a missing value is left out rather than drawn as 0.
  const series = spec.series.map((s) => ({ name: s.name, values: spec.x.map((_, i) => s.values[i]) }));
  const all = series.flatMap((s) => s.values.filter((v): v is number => Number.isFinite(v)));
  const [lo, hi, unit] = niceRange(Math.min(0, ...all), Math.max(0, ...all));
  const y = (v: number) => M.top + innerH - ((v - lo) / (hi - lo)) * innerH;
  const band = innerW / spec.x.length;
  const xMid = (i: number) => M.left + band * (i + 0.5);
  const ticks = Array.from({ length: Math.round((hi - lo) / unit) + 1 }, (_, i) => lo + unit * i);
  const barW = Math.min(36, (band * 0.7) / series.length);

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={spec.title}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} style={{ stroke: "var(--tertiary-line)" }} />
            <text x={M.left - 8} y={y(t) + 4} textAnchor="end" fontSize={11} style={{ fill: "var(--tertiary-faint)" }}>
              {formatNumber(t)}
            </text>
          </g>
        ))}
        <line x1={M.left} x2={W - M.right} y1={y(0)} y2={y(0)} style={{ stroke: "var(--tertiary-line-strong)" }} />

        {spec.type === "bar"
          ? series.map((s, si) =>
              s.values.map((v, i) =>
                Number.isFinite(v) ? (
                  <rect
                    key={`${si}-${i}`}
                    x={xMid(i) - (barW * series.length) / 2 + si * barW}
                    y={Math.min(y(v), y(0))}
                    width={Math.max(1, barW - 2)}
                    height={Math.abs(y(v) - y(0))}
                    rx={3}
                    style={{ fill: seriesColor(si) }}
                  />
                ) : null,
              ),
            )
          : series.map((s, si) => {
              const pts = s.values.flatMap((v, i) => (Number.isFinite(v) ? [`${xMid(i)},${y(v)}`] : []));
              return (
                <g key={si}>
                  <polyline points={pts.join(" ")} fill="none" strokeWidth={2} strokeLinejoin="round" style={{ stroke: seriesColor(si) }} />
                  {s.values.map((v, i) => (Number.isFinite(v) ? <circle key={i} cx={xMid(i)} cy={y(v)} r={3} style={{ fill: seriesColor(si) }} /> : null))}
                </g>
              );
            })}

        {spec.x.map((label, i) => (
          <text key={i} x={xMid(i)} y={H - M.bottom + 18} textAnchor="middle" fontSize={11} style={{ fill: "var(--tertiary-muted)" }}>
            {label.length > 14 ? `${label.slice(0, 13)}…` : label}
          </text>
        ))}
        {spec.xLabel && (
          <text x={M.left + innerW / 2} y={H - 8} textAnchor="middle" fontSize={11.5} style={{ fill: "var(--tertiary-faint)" }}>
            {spec.xLabel}
          </text>
        )}
        {spec.yLabel && (
          <text transform={`translate(14 ${M.top + innerH / 2}) rotate(-90)`} textAnchor="middle" fontSize={11.5} style={{ fill: "var(--tertiary-faint)" }}>
            {spec.yLabel}
          </text>
        )}
      </svg>
      {series.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-tertiary-muted">
          {series.map((s, si) => (
            <span key={si} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full" style={{ background: seriesColor(si) }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** A range from `lo` to `hi` widened to round numbers, and the round step between its ticks
 *  (at most about five of them), so the axis reads cleanly and 0 is always a tick. */
function niceRange(lo: number, hi: number): [number, number, number] {
  if (hi === lo) return [lo, lo + 1, 1];
  const step = 10 ** Math.floor(Math.log10((hi - lo) / 4));
  const units = [1, 2, 2.5, 5, 10, 20].map((m) => m * step);
  const unit = units.find((u) => Math.ceil(hi / u) - Math.floor(lo / u) <= 5) ?? step * 50;
  return [Math.floor(lo / unit) * unit, Math.ceil(hi / unit) * unit, unit];
}

const formatNumber = (v: number) => (Math.abs(v) >= 1000 ? v.toLocaleString(undefined, { maximumFractionDigits: 0 }) : String(Number(v.toPrecision(4))));
