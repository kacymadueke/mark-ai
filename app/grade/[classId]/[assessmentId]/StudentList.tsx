"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { StatusChip } from "../../../_components/StatusChip";
import type { ScriptStatus } from "@/src/lib/db.ts";

type Row = {
  scriptId: string;
  studentId: string;
  studentName: string;
  status: ScriptStatus;
  pageCount: number;
  firstPageId: string | null;
  total: number | null;
  maxTotal: number | null;
};

export function StudentList({
  classId,
  assessmentId,
  initial,
}: {
  classId: string;
  assessmentId: string;
  initial: Row[];
}) {
  const [rows, setRows] = useState<Row[]>(initial);
  const [marking, setMarking] = useState(false);
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activePoll = useRef(false);

  const toMark = rows.filter((r) => r.status === "photo_added" || r.status === "needs_review").length;
  const active = rows.some((r) => r.status === "marking");
  const allApproved = rows.length > 0 && rows.every((r) => r.status === "approved");

  useEffect(() => {
    if (!active && !activePoll.current) return;
    if (active) activePoll.current = true;
    const poll = async () => {
      try {
        const res = await fetch(`/api/assessments/${assessmentId}/status`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { scripts: { script_id: string; status: ScriptStatus; total: number | null; max_total: number | null }[] };
        setRows((prev) => prev.map((r) => {
          const u = data.scripts.find((s) => s.script_id === r.scriptId);
          if (!u) return r;
          return { ...r, status: u.status, total: u.total, maxTotal: u.max_total };
        }));
        const stillActive = data.scripts.some((s) => s.status === "marking");
        if (stillActive) {
          pollTimer.current = setTimeout(poll, 2000);
        } else {
          activePoll.current = false;
        }
      } catch {
        pollTimer.current = setTimeout(poll, 2000);
      }
    };
    poll();
    return () => {
      if (pollTimer.current) clearTimeout(pollTimer.current);
    };
  }, [active, assessmentId]);

  async function mark() {
    setMarking(true);
    try {
      await fetch(`/api/assessments/${assessmentId}/mark`, { method: "POST" });
      setRows((prev) => prev.map((r) =>
        r.status === "photo_added" || r.status === "needs_review" ? { ...r, status: "marking" as ScriptStatus } : r,
      ));
    } finally {
      setMarking(false);
    }
  }

  return (
    <div className="space-y-6">
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.scriptId}>
            <Link
              href={`/grade/${classId}/${assessmentId}/student/${r.studentId}`}
              className="flex items-center gap-3 card active:bg-paper-100"
            >
              <Thumb pageId={r.firstPageId} />
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">{r.studentName}</div>
                <div className="text-sm text-ink-500">
                  {r.status === "approved" || r.status === "needs_review"
                    ? r.total != null && r.maxTotal != null
                      ? `${r.total}/${r.maxTotal}`
                      : ""
                    : r.pageCount > 0
                      ? `${r.pageCount} page${r.pageCount === 1 ? "" : "s"}`
                      : "Tap to add a photo"}
                </div>
              </div>
              <StatusChip status={r.status} />
            </Link>
          </li>
        ))}
      </ul>

      <StickyBar>
        {allApproved ? (
          <Link href={`/grade/${classId}/${assessmentId}/summary`} className="btn-primary w-full">
            See class summary
          </Link>
        ) : (
          <button
            type="button"
            onClick={mark}
            disabled={marking || active || toMark === 0}
            className="btn-primary w-full"
          >
            {active ? "Marking in progress…" : toMark === 0 ? "Add photos to start" : `Mark ${toMark} script${toMark === 1 ? "" : "s"}`}
          </button>
        )}
      </StickyBar>
    </div>
  );
}

function StickyBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 px-5 pb-5 pt-3 bg-gradient-to-t from-paper-50 via-paper-50 to-transparent">
      <div className="mx-auto w-full max-w-[420px]">{children}</div>
    </div>
  );
}

function Thumb({ pageId }: { pageId: string | null }) {
  if (!pageId) {
    return <div className="w-12 h-12 rounded-xl bg-paper-100 border border-paper-200" />;
  }
  return (
    <img
      src={`/api/pages/${pageId}/image`}
      alt=""
      className="w-12 h-12 rounded-xl object-cover border border-paper-200"
    />
  );
}
