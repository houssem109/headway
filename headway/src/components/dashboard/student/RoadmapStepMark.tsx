import { Check } from "lucide-react";

export type RoadmapMarkState = "done" | "current" | "todo";

export function RoadmapStepMark({
  state,
  tone = "light",
}: {
  state: RoadmapMarkState;
  tone?: "light" | "dark";
}) {
  if (state === "done") {
    return (
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#22a35a] text-white">
        <Check className="h-4 w-4" strokeWidth={3} />
      </span>
    );
  }

  if (state === "current") {
    return (
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-[3px] border-[#f0a202] bg-white">
        <span className="block h-2.5 w-2.5 rounded-full bg-[#f0a202]" />
      </span>
    );
  }

  return (
    <span
      className={`box-border inline-block h-7 w-7 shrink-0 rounded-full border-2 ${
        tone === "dark" ? "border-[#c5d5cb] bg-transparent" : "border-[#b7c4bc] bg-white"
      }`}
    />
  );
}

export function roadmapMarkState(
  status: string,
  current: boolean,
  locked: boolean,
): RoadmapMarkState {
  if (status === "completed") return "done";
  if (current && !locked) return "current";
  return "todo";
}
