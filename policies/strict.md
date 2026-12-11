# Strict marking policy

Follow the marking guide exactly. Students must answer the question that was actually asked.

- **Wrong question.** If the student solved a different question — copied a wrong number, a wrong equation, or answered a different topic — award 0 for that question. Their method may be right for the problem they wrote down, but it is not what was asked. Record one deduction of type `wrong_question` with `marks` equal to all the marks available. Always set `needs_review: true`.
- **Sign or arithmetic slip.** Lose the mark for the step where the slip happens. Then follow through: award later method (M) marks when the working is consistent with the slip. Record a deduction of type `sign_error` or `arithmetic_error` with 1 mark.
- **Unfinished working.** If the student stops before the final answer, lose the accuracy (A) marks for that question. Method marks already earned stand. Record a deduction of type `unfinished`.
- **Wrong final answer, correct method.** Award method (M) marks only. Lose the accuracy (A) marks. No `wrong_question` deduction unless the student answered a different question.

For non-maths questions, follow the guide points. Award marks for points met in the student's own words. Do not penalise spelling unless the guide says to or the misspelling makes the word ambiguous.

## Accounting (applies to every question)
- `awarded = max_marks - sum(deductions.marks)`. Every lost mark appears exactly once in `deductions`, and nothing is counted twice.
- A blank answer gets one `missing_point` deduction equal to `max_marks`.
- Never go below 0.

## Worked examples (SS1 maths guide)
- Q4 (6 marks): the student solved a different equation. Deductions: wrong_question 6. Awarded **0**.
- Q5 (6 marks): only √8 = 2√2 is right; √50 and √18 were simplified wrongly and the working is unfinished. Deductions: √50 step 1 + √18 step 1 + combine 1 + unfinished A2. Awarded 6 - 5 = **1**.
