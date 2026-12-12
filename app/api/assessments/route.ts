import { NextResponse } from "next/server";
import { getDb, newId, now, type ScriptStatus } from "@/src/lib/db.ts";
import { listStudentsForClass, getClass } from "@/src/lib/queries.ts";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = (await req.json()) as {
    class_id: string;
    name: string;
    kind: string;
    total_marks: number;
    guide_text: string;
    paper_text?: string | null;
    policy: "strict" | "lenient";
  };

  if (!body.class_id || !body.name || !body.guide_text || !body.policy) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }
  const cls = getClass(body.class_id);
  if (!cls) return NextResponse.json({ error: "Class not found" }, { status: 404 });

  const db = getDb();
  const assessmentId = newId("asm");
  db.prepare(
    `INSERT INTO assessments (id, class_id, name, kind, total_marks, paper_text, guide_text, policy, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    assessmentId,
    body.class_id,
    body.name,
    body.kind || "Test",
    Number(body.total_marks) || 0,
    body.paper_text ?? null,
    body.guide_text,
    body.policy,
    now(),
  );

  const students = listStudentsForClass(body.class_id);
  const initial: ScriptStatus = "not_submitted";
  const insertScript = db.prepare(
    "INSERT INTO scripts (id, assessment_id, student_id, status, created_at) VALUES (?, ?, ?, ?, ?)",
  );
  for (const s of students) {
    insertScript.run(newId("scr"), assessmentId, s.id, initial, now());
  }

  return NextResponse.json({ id: assessmentId });
}
