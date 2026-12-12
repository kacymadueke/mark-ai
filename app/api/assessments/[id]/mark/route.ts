import { NextResponse } from "next/server";
import { getDb } from "@/src/lib/db.ts";
import { enqueueScripts } from "@/src/lib/queue.ts";

export const runtime = "nodejs";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const rows = db.prepare(
    `SELECT id FROM scripts WHERE assessment_id = ? AND status IN ('photo_added','needs_review')`,
  ).all(id) as { id: string }[];
  const ids = rows.map((r) => r.id);
  enqueueScripts(ids);
  return NextResponse.json({ enqueued: ids.length });
}
