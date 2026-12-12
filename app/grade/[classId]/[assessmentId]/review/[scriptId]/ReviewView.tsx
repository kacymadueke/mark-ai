"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PerQuestion } from "@/src/lib/mark.ts";

type Initial = {
  perQuestion: PerQuestion[];
  total: number;
  maxTotal: number;
  classNote: string;
};

const DEDUCTION_LABEL: Record<string, string> = {
  wrong_question: "Wrong question",
  sign_error: "Sign error",
  arithmetic_error: "Arithmetic",
  unfinished: "Unfinished",
  missing_point: "Missing point",
  other: "Other",
};

export function ReviewView({
  classId,
  assessmentId,
  scriptId,
  studentName,
  isApproved,
  pageIds,
  initial,
}: {
  classId: string;
  assessmentId: string;
  scriptId: string;
  studentName: string;
  isApproved: boolean;
  pageIds: string[];
  initial: Initial;
}) {
  const router = useRouter();
  const [perQuestion, setPerQuestion] = useState<PerQuestion[]>(initial.perQuestion);
  const [total, setTotal] = useState<number>(initial.total);
  const [pending, setPending] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);
  const [zoomPage, setZoomPage] = useState<string | null>(null);

  async function adjust(question: string, delta: number) {
    setPending(question);
    try {
      const res = await fetch(`/api/scripts/${scriptId}/marks`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, delta }),
      });
      if (res.ok) {
        const data = (await res.json()) as { awarded: number; total: number };
        setPerQuestion((prev) => prev.map((q) => (q.question === question ? { ...q, awarded: data.awarded } : q)));
        setTotal(data.total);
      }
    } finally {
      setPending(null);
    }
  }

  async function approve() {
    setApproving(true);
    try {
      await fetch(`/api/scripts/${scriptId}/approve`, { method: "POST" });
      router.push(`/grade/${classId}/${assessmentId}`);
      router.refresh();
    } finally {
      setApproving(false);
    }
  }

  return (
    <div className="space-y-5 pb-28">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">{studentName}</h1>
        <p className="text-ink-500">Total <span className="text-ink-900 font-semibold">{round2(total)}/{round2(initial.maxTotal)}</span></p>
      </header>

      {pageIds.length ? (
        <div className="flex gap-2 overflow-x-auto -mx-5 px-5 pb-1">
          {pageIds.map((id, i) => (
            <button
              key={id}
              type="button"
              onClick={() => setZoomPage(id)}
              className="shrink-0 rounded-xl overflow-hidden border border-paper-200"
            >
              <img
                src={`/api/pages/${id}/image`}
                alt={`Page ${i + 1}`}
                className="w-40 aspect-[3/4] object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}

      {initial.classNote ? (
        <div className="card bg-accent-50 border-accent-100 text-accent-700">
          <div className="text-xs uppercase tracking-wide font-medium mb-1">Class note</div>
          <div className="text-sm">{initial.classNote}</div>
        </div>
      ) : null}

      <ul className="space-y-3">
        {perQuestion.map((q) => (
          <li key={q.question} className="card space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="text-ink-500 text-sm">Question {q.question}</div>
              <div className="font-semibold">{round2(q.awarded)}/{round2(q.max_marks)}</div>
            </div>
            <div className="text-sm">{q.reason}</div>
            {q.deductions.length ? (
              <div className="flex flex-wrap gap-1.5">
                {q.deductions.map((d, i) => (
                  <span key={i} className="chip bg-warn-50 text-warn-500" title={d.note}>
                    −{d.marks} · {DEDUCTION_LABEL[d.type] ?? d.type}
                  </span>
                ))}
              </div>
            ) : null}
            {q.needs_review ? (
              <div className="rounded-lg bg-warn-50 text-warn-500 px-3 py-2 text-sm">
                <span className="font-medium">Check this: </span>{q.review_reason}
              </div>
            ) : null}
            <div className="text-sm text-ink-500">
              <span className="font-medium text-ink-700">Next step: </span>{q.next_step}
            </div>
            {!isApproved ? (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={pending === q.question || q.awarded <= 0}
                  onClick={() => adjust(q.question, -0.5)}
                  className="w-10 h-10 rounded-full bg-paper-100 text-ink-700 text-lg active:bg-paper-200 disabled:opacity-40"
                  aria-label="Decrease"
                >−</button>
                <button
                  type="button"
                  disabled={pending === q.question || q.awarded >= q.max_marks}
                  onClick={() => adjust(q.question, 0.5)}
                  className="w-10 h-10 rounded-full bg-paper-100 text-ink-700 text-lg active:bg-paper-200 disabled:opacity-40"
                  aria-label="Increase"
                >+</button>
                <div className="text-sm text-ink-400">Adjust the mark</div>
              </div>
            ) : null}
          </li>
        ))}
      </ul>

      {!isApproved ? (
        <div className="fixed inset-x-0 bottom-0 px-5 pb-5 pt-3 bg-gradient-to-t from-paper-50 via-paper-50 to-transparent">
          <div className="mx-auto w-full max-w-[420px]">
            <button type="button" onClick={approve} disabled={approving} className="btn-primary w-full">
              {approving ? "Approving…" : "Approve"}
            </button>
          </div>
        </div>
      ) : null}

      {zoomPage ? (
        <button
          type="button"
          onClick={() => setZoomPage(null)}
          className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4"
          aria-label="Close"
        >
          <img src={`/api/pages/${zoomPage}/image`} alt="" className="max-h-full max-w-full" />
        </button>
      ) : null}
    </div>
  );
}

function round2(n: number): string {
  return Number.isInteger(n) ? String(n) : (Math.round(n * 100) / 100).toString();
}
