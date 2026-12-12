import Anthropic from "@anthropic-ai/sdk";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { prepareImage } from "./lib/image.ts";
import { readPage } from "./lib/read-page.ts";
import { estimateCost, markPage, type Marks, type Policy, policyText } from "./lib/mark.ts";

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
  // Sanity-check the policy file exists before we go remote.
  policyText(args.policy);

  const prep = prepareImage(photoPath);
  try {
    const client = new Anthropic();

    console.log(`Reading ${basename(photoPath)}...`);
    const read = await readPage(prep, client);

    console.log(`Marking with ${args.policy} policy...`);
    const mark = await markPage(client, prep, read.transcription, guideText, paperText, args.policy);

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
