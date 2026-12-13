import { useMemo } from "react";
import type { ConceptMapSpec } from "@/lib/visuals";
import { seriesColor, seriesSoft } from "./series";

const W = 640;
const H = 420;
const PAD = 16;
const NODE_H = 30;
/** A rough width for a node's label at 12.5px; good enough to keep boxes from spilling out. */
const nodeWidth = (label: string) => Math.min(190, 24 + label.length * 7);

/**
 * A concept map: ideas as boxes, relations as lines between them. Laid out with a small
 * force-directed pass (connected ideas pull together, all ideas push apart), seeded the same way
 * every time so a saved map always looks the same.
 */
export function ConceptMap({ spec }: { spec: ConceptMapSpec }) {
  const layout = useMemo(() => place(spec), [spec]);
  const groups = useMemo(() => [...new Set(spec.nodes.map((n) => n.group))], [spec]);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={spec.title}>
      {spec.edges.map((e, i) => {
        const a = layout.get(e.from);
        const b = layout.get(e.to);
        if (!a || !b) return null;
        return (
          <g key={i}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} style={{ stroke: "var(--tertiary-line-strong)" }} strokeWidth={1.5} />
            {e.label && (
              <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 4} textAnchor="middle" fontSize={10.5} style={{ fill: "var(--tertiary-faint)" }}>
                {e.label}
              </text>
            )}
          </g>
        );
      })}
      {spec.nodes.map((n) => {
        const p = layout.get(n.id)!;
        const w = nodeWidth(n.label);
        const group = groups.indexOf(n.group);
        const color = seriesColor(group);
        return (
          <g key={n.id}>
            <rect
              x={p.x - w / 2}
              y={p.y - NODE_H / 2}
              width={w}
              height={NODE_H}
              rx={NODE_H / 2}
              style={{ fill: seriesSoft(group), stroke: color }}
              strokeWidth={1.2}
            />
            <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize={12.5} fontWeight={500} style={{ fill: "var(--tertiary)" }}>
              {n.label.length > 26 ? `${n.label.slice(0, 25)}…` : n.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

type Point = { x: number; y: number };

function place(spec: ConceptMapSpec): Map<string, Point> {
  const n = spec.nodes.length;
  // Start on a circle, in the order the AI listed them, so the result doesn't change between runs.
  const pos = spec.nodes.map((_, i) => ({
    x: Math.cos((2 * Math.PI * i) / n) * 150,
    y: Math.sin((2 * Math.PI * i) / n) * 110,
  }));
  const index = new Map(spec.nodes.map((node, i) => [node.id, i]));
  const links = spec.edges.flatMap((e) => {
    const a = index.get(e.from);
    const b = index.get(e.to);
    return a === undefined || b === undefined ? [] : [[a, b] as const];
  });
  const k = Math.sqrt((W * H) / Math.max(n, 1)) * 0.55;
  let temp = 60;
  for (let step = 0; step < 300; step++) {
    const move = pos.map(() => ({ x: 0, y: 0 }));
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = pos[i].x - pos[j].x;
        const dy = pos[i].y - pos[j].y;
        const d = Math.max(Math.hypot(dx, dy), 0.01);
        const f = (k * k) / d;
        move[i].x += (dx / d) * f;
        move[i].y += (dy / d) * f;
        move[j].x -= (dx / d) * f;
        move[j].y -= (dy / d) * f;
      }
    }
    for (const [a, b] of links) {
      const dx = pos[a].x - pos[b].x;
      const dy = pos[a].y - pos[b].y;
      const d = Math.max(Math.hypot(dx, dy), 0.01);
      const f = (d * d) / k;
      move[a].x -= (dx / d) * f;
      move[a].y -= (dy / d) * f;
      move[b].x += (dx / d) * f;
      move[b].y += (dy / d) * f;
    }
    for (let i = 0; i < n; i++) {
      // A gentle pull to the middle keeps unconnected ideas from drifting off.
      move[i].x -= pos[i].x * 0.05;
      move[i].y -= pos[i].y * 0.05;
      const d = Math.max(Math.hypot(move[i].x, move[i].y), 0.01);
      pos[i].x += (move[i].x / d) * Math.min(d, temp);
      pos[i].y += (move[i].y / d) * Math.min(d, temp);
    }
    temp *= 0.985;
  }

  // Fit the centres into the picture, leaving room for the widest box at each side, and keep
  // every box inside in case one is wider than its neighbours' room.
  const half = Math.max(...spec.nodes.map((node) => nodeWidth(node.label) / 2));
  const xs = pos.map((p) => p.x);
  const ys = pos.map((p) => p.y);
  const fit = (v: number, lo: number, hi: number, min: number, max: number) => (hi - lo < 1 ? (min + max) / 2 : min + ((v - lo) / (hi - lo)) * (max - min));
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const out = new Map<string, Point>();
  spec.nodes.forEach((node, i) => {
    const w = nodeWidth(node.label) / 2;
    const x = fit(pos[i].x, x0, x1, PAD + half, W - PAD - half);
    const y = fit(pos[i].y, y0, y1, PAD + NODE_H / 2, H - PAD - NODE_H / 2);
    out.set(node.id, { x: Math.min(Math.max(x, PAD + w), W - PAD - w), y });
  });
  return out;
}
