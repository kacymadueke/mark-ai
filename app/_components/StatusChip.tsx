import type { ScriptStatus } from "@/src/lib/db.ts";

const LABEL: Record<ScriptStatus, string> = {
  not_submitted: "Not submitted",
  photo_added: "Photo added",
  marking: "Marking…",
  needs_review: "Needs review",
  approved: "Approved",
};

const STYLE: Record<ScriptStatus, string> = {
  not_submitted: "bg-paper-100 text-ink-500",
  photo_added: "bg-paper-100 text-ink-700",
  marking: "bg-accent-50 text-accent-700",
  needs_review: "bg-warn-50 text-warn-500",
  approved: "bg-accent-500 text-white",
};

export function StatusChip({ status }: { status: ScriptStatus }) {
  return <span className={`chip ${STYLE[status]}`}>{LABEL[status]}</span>;
}
