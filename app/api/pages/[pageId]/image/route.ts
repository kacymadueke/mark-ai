import { readFileSync, existsSync } from "node:fs";
import { extname, join } from "node:path";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { randomBytes } from "node:crypto";
import { getDb, UPLOAD_DIR, type PageRow } from "@/src/lib/db.ts";

export const runtime = "nodejs";

function mimeFor(ext: string): string {
  if (ext === ".png") return "image/png";
  if (ext === ".heic") return "image/jpeg";
  return "image/jpeg";
}

export async function GET(_req: Request, { params }: { params: Promise<{ pageId: string }> }) {
  const { pageId } = await params;
  const db = getDb();
  const page = db.prepare("SELECT * FROM script_pages WHERE id = ?").get(pageId) as PageRow | undefined;
  if (!page) return new Response("Not found", { status: 404 });
  const full = join(UPLOAD_DIR, page.filename);
  if (!existsSync(full)) return new Response("Not found", { status: 404 });

  const ext = extname(page.filename).toLowerCase();
  let data: Buffer;
  if (ext === ".heic") {
    const out = join(tmpdir(), `mark-${randomBytes(6).toString("hex")}.jpg`);
    execFileSync("sips", ["-s", "format", "jpeg", full, "--out", out]);
    data = readFileSync(out);
    try { require("node:fs").unlinkSync(out); } catch {}
  } else {
    data = readFileSync(full);
  }
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": mimeFor(ext),
      "Cache-Control": "private, max-age=60",
    },
  });
}
