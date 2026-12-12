# Spec 03: Web app and the Grade flow

Status: todo

## Goal
The first version of the teacher web app, phone-first. A teacher opens Mark, taps **Grade**, picks a class, photographs each student's homework, taps **Mark**, then reviews and approves the marks. This is the core of the January demo. Students and Ask Mark get placeholder screens only (specs 04 and 06).

Read `CLAUDE.md` and the vision doc summary below first. **Simplicity is the feature.** The users are teachers who aren't tech-savvy.

## Stack (keep it boring)
- Next.js (App Router) + TypeScript, in this repo. Move the CLI code into `src/lib/` so both the CLI and the app share it.
- SQLite file database for the demo (Drizzle ORM or better-sqlite3, your call), kept at `data/mark.db` (gitignored). We'll move to Postgres/Supabase when there's a real school.
- Photos stored on disk under `data/uploads/` (gitignored).
- Tailwind for styling. No component library unless it's tiny.
- Runs locally with `npm run dev`. No deployment yet.

## Seed data (fictional)
`npm run seed` creates:
- School: Greenfield College, Lagos. Settings: policy `strict`, grading scale A1-F9 (WAEC style).
- Teacher: Mr. Ajayi (login skipped for the demo: the app opens as him).
- His classes, grouped by year: SS1 A, SS1 B, SS1 C (Mathematics), JSS1 Gold (Basic Science).
- 8 fictional students per class (Nigerian names, made up).
- Two assessments ready to use: "SS1 Maths Class Test" with `test-kit/ss1_maths_paper.md` + guide, and "JSS1 Basic Science First Term Test" with `test-kit/2_marking_guide.md`.

## Screens
1. **Home:** "Good morning, Mr. Ajayi. What are we doing today?" Three big buttons: **Grade**, **Students**, **Ask Mark**. The greeting follows the time of day.
2. **Grade > classes:** his classes grouped by year (SS1, JSS1), as big cards.
3. **Class > pick or create an assessment:** pick an existing one, or "New" with name, type (Homework / Classwork / CA / Test / Exam), total marks, question paper and marking guide (paste text or photograph them; a photo gets transcribed with the spec 01 reader).
4. **Students list:** each student has a status: Not submitted / Photo added / Marking... / Needs review / Approved. Tap a student to open the camera or file picker (`<input type="file" accept="image/*" capture="environment">`). Multiple pages per student allowed. Thumbnail shown.
5. **Mark button:** "Mark 6 scripts". Runs marking in the background (simple in-process queue, 2 at a time). Statuses update live (polling every 2 seconds is fine).
6. **Review (per student):** the photo on top (tap to zoom), then each question as a card: awarded/max, a short reason, deductions as small labelled chips, and a "check this" banner when `needs_review`. The teacher can change the mark with +/- buttons and must tap **Approve**. Show the AI's next step for the student.
7. **Class summary** after approving: average, highest and lowest, the question most students got wrong, and the `class_note`.
8. **Students** and **Ask Mark:** placeholder screens that say "Coming soon".

## Data rules
- Store marks per student per assessment, plus an audit row when a teacher changes an AI mark (old, new, who, when).
- Never send student names to the AI. Use the student ID only.
- Policy comes from school settings, with a per-assessment override (strict/lenient toggle on the assessment).

## Cost control
- Read the model from `MARK_MODEL` (default `claude-opus-5-5`) so we can test cheaper models later.
- Log tokens and cost per marking job to the database. Show the total cost on the class summary. Small and grey, for us, not teachers.

## Design rules
- Phone-first (375px wide), big tap targets, plain words ("Approve", not "Submit assessment"), at most 3 main actions per screen.
- Calm and premium: lots of white space, one accent colour (deep green), a clean sans font (Inter or similar). It should look like a product you'd pay for, not a school portal.
- Every loading state says what's happening ("Reading Chidi's handwriting...").

## Done when
- [ ] `npm run seed && npm run dev` opens the home screen on a phone-sized window
- [ ] Full flow works: Grade > SS1 A > SS1 Maths Class Test > add a photo for 2 students > Mark > review > change one mark > approve > class summary
- [ ] Tested on Kacy's real iPhone over the local network (`npm run dev -- -H 0.0.0.0`, then open the laptop's IP on the phone)
- [ ] No student names in any AI request
- [ ] Committed and pushed. Kacy told the commands.
