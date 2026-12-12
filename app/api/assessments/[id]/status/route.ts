import { NextResponse } from "next/server";
import { getDb } from "@/src/lib/db.ts";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const rows = db.prepare(
    `SELECT s.id AS script_id, s.student_id, s.status, m.total, m.max_total
     FROM scripts s LEFT JOIN marks m ON m.script_id = s.id
     WHERE s.assessment_id = ?`,
  ).all(id) as { script_id: string; student_id: string; status: string; total: number | null; max_total: number | null }[];
  return NextResponse.json({ scripts: rows });
}
