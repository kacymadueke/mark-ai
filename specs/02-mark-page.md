# Spec 02: Mark a page against the teacher's guide

Status: todo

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

## Done when
- [ ] Works on IMG_1766 with the Basic Science guide
- [ ] Works on a maths page with `test-kit/ss1_maths_marking_guide.md`, method marks included
- [ ] The Q6 "energy" insertion case (ambiguous placement) comes back flagged rather than guessed
- [ ] The comparison mode works
- [ ] Committed and pushed. Kacy told the commands.
