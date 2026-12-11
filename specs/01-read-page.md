# Spec 01: Read a handwritten page

Status: done

## Goal
Given a photo of a handwritten answer page, get an accurate transcription, split by question, with unclear words flagged. Marking comes in spec 02. If reading is wrong, marking will be wrong, so this step has to be solid first.

## Build
1. Project setup: `package.json` (type module), TypeScript, `tsx`, `@anthropic-ai/sdk`. Add scripts so this works:
   `npm run read -- photos/page1.jpg`
2. `src/read-page.ts`:
   - Accept `.jpg`, `.jpeg`, `.png`, and `.heic` (iPhone default). For HEIC, convert to JPEG first with macOS `sips` into a temp file. The API doesn't take HEIC.
   - If the long edge is over 2000px, shrink it with `sips` before sending. That's cheaper, and accuracy holds.
   - Send the image to `claude-opus-5-5`. Ask for a transcription exactly as written: keep the student's spelling mistakes, don't correct them, and don't mark anything.
   - Use structured output (JSON schema) so the result is:
     ```
     { answers: [ { question: "1", text: "...", unclear: [ { word_guess: "...", reason: "..." } ] } ],
       page_quality: "good" | "readable" | "poor",
       notes: "..." }
     ```
   - If `page_quality` is `poor`, print a clear message telling the teacher to retake the photo.
3. Save the result to `out/<photo-name>.json` and print a readable version in the terminal.
4. Print the tokens used and an estimated cost in USD. Opus 5.5 pricing: $4 per million input tokens, $20 per million output tokens.
5. `.gitignore`: `node_modules`, `photos/`, `out/`, `.env*`.
6. A short `README.md` covering setup (`ant auth login`, `npm install`) and how to run it.

## Done when
- [x] `npm run read -- photos/page1.jpg` works on a real iPhone photo of handwriting
- [x] HEIC photos work
- [x] Unclear words come back flagged rather than silently guessed
- [x] Nothing in `photos/` or `out/` is committed
- [x] Kacy has been told the commands and what they do
