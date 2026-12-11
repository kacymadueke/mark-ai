# Mark

AI marking and results assistant for secondary schools. Demo phase.

Rules for building are in `CLAUDE.md`. Work items are in `specs/`.

## Setup

One-time:

```
ant auth login     # sign in to Anthropic
npm install        # install deps
```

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
