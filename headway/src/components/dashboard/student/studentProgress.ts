import type { StudentStepSummary } from "@/lib/forms";

export function fillCopy(template: string, values: Record<string, string | number>) {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.replaceAll(`{${key}}`, String(value)),
    template,
  );
}

export function studentProgress(steps: StudentStepSummary[]) {
  const total = steps.length;
  const completed = steps.filter((step) => step.complete).length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

  return { total, completed, percent, ready: total > 0 && completed === total };
}
