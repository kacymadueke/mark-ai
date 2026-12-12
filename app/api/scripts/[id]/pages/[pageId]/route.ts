import { NextResponse } from "next/server";
import { unlinkSync, existsSync } from "node:fs";
import { join } from "node:path";
import { getDb, UPLOAD_DIR, type PageRow, type ScriptRow } from "@/src/lib/db.ts";

export const runtime = "nodejs";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string; pageId: string }> }) {
  const { id, pageId } = await params;
  const db = getDb();
  const page = db.prepare("SELECT * FROM script_pages WHERE id = ? AND script_id = ?").get(pageId, id) as PageRow | undefined;
  if (!page) return NextResponse.json({ error: "Page not found" }, { status: 404 });

  const full = join(UPLOAD_DIR, page.filename);
  if (existsSync(full)) {
    try { unlinkSync(full); } catch {}
  }
  db.prepare("DELETE FROM script_pages WHERE id = ?").run(pageId);

  const remaining = db
    .prepare("SELECT COUNT(*) AS n FROM script_pages WHERE script_id = ?")
    .get(id) as { n: number };
  const script = db.prepare("SELECT * FROM scripts WHERE id = ?").get(id) as ScriptRow;
  if (remaining.n === 0 && (script.status === "photo_added" || script.status === "marking" || script.status === "needs_review")) {
    db.prepare("UPDATE scripts SET status = 'not_submitted' WHERE id = ?").run(id);
    db.prepare("DELETE FROM marks WHERE script_id = ?").run(id);
  }

  return NextResponse.json({ ok: true });
}
