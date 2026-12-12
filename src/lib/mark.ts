import Anthropic from "@anthropic-ai/sdk";
import { readFileSync } from "node:fs";
import type { PreparedImage } from "./image.ts";
import { MODEL, INPUT_USD_PER_MTOK, OUTPUT_USD_PER_MTOK, readPage, type Transcription } from "./read-page.ts";

export type Policy = "strict" | "lenient";

export type DeductionType =
  | "wrong_question"
  | "sign_error"
  | "arithmetic_error"
  | "unfinished"
  | "missing_point"
  | "other";

export type Deduction = { type: DeductionType; marks: number; note: string };
export type BreakdownPoint = { point: string; marks: number; met: boolean; evidence: string };

export type PerQuestion = {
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

export type Marks = {
  per_question: PerQuestion[];
  total: number;
  max_total: number;
  class_note: string;
};

export const markSchema = {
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

export function policyText(policy: Policy): string {
  const path = new URL(`../../policies/${policy}.md`, import.meta.url);
  return readFileSync(path, "utf8");
}

export function estimateCost(inTokens: number, outTokens: number): number {
  return (inTokens / 1_000_000) * INPUT_USD_PER_MTOK + (outTokens / 1_000_000) * OUTPUT_USD_PER_MTOK;
}

export async function markPage(
  client: Anthropic,
  prep: PreparedImage,
  transcription: Transcription,
  guide: string,
  paper: string | null,
  policy: Policy,
): Promise<{ marks: Marks; inTokens: number; outTokens: number; model: string }> {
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
${policyText(policy)}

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
  return {
    marks: result,
    inTokens: msg.usage.input_tokens,
    outTokens: msg.usage.output_tokens,
    model: MODEL,
  };
}

export type ReadAndMarkInput = {
  client: Anthropic;
  prep: PreparedImage;
  guide: string;
  paper: string | null;
  policy: Policy;
};

export type ReadAndMarkResult = {
  transcription: Transcription;
  marks: Marks;
  inTokens: number;
  outTokens: number;
  costUsd: number;
  model: string;
};

export async function readAndMarkPage(input: ReadAndMarkInput): Promise<ReadAndMarkResult> {
  const read = await readPage(input.prep, input.client);
  const mark = await markPage(input.client, input.prep, read.transcription, input.guide, input.paper, input.policy);
  const inTokens = read.inTokens + mark.inTokens;
  const outTokens = read.outTokens + mark.outTokens;
  return {
    transcription: read.transcription,
    marks: mark.marks,
    inTokens,
    outTokens,
    costUsd: estimateCost(inTokens, outTokens),
    model: mark.model,
  };
}
