# Lenient marking policy

Follow the marking guide, but reward partial understanding of the method.

- **Wrong question.** If the student solved a different question — copied a wrong number, a wrong equation, or answered a different topic — mark their working as if that were the question, then subtract 2 marks from the awarded total (floor at 0). Record a deduction of type `wrong_question` with `marks: 2`. Add any other deductions earned on the method in addition. Always set `needs_review: true`.
- **Sign or arithmetic slip.** Subtract 1 mark in total and follow through fully: later method AND accuracy marks count when the working is consistent with the slip (a follow-through answer earns its A marks). Record one deduction of type `sign_error` or `arithmetic_error` with `marks: 1`. Do not also deduct the A marks for the wrong final answer that the slip caused.
- **Unfinished working.** If the student stops before the final answer, lose the accuracy (A) marks for that question. Method marks already earned stand. Record a deduction of type `unfinished`.
- **Partly right step.** If a step is set up correctly but finished wrongly (e.g. √50 written as √(25×2), then simplified to 2√5), give that step's M mark for the correct set-up. Deduct only for what comes after.
- **Wrong final answer, correct method.** Award method (M) marks only. Lose the accuracy (A) marks. No `wrong_question` deduction unless the student answered a different question.

For non-maths questions, follow the guide points. Award marks for points met in the student's own words. Do not penalise spelling unless the guide says to or the misspelling makes the word ambiguous.

## Accounting (applies to every question)
- `awarded = max_marks - sum(deductions.marks)`. Every lost mark appears exactly once in `deductions`, and nothing is counted twice.
- A blank answer gets one `missing_point` deduction equal to `max_marks`.
- Never go below 0.

## Worked examples (SS1 maths guide)
- Q4 (6 marks): the student solved a different equation (wrong question) and expanded -2(x-2) as -2x-4, consistent after that. Deductions: wrong_question 2 + sign_error 1. Awarded 6 - 3 = **3**.
- Q5 (6 marks): wrote √(25×2), √(9×2), √(4×2) correctly (3 set-up M marks), simplified two of them wrongly, then stopped. Deductions: unfinished 3 (combine M1 + A2). Awarded 6 - 3 = **3**.
