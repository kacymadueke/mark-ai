import { execFileSync } from "node:child_process";
import { unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { randomBytes } from "node:crypto";

export const MAX_LONG_EDGE = 2000;

export type PreparedImage = {
  jpegPath: string;
  mediaType: "image/jpeg" | "image/png";
  cleanup: () => void;
};

function tmpPath(ext: string): string {
  return join(tmpdir(), `mark-${randomBytes(6).toString("hex")}.${ext}`);
}

function sips(args: string[]): string {
  return execFileSync("sips", args, { encoding: "utf8" });
}

function getLongEdge(path: string): number {
  const out = sips(["-g", "pixelWidth", "-g", "pixelHeight", path]);
  const w = Number(out.match(/pixelWidth:\s*(\d+)/)?.[1] ?? 0);
  const h = Number(out.match(/pixelHeight:\s*(\d+)/)?.[1] ?? 0);
  return Math.max(w, h);
}

export function prepareImage(inputPath: string): PreparedImage {
  const ext = extname(inputPath).toLowerCase();
  const temps: string[] = [];
  const cleanup = () => {
    for (const t of temps) {
      try { unlinkSync(t); } catch {}
    }
  };

  let workingPath = inputPath;
  let mediaType: "image/jpeg" | "image/png" = ext === ".png" ? "image/png" : "image/jpeg";

  if (ext === ".heic") {
    const out = tmpPath("jpg");
    sips(["-s", "format", "jpeg", inputPath, "--out", out]);
    temps.push(out);
    workingPath = out;
    mediaType = "image/jpeg";
  } else if (ext !== ".jpg" && ext !== ".jpeg" && ext !== ".png") {
    cleanup();
    throw new Error(`Unsupported file type: ${ext}. Use .jpg, .jpeg, .png, or .heic.`);
  }

  const longEdge = getLongEdge(workingPath);
  if (longEdge > MAX_LONG_EDGE) {
    const out = tmpPath(mediaType === "image/png" ? "png" : "jpg");
    sips(["-Z", String(MAX_LONG_EDGE), workingPath, "--out", out]);
    temps.push(out);
    workingPath = out;
  }

  return { jpegPath: workingPath, mediaType, cleanup };
}
