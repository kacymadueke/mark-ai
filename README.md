# Mark

AI marking and results assistant for secondary schools. Demo phase.

Rules for building are in `CLAUDE.md`. Work items are in `specs/`.

## Setup

One-time:

```
npm install                                   # install deps
echo 'ANTHROPIC_API_KEY=sk-ant-...' > .env.local   # Kacy writes this; gitignored
```

Next.js loads `.env.local` automatically. The CLI scripts (`npm run read`, `npm run mark`) load it via `tsx --env-file=.env.local`.

## Read a handwritten page (spec 01)

```
npm run read -- photos/page1.jpg
```

- Accepts `.jpg`, `.jpeg`, `.png`, and iPhone `.heic` (converted to JPEG automatically).
- Large photos are shrunk to a 2000px long edge before sending (cheaper, same accuracy).
- Transcription is saved to `out/<photo-name>.json` and printed in the terminal.
- You'll also see tokens used and an estimated cost in USD.
- If the page quality is poor, the script will tell you to retake the photo.

Nothing in `photos/` or `out/` is committed to git.

## Mark a page (spec 02)

```
npm run mark -- photos/IMG_1766.HEIC test-kit/2_marking_guide.md --policy strict
```

With a maths page, pass the question paper so the AI can detect "wrong question" and compare to teacher marks:

```
npm run mark -- photos/IMG_1767.HEIC test-kit/ss1_maths_marking_guide.md \
  --paper test-kit/ss1_maths_paper.md \
  --policy lenient \
  --compare test-kit/reference/IMG_1767_lenient.json
```

- `--policy strict|lenient` chooses the marking policy. Policies live in `policies/`. Strict is the default.
- `--paper <file>` is optional but recommended for maths. The AI needs it to tell when a student answered a different question.
- `--compare <file>` compares AI marks to a teacher's JSON of the form `{ "1": 3, "2": 2.5, ... }` and prints the per-question diff plus the mean absolute difference.
- Marks are saved to `out/<photo>.marks.<policy>.json` and printed in the terminal with a summary table, details, items needing review, and the combined token cost.

## Web app (spec 03)

```
npm run seed       # one-time: fills data/mark.db with Greenfield College
npm run dev        # start the app at http://localhost:3000
```

- Opens on the laptop as Mr. Ajayi (no login in demo). Three big buttons: **Grade**, **Students**, **Ask Mark**. Grade is the only one wired up; the others are placeholders.
- The Grade flow: pick a class → pick an assessment (or add a new one) → tap each student to photograph their script → tap **Mark N scripts** → review each student's marks (adjust with +/−, then **Approve**) → see the class summary.
- Everything lives in this repo. Photos go to `data/uploads/` and the SQLite file to `data/mark.db`. Both are gitignored.
- The marking model comes from `MARK_MODEL` (default `claude-opus-5-5`). To try a cheaper model: `MARK_MODEL=claude-haiku-5-5 npm run dev`.
- To wipe the demo data and reseed: `npm run seed -- --force`.

### Test it on your phone

```
npm run dev -- -H 0.0.0.0        # allow the laptop to accept connections from the LAN
```

Then open `http://<laptop-ip>:3000` on the phone (same Wi‑Fi). The camera button goes straight to the phone's camera.

