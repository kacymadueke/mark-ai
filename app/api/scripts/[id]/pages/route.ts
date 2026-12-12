import { NextResponse } from "next/server";
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { extname, join } from "node:path";
import { getDb, newId, now, UPLOAD_DIR, type ScriptRow } from "@/src/lib/db.ts";

export const runtime = "nodejs";

const ALLOWED_EXT = new Set([".jpg", ".jpeg", ".png", ".heic"]);

function extFor(name: string, mime: string): string {
  const fromName = extname(name).toLowerCase();
  if (ALLOWED_EXT.has(fromName)) return fromName;
  if (mime === "image/jpeg") return ".jpg";
  if (mime === "image/png") return ".png";
  if (mime === "image/heic") return ".heic";
  return "";
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const script = db.prepare("SELECT * FROM scripts WHERE id = ?").get(id) as ScriptRow | undefined;
  if (!script) return NextResponse.json({ error: "Script not found" }, { status: 404 });

  const form = await req.formData();
  const file = form.get("photo");
  if (!(file instanceof File)) return NextResponse.json({ error: "No photo" }, { status: 400 });

  const ext = extFor(file.name, file.type);
  if (!ext) return NextResponse.json({ error: `Unsupported file type: ${file.name}` }, { status: 400 });

  if (!existsSync(UPLOAD_DIR)) mkdirSync(UPLOAD_DIR, { recursive: true });
  const pageId = newId("pg");
  const filename = `${pageId}${ext}`;
  const arrayBuf = await file.arrayBuffer();
  writeFileSync(join(UPLOAD_DIR, filename), Buffer.from(arrayBuf));

  const maxIdx = db
    .prepare("SELECT COALESCE(MAX(order_index), -1) AS mx FROM script_pages WHERE script_id = ?")
    .get(id) as { mx: number };

  db.prepare(
    "INSERT INTO script_pages (id, script_id, filename, order_index, created_at) VALUES (?, ?, ?, ?, ?)",
  ).run(pageId, id, filename, maxIdx.mx + 1, now());

  if (script.status === "not_submitted") {
    db.prepare("UPDATE scripts SET status = 'photo_added' WHERE id = ?").run(id);
  }

  return NextResponse.json({ id: pageId });
}
