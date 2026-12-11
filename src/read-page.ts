import Anthropic from "@anthropic-ai/sdk";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { prepareImage } from "./lib/image.ts";
import { readPage, printReadable, estimateCost } from "./lib/read-page.ts";

function usageAndExit(msg: string): never {
  console.error(msg);
  console.error("Usage: npm run read -- <path-to-photo>");
  process.exit(1);
}

async function main(): Promise<void> {
  const argPath = process.argv[2];
  if (!argPath) usageAndExit("Missing photo path.");
  const inputPath = resolve(argPath);
  if (!existsSync(inputPath)) usageAndExit(`File not found: ${inputPath}`);

  const prep = prepareImage(inputPath);
  try {
    const client = new Anthropic();
    const { transcription, inTokens, outTokens } = await readPage(prep, client);

    const outDir = resolve("out");
    mkdirSync(outDir, { recursive: true });
    const outName = basename(inputPath, extname(inputPath)) + ".json";
    const outPath = join(outDir, outName);
    writeFileSync(outPath, JSON.stringify(transcription, null, 2));

    printReadable(transcription);

    if (transcription.page_quality === "poor") {
      console.log("\n⚠  Page quality is poor. Ask the teacher to retake the photo (better light, flatter page, closer).");
    }

    const cost = estimateCost(inTokens, outTokens);
    console.log(`\nTokens: ${inTokens} in / ${outTokens} out  —  ~$${cost.toFixed(4)}`);
    console.log(`Saved: ${outPath}`);
  } finally {
    prep.cleanup();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
