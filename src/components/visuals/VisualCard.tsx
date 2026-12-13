import { X } from "lucide-react";
import type { Visual } from "@/lib/visuals";
import { IconButton } from "../ui";
import { Chart } from "./Chart";
import { ConceptMap } from "./ConceptMap";

/** One picture with its title and caption. Each kind of picture has its own drawing component. */
export function VisualCard({ visual, onDelete }: { visual: Visual; onDelete: () => void }) {
  const { spec } = visual;
  return (
    <figure className="animate-pop-in m-0 rounded-[18px] border border-tertiary-line bg-quaternary-card p-5 shadow-soft">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-semibold">{spec.title}</h3>
          {spec.caption && <figcaption className="mt-1 text-[13px] leading-relaxed text-tertiary-muted">{spec.caption}</figcaption>}
        </div>
        <IconButton label="Remove this picture" onClick={onDelete} className="-mt-1 -mr-1">
          <X className="size-4" />
        </IconButton>
      </div>
      <div className="mt-4">{spec.kind === "concept-map" ? <ConceptMap spec={spec} /> : <Chart spec={spec} />}</div>
    </figure>
  );
}
