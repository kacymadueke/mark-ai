import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "../../../../_components/BackLink";
import { getAssessment, getClass, getMarks, listStudentsForAssessment } from "@/src/lib/queries.ts";
import { getDb } from "@/src/lib/db.ts";

export const dynamic = "force-dynamic";

export default async function SummaryPage({ params }: { params: Promise<{ classId: string; assessmentId: string }> }) {
  const { classId, assessmentId } = await params;
  const cls = getClass(classId);
  const assessment = getAssessment(assessmentId);
  if (!cls || !assessment) notFound();
  const rows = listStudentsForAssessment(assessmentId);
  const marked = rows.filter((r) => r.total != null);
  const totals = marked.map((r) => r.total!);

  const avg = totals.length ? totals.reduce((a, b) => a + b, 0) / totals.length : 0;
  const high = totals.length ? Math.max(...totals) : 0;
  const low = totals.length ? Math.min(...totals) : 0;

  const byQuestion = new Map<string, { wrongCount: number; totalCount: number; max: number }>();
  const notes: string[] = [];
  for (const r of marked) {
    const bundle = getMarks(r.script.id);
    if (!bundle) continue;
    if (bundle.row.class_note) notes.push(bundle.row.class_note);
    for (const q of bundle.perQuestion) {
      const prev = byQuestion.get(q.question) ?? { wrongCount: 0, totalCount: 0, max: q.max_marks };
      prev.totalCount += 1;
      if (q.max_marks > 0 && q.awarded / q.max_marks < 0.5) prev.wrongCount += 1;
      byQuestion.set(q.question, prev);
    }
  }
  let worstQ: { q: string; pct: number } | null = null;
  for (const [q, s] of byQuestion) {
    if (s.totalCount === 0) continue;
    const pct = s.wrongCount / s.totalCount;
    if (!worstQ || pct > worstQ.pct) worstQ = { q, pct };
  }

  const db = getDb();
  const costRow = db.prepare(
    `SELECT COALESCE(SUM(m.cost_usd), 0) AS total_cost, COALESCE(SUM(m.in_tokens), 0) AS in_tok, COALESCE(SUM(m.out_tokens), 0) AS out_tok
     FROM marks m JOIN scripts s ON s.id = m.script_id WHERE s.assessment_id = ?`,
  ).get(assessmentId) as { total_cost: number; in_tok: number; out_tok: number };

  return (
    <div className="space-y-6">
      <BackLink href={`/grade/${classId}/${assessmentId}`} label={assessment.name} />
      <header>
        <h1 className="text-2xl font-semibold">Class summary</h1>
        <p className="text-ink-500">{cls.year} {cls.name} · {assessment.name}</p>
      </header>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Average" value={totals.length ? avg.toFixed(1) : "—"} />
        <Stat label="Highest" value={totals.length ? String(high) : "—"} />
        <Stat label="Lowest" value={totals.length ? String(low) : "—"} />
      </div>

      {worstQ ? (
        <div className="card">
          <div className="text-ink-500 text-sm">Most missed</div>
          <div className="text-lg font-semibold">Question {worstQ.q}</div>
          <div className="text-ink-500 text-sm">
            {Math.round(worstQ.pct * 100)}% of students scored under half.
          </div>
        </div>
      ) : null}

      {notes.length ? (
        <div className="card space-y-1">
          <div className="text-ink-500 text-sm">Class notes</div>
          <ul className="text-sm list-disc list-inside space-y-1">
            {Array.from(new Set(notes)).map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.script.id}>
            <Link
              href={`/grade/${classId}/${assessmentId}/review/${r.script.id}`}
              className="flex items-center justify-between gap-3 card active:bg-paper-100"
            >
              <span className="truncate">{r.student.name}</span>
              <span className="font-semibold">{r.total != null ? `${r.total}/${r.maxTotal}` : "—"}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="text-xs text-ink-300 text-right">
        {costRow.in_tok + costRow.out_tok} tokens · ~${costRow.total_cost.toFixed(4)}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-4 text-center">
      <div className="text-ink-500 text-xs">{label}</div>
      <div className="text-2xl font-semibold">{value}</div>
    </div>
  );
}
