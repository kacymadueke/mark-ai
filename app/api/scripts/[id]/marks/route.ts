import { NextResponse } from "next/server";
import { getDb, newId, now } from "@/src/lib/db.ts";
import { getMarks } from "@/src/lib/queries.ts";

export const runtime = "nodejs";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json()) as { question: string; delta: number };
  if (!body.question || typeof body.delta !== "number") {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }
  const bundle = getMarks(id);
  if (!bundle) return NextResponse.json({ error: "Marks not found" }, { status: 404 });

  const idx = bundle.perQuestion.findIndex((q) => q.question === body.question);
  if (idx < 0) return NextResponse.json({ error: "Question not found" }, { status: 404 });

  const q = bundle.perQuestion[idx]!;
  const newAwarded = Math.min(q.max_marks, Math.max(0, +(q.awarded + body.delta).toFixed(2)));
  if (newAwarded === q.awarded) return NextResponse.json({ awarded: q.awarded, total: bundle.row.total });

  const db = getDb();
  const newPQ = bundle.perQuestion.map((pq, i) => (i === idx ? { ...pq, awarded: newAwarded } : pq));
  const newTotal = +newPQ.reduce((s, x) => s + x.awarded, 0).toFixed(2);

  db.prepare(
    "UPDATE marks SET per_question_json = ?, total = ?, updated_at = ? WHERE script_id = ?",
  ).run(JSON.stringify(newPQ), newTotal, now(), id);

  db.prepare(
    "INSERT INTO mark_audit (id, script_id, question, old_awarded, new_awarded, changed_by, changed_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run(newId("aud"), id, body.question, q.awarded, newAwarded, "teacher", now());

  return NextResponse.json({ awarded: newAwarded, total: newTotal });
}
