# Mark

Mark is an AI marking and results assistant for Nigerian secondary schools. A teacher photographs handwritten scripts. AI reads and marks them against the teacher's own marking scheme. The teacher reviews and approves every mark. Results then flow into reports, a class summary and next steps for reteaching.

Founder: Kacy. He's semi-technical: he can use a terminal and Claude Code, but he isn't a full-time engineer. When you finish a task, tell him in plain words what you built, which commands to run, and what each command does (one line each).

## Current phase: demo (Dec 2026 - Jan 2027)
The goal is a working demo for a pitch to a Lagos school in January. Keep it small and working. Don't add features a spec doesn't ask for.

## How we work
- Work is broken into specs in `specs/NN-name.md`. Build one spec at a time.
- Before you start, read the whole spec. If something is unclear, ask Kacy rather than guessing.
- When a spec is done: tick its checklist, set `Status: done`, commit with a clear message, and push.
- Product decisions are made in a separate planning chat. If a spec conflicts with this file, follow the spec and flag it to Kacy.

## Stack
- TypeScript, Node 20+, ES modules. Run scripts with `tsx`.
- Claude API through `@anthropic-ai/sdk`. Mark's own API calls use a dedicated key in `.env.local` (`ANTHROPIC_API_KEY`, gitignored, written by Kacy only). Next.js loads it automatically; CLI scripts load it with `tsx --env-file=.env.local`. Don't use the `ant auth login` profile: it makes Claude Code itself bill the Console account.
- Never read, print, log or commit `.env.local` or any key.
- Development model: `claude-opus-5-5`. We'll test cheaper ones (`claude-sonnet-5-5`, `claude-haiku-5-5`) later for cost.
- Check the current SDK docs (github.com/anthropics/anthropic-sdk-typescript) rather than guessing API shapes.
- A web UI comes later (spec TBD). For now, CLI scripts only.

## Data rules (NDPA 2023: students are children)
- Fake students only during the demo. No real student names or real scripts unless Kacy says the school has consented.
- Never commit photos, outputs, `.env` files or keys. `photos/` and `out/` are gitignored.
- Never print or log an API key or auth token.
- Design for later: student IDs rather than names in anything sent to the AI, delete photos once marks are approved, and keep an audit log of mark changes.

## Test kit
`test-kit/` has a fictional JSS1 Basic Science test: the paper, the marking guide, a typed sample student answer sheet, and the teacher's marks (38/50). Kacy and friends will hand-write answers to this paper for handwriting tests.

## Commits
- Don't add any Claude or AI attribution to commits, PRs or files: no "Co-Authored-By: Claude", no "Generated with Claude Code".
