import { z } from "zod";

/**
 * The pictures the AI can make from a set of notes. The AI never writes code or markup: it writes
 * one of these shapes as JSON, the shape is checked here, and src/components/visuals draws it.
 * That keeps the window's no-eval rule and lets every picture follow the app's palette.
 *
 * To add a kind of picture: add its schema to `VisualSpec` below, describe it in `VISUAL_SHAPES`
 * so the AI knows it exists, and add a component for it in src/components/visuals.
 */

const conceptMap = z.object({
  kind: z.literal("concept-map"),
  title: z.string(),
  /** One or two sentences on what the map shows. */
  caption: z.string().default(""),
  nodes: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        /** Nodes in the same group share a colour. */
        group: z.string().default(""),
      }),
    )
    .min(2)
    .max(24),
  edges: z.array(z.object({ from: z.string(), to: z.string(), label: z.string().default("") })).max(48),
});

const chart = z.object({
  kind: z.literal("chart"),
  title: z.string(),
  caption: z.string().default(""),
  type: z.enum(["bar", "line"]),
  xLabel: z.string().default(""),
  yLabel: z.string().default(""),
  /** Every series uses the same x values, in the same order. */
  x: z.array(z.string()).min(1).max(40),
  series: z
    .array(z.object({ name: z.string(), values: z.array(z.number()) }))
    .min(1)
    .max(6),
});

export const VisualSpec = z.discriminatedUnion("kind", [conceptMap, chart]);
export type VisualSpec = z.infer<typeof VisualSpec>;
export type ConceptMapSpec = z.infer<typeof conceptMap>;
export type ChartSpec = z.infer<typeof chart>;

/** A picture made for a note and saved with it. */
export interface Visual {
  id: string;
  noteId: string;
  spec: VisualSpec;
  createdAt: number;
}

/** The JSON shapes, as shown to the AI. Keep in step with the schemas above. */
export const VISUAL_SHAPES = `{
  "visuals": [
    {
      "kind": "concept-map",
      "title": "short title",
      "caption": "one or two sentences on what it shows",
      "nodes": [{ "id": "a", "label": "Idea", "group": "optional group name" }],
      "edges": [{ "from": "a", "to": "b", "label": "how they relate" }]
    },
    {
      "kind": "chart",
      "title": "short title",
      "caption": "one or two sentences on what it shows",
      "type": "bar or line",
      "xLabel": "what the x axis is",
      "yLabel": "what the y axis is",
      "x": ["first x value", "second x value"],
      "series": [{ "name": "series name", "values": [1, 2] }]
    }
  ]
}`;

/** A saved picture read back, or null if it no longer fits any shape. */
export function parseVisual(json: string): VisualSpec | null {
  try {
    const parsed = VisualSpec.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
