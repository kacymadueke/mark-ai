import Anthropic from "@anthropic-ai/sdk";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { prepareImage, type PreparedImage } from "./lib/image.ts";
import { MODEL, readPage, estimateCost, type Transcription } from "./lib/read-page.ts";

type Policy = "strict" | "lenient";

type DeductionType =
  | "wrong_question"
  | "sign_error"
  | "arithmetic_error"
  | "unfinished"
  | "missing_point"
  | "other";

type Deduction = { type: DeductionType; marks: number; note: string };
type BreakdownPoint = { point: string; marks: number; met: boolean; evidence: string };

type PerQuestion = {
  question: string;
  max_marks: number;
  awarded: number;
  breakdown: BreakdownPoint[];
  deductions: Deduction[];
  reason: string;
  next_step: string;
  confidence: "high" | "medium" | "low";
  needs_review: boolean;
  review_reason: string;
};

type Marks = {
  per_question: PerQuestion[];
  total: number;
  max_total: number;
  class_note: string;
};

const markSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    per_question: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          question: { type: "string" },
          max_marks: { type: "number" },
          awarded: { type: "number" },
          breakdown: {
            type: "array",
            description: "One row per point / method step in the marking guide.",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                point: { type: "string", description: "The guide point or method step." },
                marks: { type: "number", description: "Marks available for this point." },
                met: { type: "boolean" },
                evidence: { type: "string", description: "Where in the student's answer you saw this, or why it wasn't met." },
              },
              required: ["point", "marks", "met", "evidence"],
            },
          },
          deductions: {
            type: "array",
            description: "Every policy-triggered deduction. Empty array if none.",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                type: {
                  type: "string",
                  enum: ["wrong_question", "sign_error", "arithmetic_error", "unfinished", "missing_point", "other"],
                },
                marks: { type: "number", description: "Marks lost due to this deduction (positive number)." },
                note: { type: "string" },
              },
              required: ["type", "marks", "note"],
            },
          },
          reason: { type: "string", description: "Short justification for the awarded mark." },
          next_step: { type: "string", description: "One kind, specific line for the student." },
          confidence: { type: "string", enum: ["high", "medium", "low"] },
          needs_review: { type: "boolean" },
          review_reason: { type: "string", description: "Empty string if no review needed." },
        },
        required: [
          "question", "max_marks", "awarded", "breakdown", "deductions",
          "reason", "next_step", "confidence", "needs_review", "review_reason",
        ],
      },
    },
    total: { type: "number" },
    max_total: { type: "number" },
    class_note: { type: "string", description: "One line for the teacher on the main misconception or trend seen on this page." },
  },
  required: ["per_question", "total", "max_total", "class_note"],
};

type Args = {
  photo: string;
  guide: string;
  paper: string | null;
  policy: Policy;
  compare: string | null;
};

function usageAndExit(msg: string): never {
  console.error(msg);
  console.error("Usage: npm run mark -- <photo> <guide.md> [--paper <paper.md>] [--policy strict|lenient] [--compare <marks.json>]");
  process.exit(1);
}

function parseArgs(argv: string[]): Args {
  const positional: string[] = [];
  let paper: string | null = null;
  let policy: Policy = "strict";
  let compare: string | null = null;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--paper") paper = argv[++i] ?? usageAndExit("--paper needs a value");
    else if (a === "--policy") {
      const p = argv[++i];
      if (p !== "strict" && p !== "lenient") usageAndExit(`Unknown policy: ${p}`);
      policy = p;
    } else if (a === "--compare") compare = argv[++i] ?? usageAndExit("--compare needs a value");
    else if (a) positional.push(a);
  }
  if (positional.length < 2) usageAndExit("Need <photo> and <guide>.");
  return { photo: positional[0]!, guide: positional[1]!, paper, policy, compare };
}

async function markPage(
  client: Anthropic,
  prep: PreparedImage,
  transcription: Transcription,
  guide: string,
  paper: string | null,
  policy: Policy,
  policyText: string,
): Promise<{ marks: Marks; inTokens: number; outTokens: number }> {
  const data = readFileSync(prep.jpegPath).toString("base64");

  const systemPrompt = `You are a careful assistant marker for a Nigerian secondary-school teacher. The teacher's guide is the source of truth. You assist; the teacher decides.

General rules:
- Follow the guide exactly. Accept the student's own words when the meaning is right. Do not penalise spelling unless the guide says to or the misspelling makes the word ambiguous.
- Maths and method marks: award M marks for correct working even when the final answer is wrong (follow-through).
- Blank answer = 0 and no review needed.
- Never silently guess on a mark that depends on an unclear word. When an unclear word changes the mark, award the lower reading and set needs_review: true.
- next_step is short, specific and kind. Write it for a JSS/SS student.
- class_note is one line for the teacher summarising the main misconception seen on this page.
- You have the original photo as well as the transcription. Look back at the photo for unclear words or where you need to double-check working.

Marking policy (${policy}):
${policyText}

For every question, fill in deductions[] with exactly why marks were lost. Add a deduction of the matching type whenever the student's work triggers a policy case. A "wrong question" always sets needs_review: true.`;

  const paperSection = paper ? `\n\nQuestion paper:\n\`\`\`\n${paper}\n\`\`\`` : "";
  const userText = `Marking guide:
\`\`\`
${guide}
\`\`\`${paperSection}

Transcription (from your reader; trust it except where unclear words are flagged):
\`\`\`json
${JSON.stringify(transcription, null, 2)}
\`\`\`

Mark this page using the schema. Every question in the guide must have an entry in per_question even if the student left it blank.`;

  const msg = await client.messages.parse({
    model: MODEL,
    max_tokens: 8192,
    system: systemPrompt,
    output_config: { format: { type: "json_schema", schema: markSchema } },
    messages: [{
      role: "user",
      content: [
        { type: "image", source: { type: "base64", media_type: prep.mediaType, data } },
        { type: "text", text: userText },
      ],
    }],
  });

  const result = msg.parsed_output as Marks | null;
  if (!result) {
    throw new Error(`Model did not return parsed marks. stop_reason=${msg.stop_reason}`);
  }
  return { marks: result, inTokens: msg.usage.input_tokens, outTokens: msg.usage.output_tokens };
}

function padR(s: string, n: number): string {
  return s.length >= n ? s + " " : s + " ".repeat(n - s.length);
}

function printSummary(marks: Marks): void {
  console.log(`\n${padR("Q", 4)}${padR("Awarded", 10)}${padR("Conf", 8)}Review`);
  console.log("-".repeat(32));
  for (const q of marks.per_question) {
    const flag = q.needs_review ? "YES" : "";
    console.log(`${padR(q.question, 4)}${padR(`${q.awarded}/${q.max_marks}`, 10)}${padR(q.confidence, 8)}${flag}`);
  }
  console.log(`\nTotal: ${marks.total}/${marks.max_total}`);
  console.log(`Class note: ${marks.class_note}`);

  const toReview = marks.per_question.filter((q) => q.needs_review);
  if (toReview.length) {
    console.log("\nItems to review:");
    for (const q of toReview) {
      console.log(`  Q${q.question}: ${q.review_reason}`);
    }
  }
}

function printDetails(marks: Marks): void {
  console.log("\nDetails:");
  for (const q of marks.per_question) {
    console.log(`\n  Q${q.question} (${q.awarded}/${q.max_marks}): ${q.reason}`);
    for (const d of q.deductions) {
      console.log(`    - ${d.type}: -${d.marks} (${d.note})`);
    }
    console.log(`    Next step: ${q.next_step}`);
  }
}

function printCompare(marks: Marks, teacher: Record<string, number>): void {
  console.log(`\nComparison with teacher marks:`);
  console.log(`${padR("Q", 4)}${padR("AI", 8)}${padR("Teacher", 10)}Diff`);
  console.log("-".repeat(32));
  let sumAbs = 0;
  let n = 0;
  for (const q of marks.per_question) {
    const t = teacher[q.question];
    if (t === undefined) continue;
    const diff = q.awarded - t;
    sumAbs += Math.abs(diff);
    n++;
    const diffStr = (diff >= 0 ? "+" : "") + diff;
    console.log(`${padR(q.question, 4)}${padR(String(q.awarded), 8)}${padR(String(t), 10)}${diffStr}`);
  }
  if (n > 0) {
    console.log(`\nMean absolute difference: ${(sumAbs / n).toFixed(2)} marks/question`);
  }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const photoPath = resolve(args.photo);
  const guidePath = resolve(args.guide);
  if (!existsSync(photoPath)) usageAndExit(`Photo not found: ${photoPath}`);
  if (!existsSync(guidePath)) usageAndExit(`Guide not found: ${guidePath}`);

  const guideText = readFileSync(guidePath, "utf8");
  const paperText = args.paper ? readFileSync(resolve(args.paper), "utf8") : null;
  const policyPath = resolve(`policies/${args.policy}.md`);
  if (!existsSync(policyPath)) usageAndExit(`Policy file not found: ${policyPath}`);
  const policyText = readFileSync(policyPath, "utf8");

  const prep = prepareImage(photoPath);
  try {
    const client = new Anthropic();

    console.log(`Reading ${basename(photoPath)}...`);
    const read = await readPage(prep, client);

    console.log(`Marking with ${args.policy} policy...`);
    const mark = await markPage(client, prep, read.transcription, guideText, paperText, args.policy, policyText);

    const outDir = resolve("out");
    mkdirSync(outDir, { recursive: true });
    const outName = `${basename(photoPath, extname(photoPath))}.marks.${args.policy}.json`;
    const outPath = join(outDir, outName);
    writeFileSync(outPath, JSON.stringify(mark.marks, null, 2));

    printSummary(mark.marks);
    printDetails(mark.marks);

    if (args.compare) {
      const teacher = JSON.parse(readFileSync(resolve(args.compare), "utf8")) as Record<string, number>;
      printCompare(mark.marks, teacher);
    }

    const totalIn = read.inTokens + mark.inTokens;
    const totalOut = read.outTokens + mark.outTokens;
    const cost = estimateCost(totalIn, totalOut);
    console.log(`\nTokens: ${totalIn} in / ${totalOut} out  —  ~$${cost.toFixed(4)} (read + mark)`);
    console.log(`Saved: ${outPath}`);
  } finally {
    prep.cleanup();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
