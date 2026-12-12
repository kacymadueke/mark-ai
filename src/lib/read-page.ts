import Anthropic from "@anthropic-ai/sdk";
import { readFileSync } from "node:fs";
import type { PreparedImage } from "./image.ts";

export const MODEL = process.env.MARK_MODEL ?? "claude-opus-5-5";
export const INPUT_USD_PER_MTOK = 4;
export const OUTPUT_USD_PER_MTOK = 20;

export type Unclear = { word_guess: string; reason: string };
export type Answer = { question: string; text: string; unclear: Unclear[] };
export type Transcription = {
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
    page_quality: { type: "string", enum: ["good", "readable", "poor"] },
    notes: { type: "string" },
  },
  required: ["answers", "page_quality", "notes"],
};

export async function readPage(
  prep: PreparedImage,
  client: Anthropic,
): Promise<{ transcription: Transcription; inTokens: number; outTokens: number }> {
  const data = readFileSync(prep.jpegPath).toString("base64");
  const msg = await client.messages.parse({
    model: MODEL,
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    output_config: { format: { type: "json_schema", schema: transcriptionSchema } },
    messages: [{
      role: "user",
      content: [
        { type: "image", source: { type: "base64", media_type: prep.mediaType, data } },
        { type: "text", text: USER_TEXT },
      ],
    }],
  });

  const result = msg.parsed_output as Transcription | null;
  if (!result) {
    throw new Error(`Model did not return a parsed output. stop_reason=${msg.stop_reason}`);
  }
  return { transcription: result, inTokens: msg.usage.input_tokens, outTokens: msg.usage.output_tokens };
}

export function estimateCost(inTokens: number, outTokens: number): number {
  return (inTokens / 1_000_000) * INPUT_USD_PER_MTOK + (outTokens / 1_000_000) * OUTPUT_USD_PER_MTOK;
}

export function printReadable(result: Transcription): void {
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
