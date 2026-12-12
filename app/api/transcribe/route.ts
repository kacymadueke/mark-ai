import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { writeFileSync, mkdirSync, existsSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { randomBytes } from "node:crypto";
import { prepareImage } from "@/src/lib/image.ts";
import { readPage } from "@/src/lib/read-page.ts";

export const runtime = "nodejs";

const ALLOWED = new Set([".jpg", ".jpeg", ".png", ".heic"]);

export async function POST(req: Request) {
  const form = await req.formData();
  const file = form.get("photo");
  if (!(file instanceof File)) return NextResponse.json({ error: "No photo" }, { status: 400 });
  const ext = (extname(file.name).toLowerCase() || "") as string;
  const useExt = ALLOWED.has(ext) ? ext : ".jpg";

  const t = tmpdir();
  if (!existsSync(t)) mkdirSync(t, { recursive: true });
  const tmp = join(t, `mark-${randomBytes(6).toString("hex")}${useExt}`);
  writeFileSync(tmp, Buffer.from(await file.arrayBuffer()));

  try {
    const prep = prepareImage(tmp);
    try {
      const client = new Anthropic();
      const { transcription } = await readPage(prep, client);
      const text = transcription.answers.map((a) => `${a.question}. ${a.text}`).join("\n\n");
      return NextResponse.json({ text, transcription });
    } finally {
      prep.cleanup();
    }
  } finally {
    try { unlinkSync(tmp); } catch {}
  }
}
