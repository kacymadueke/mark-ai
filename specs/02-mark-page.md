# Spec 02: Mark a page against the teacher's guide

Status: done

## Goal
Take a photo of a student's answer page plus the teacher's marking guide. Produce a mark for each question with a reason, a one-line "next step" for the student, and a clear list of what the teacher must check. The teacher's guide is the source of truth. The AI assists and the teacher decides.

## Build
1. `src/mark-page.ts`, run with:
   `npm run mark -- photos/IMG_1766.HEIC test-kit/2_marking_guide.md`
2. Step 1: reuse the spec 01 reader to get the transcription. Refactor it into a function in `src/lib/`, and keep `npm run read` working.
3. Step 2: one call to `claude-opus-5-5` with the transcription, the marking guide (markdown, as given) and the original image, so it can look again where a word was unclear. Use structured outputs (`output_config.format` with a JSON schema). Don't use JSON in the prompt.
   Per question:
   ```
   { question, max_marks, awarded, breakdown: [ { point, marks, met: boolean, evidence } ],
     reason, next_step, confidence: "high"|"medium"|"low", needs_review: boolean, review_reason }
   ```
   Plus `total`, `max_total`, and `class_note` (one line on the main misconception, for the teacher).
4. Marking rules for the prompt:
   - Follow the guide exactly. Accept the student's own words when the meaning is right. Don't penalise spelling unless the guide says to or the word becomes ambiguous.
   - Maths and method marks: award M marks for correct working even when the final answer is wrong (follow-through).
   - Blank answer = 0, no review needed.
   - Set `needs_review` to true when an unclear or ambiguous word changes the mark, when the answer is partly right and the guide doesn't cover it, or when confidence is low. Never silently guess on a mark that depends on an unclear word.
   - `next_step` is short, specific and kind, written for a JSS/SS student, e.g. "Learn the 7 characteristics of living things (MR NIGER) and write them in full."
5. Output: save `out/<photo>.marks.json`. Print a table (Q, awarded/max, confidence, review flag), then the total, then the items to review.
6. Optional third argument, a teacher's marks file for comparison:
   `npm run mark -- photo guide teacher_marks.json`
   Format: `{ "1": 3, "2": 2.5, ... }`. Print the AI mark, the teacher mark and the difference per question, plus the mean absolute difference. This is the start of our accuracy test.
7. Print tokens and cost for both calls together.

## Marking policy (added Dec 11)
Teachers differ. Some give 0 for a wrong question, others mark the logic and take a few marks off. The policy is a setting chosen by the school or teacher, not something the AI decides.

- Files: `policies/strict.md` and `policies/lenient.md` (write both, as plain English rules the prompt includes as-is).
- CLI flag: `--policy strict|lenient` (default `strict`).
- Rules to encode:
  | Case | strict | lenient |
  |---|---|---|
  | Wrong question (copied a different number or equation) | 0 for that question | mark the method as if it were the question, minus 2 |
  | Sign or arithmetic slip | lose that step's mark, follow-through for the rest | minus 1, follow-through for the rest |
  | Unfinished (stopped before the final answer) | lose the accuracy (A) marks | lose the accuracy (A) marks |
  | Wrong final answer, correct method | method (M) marks only | method (M) marks only |
- Add `deductions: [ { type: "wrong_question" | "sign_error" | "arithmetic_error" | "unfinished" | "missing_point" | "other", marks, note } ]` to each question in the output, so the teacher sees exactly why marks were lost.
- The AI must detect a wrong question itself: compare what the student worked on with the question paper. So pass the question paper too (third input: `--paper test-kit/ss1_maths_paper.md`).
- A wrong question always sets `needs_review: true`.

Updated run commands:
`npm run mark -- photos/IMG_1767.HEIC test-kit/ss1_maths_marking_guide.md --paper test-kit/ss1_maths_paper.md --policy lenient --compare test-kit/reference/IMG_1767_lenient.json`
Run each page with both policies.

## Done when
- [x] Works on IMG_1766 with the Basic Science guide
- [x] Works on a maths page with `test-kit/ss1_maths_marking_guide.md`, method marks included
- [x] The Q6 "energy" insertion case (ambiguous placement) comes back flagged rather than guessed
- [x] The comparison mode works
- [x] Both policies work, and the maths page flags Q1 and Q4 as wrong question and Q4's sign error
- [x] Committed and pushed. Kacy told the commands.
