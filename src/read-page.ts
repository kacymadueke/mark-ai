import Anthropic from "@anthropic-ai/sdk";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, unlinkSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, extname, join, resolve } from "node:path";
import { randomBytes } from "node:crypto";

const MODEL = "claude-opus-5-5";
const MAX_LONG_EDGE = 2000;
const INPUT_USD_PER_MTOK = 4;
const OUTPUT_USD_PER_MTOK = 20;

type Unclear = { word_guess: string; reason: string };
type Answer = { question: string; text: string; unclear: Unclear[] };
type Transcription = {
  answers: Answer[];
  page_quality: "good" | "readable" | "poor";
  notes: string;
};

const SYSTEM_PROMPT = `You are a careful transcriber for a secondary-school marking assistant.

Your job on this page:
- Read the student's handwriting and transcribe it question by question.
- Copy exactly as written. Preserve the student's spelling mistakes. Do not correct them.
- Do not mark, grade, or judge the answer.
- Split by the question number as written on the page (e.g. "1", "2a", "3(b)").
- If a word is genuinely hard to read, put your best guess and a short reason in "unclear" — do not silently guess in the main text.
- Rate the page quality: "good" (easy to read), "readable" (some effort), "poor" (needs retake).
- If anything else is worth telling the teacher (page cut off, bleed-through, two pages in one photo), say so in "notes".`;

const USER_TEXT = `Transcribe this page.`;

const transcriptionSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    answers: {
      type: "array",
      description: "One entry per question answered on this page.",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          question: { type: "string", description: "Question number as written on the page, e.g. '1', '2a', '3(b)'." },
          text: { type: "string", description: "The student's answer, transcribed exactly as written. Preserve spelling mistakes." },
          unclear: {
            type: "array",
            description: "Words you could not read with high confidence. Empty array if none.",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                word_guess: { type: "string", description: "Your best guess for the unclear word." },
                reason: { type: "string", description: "Why it was hard to read (e.g. 'smudged', 'overwritten', 'ambiguous letter')." },
              },
              required: ["word_guess", "reason"],
            },
          },
        },
        required: ["question", "text", "unclear"],
      },
    },
    page_quality: {
      type: "string",
      enum: ["good", "readable", "poor"],
      description: "Overall legibility of the page.",
    },
    notes: {
      type: "string",
      description: "Anything else the teacher should know. Empty string if nothing.",
    },
  },
  required: ["answers", "page_quality", "notes"],
};

function usageAndExit(msg: string): never {
  console.error(msg);
  console.error("Usage: npm run read -- <path-to-photo>");
  process.exit(1);
}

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

function prepareImage(inputPath: string): { jpegPath: string; mediaType: "image/jpeg" | "image/png"; cleanup: () => void } {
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
    usageAndExit(`Unsupported file type: ${ext}. Use .jpg, .jpeg, .png, or .heic.`);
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

function printReadable(result: Transcription): void {
  for (const a of result.answers) {
    console.log(`\nQ${a.question}: ${a.text}`);
    for (const u of a.unclear) {
      console.log(`  ? "${u.word_guess}" — ${u.reason}`);
    }
  }
  console.log(`\nPage quality: ${result.page_quality}`);
  if (result.notes.trim() !== "") {
    console.log(`Notes: ${result.notes}`);
  }
}

async function main(): Promise<void> {
  const argPath = process.argv[2];
  if (!argPath) usageAndExit("Missing photo path.");
  const inputPath = resolve(argPath);
  if (!existsSync(inputPath)) usageAndExit(`File not found: ${inputPath}`);

  const { jpegPath, mediaType, cleanup } = prepareImage(inputPath);

  try {
    const data = readFileSync(jpegPath).toString("base64");
    const client = new Anthropic();

    const msg = await client.messages.parse({
      model: MODEL,
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      output_config: {
        format: { type: "json_schema", schema: transcriptionSchema },
      },
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data } },
          { type: "text", text: USER_TEXT },
        ],
      }],
    });

    const result = msg.parsed_output as Transcription | null;
    if (!result) {
      console.error("Model did not return a parsed output. Stop reason:", msg.stop_reason);
      console.error(JSON.stringify(msg.content, null, 2));
      process.exit(2);
    }

    const outDir = resolve("out");
    mkdirSync(outDir, { recursive: true });
    const outName = basename(inputPath, extname(inputPath)) + ".json";
    const outPath = join(outDir, outName);
    writeFileSync(outPath, JSON.stringify(result, null, 2));

    printReadable(result);

    if (result.page_quality === "poor") {
      console.log("\n⚠  Page quality is poor. Ask the teacher to retake the photo (better light, flatter page, closer).");
    }

    const inTok = msg.usage.input_tokens;
    const outTok = msg.usage.output_tokens;
    const cost = (inTok / 1_000_000) * INPUT_USD_PER_MTOK + (outTok / 1_000_000) * OUTPUT_USD_PER_MTOK;
    console.log(`\nTokens: ${inTok} in / ${outTok} out  —  ~$${cost.toFixed(4)}`);
    console.log(`Saved: ${outPath}`);
  } finally {
    cleanup();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
