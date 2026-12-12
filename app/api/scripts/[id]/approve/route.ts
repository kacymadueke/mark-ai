import { NextResponse } from "next/server";
import { getDb, now } from "@/src/lib/db.ts";

export const runtime = "nodejs";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  db.prepare("UPDATE scripts SET status = 'approved', approved_at = ? WHERE id = ?").run(now(), id);
  return NextResponse.json({ ok: true });
}
