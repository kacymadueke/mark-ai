import Anthropic from "@anthropic-ai/sdk";
import { join } from "node:path";
import { prepareImage } from "./image.ts";
import { readAndMarkPage, estimateCost, type Marks, type PerQuestion } from "./mark.ts";
import { getDb, newId, now, UPLOAD_DIR, type AssessmentRow, type PageRow, type ScriptRow } from "./db.ts";

const MAX_CONCURRENT = 2;

type Job = { scriptId: string };

const pending: Job[] = [];
const inFlight = new Set<string>();

function pickNext(): Job | null {
  while (pending.length > 0) {
    const j = pending.shift()!;
    if (!inFlight.has(j.scriptId)) return j;
  }
  return null;
}

export function enqueueScripts(scriptIds: string[]): void {
  const db = getDb();
  const setMarking = db.prepare("UPDATE scripts SET status = 'marking' WHERE id = ? AND status IN ('photo_added','needs_review')");
  for (const id of scriptIds) {
    const res = setMarking.run(id);
    if (res.changes > 0) {
      pending.push({ scriptId: id });
    }
  }
  tick();
}

function tick(): void {
  while (inFlight.size < MAX_CONCURRENT) {
    const j = pickNext();
    if (!j) return;
    inFlight.add(j.scriptId);
    runJob(j).finally(() => {
      inFlight.delete(j.scriptId);
      tick();
    });
  }
}

function mergeMarks(pages: Marks[]): Marks {
  if (pages.length === 1) return pages[0]!;
  const byQ = new Map<string, PerQuestion>();
  for (const m of pages) {
    for (const q of m.per_question) {
      const prev = byQ.get(q.question);
      if (!prev || q.awarded > prev.awarded) {
        byQ.set(q.question, q);
      }
    }
  }
  const per_question = [...byQ.values()].sort((a, b) =>
    a.question.localeCompare(b.question, undefined, { numeric: true, sensitivity: "base" }),
  );
  const total = per_question.reduce((s, q) => s + q.awarded, 0);
  const max_total = per_question.reduce((s, q) => s + q.max_marks, 0);
  const class_note = pages.map((p) => p.class_note).filter(Boolean).join(" | ");
  return { per_question, total, max_total, class_note };
}

async function runJob(job: Job): Promise<void> {
  const db = getDb();
  const script = db.prepare("SELECT * FROM scripts WHERE id = ?").get(job.scriptId) as ScriptRow | undefined;
  if (!script) return;
  const assessment = db
    .prepare("SELECT * FROM assessments WHERE id = ?")
    .get(script.assessment_id) as AssessmentRow | undefined;
  if (!assessment) return;
  const pages = db
    .prepare("SELECT * FROM script_pages WHERE script_id = ? ORDER BY order_index ASC")
    .all(script.id) as PageRow[];

  if (pages.length === 0) {
    db.prepare("UPDATE scripts SET status = 'not_submitted' WHERE id = ?").run(script.id);
    return;
  }

  const client = new Anthropic();

  try {
    const results: Marks[] = [];
    let inTokens = 0;
    let outTokens = 0;
    let model = "";
    for (const page of pages) {
      const prep = prepareImage(join(UPLOAD_DIR, page.filename));
      try {
        const r = await readAndMarkPage({
          client,
          prep,
          guide: assessment.guide_text,
          paper: assessment.paper_text,
          policy: assessment.policy,
        });
        results.push(r.marks);
        inTokens += r.inTokens;
        outTokens += r.outTokens;
        model = r.model;
      } finally {
        prep.cleanup();
      }
    }
    const merged = mergeMarks(results);
    const costUsd = estimateCost(inTokens, outTokens);

    const t = now();
    const existing = db.prepare("SELECT id FROM marks WHERE script_id = ?").get(script.id) as { id: string } | undefined;
    if (existing) {
      db.prepare(
        `UPDATE marks SET per_question_json = ?, total = ?, max_total = ?, class_note = ?,
         model = ?, in_tokens = ?, out_tokens = ?, cost_usd = ?, updated_at = ? WHERE id = ?`,
      ).run(
        JSON.stringify(merged.per_question),
        merged.total,
        merged.max_total,
        merged.class_note,
        model,
        inTokens,
        outTokens,
        costUsd,
        t,
        existing.id,
      );
    } else {
      db.prepare(
        `INSERT INTO marks (id, script_id, per_question_json, total, max_total, class_note, model, in_tokens, out_tokens, cost_usd, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        newId("mrk"),
        script.id,
        JSON.stringify(merged.per_question),
        merged.total,
        merged.max_total,
        merged.class_note,
        model,
        inTokens,
        outTokens,
        costUsd,
        t,
        t,
      );
    }
    db.prepare("UPDATE scripts SET status = 'needs_review' WHERE id = ?").run(script.id);
  } catch (err) {
    console.error(`Marking failed for script ${script.id}:`, err);
    db.prepare("UPDATE scripts SET status = 'photo_added' WHERE id = ?").run(script.id);
  }
}

export function queueState(): { pending: number; inFlight: number } {
  return { pending: pending.length, inFlight: inFlight.size };
}
