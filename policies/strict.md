# Strict marking policy

Follow the marking guide exactly. Students must answer the question that was actually asked.

- **Wrong question.** If the student solved a different question — copied a wrong number, a wrong equation, or answered a different topic — award 0 for that question. Their method may be right for the problem they wrote down, but it is not what was asked. Record one deduction of type `wrong_question` with `marks` equal to all the marks available. Always set `needs_review: true`.
- **Sign or arithmetic slip.** Lose the mark for the step where the slip happens. Then follow through: award later method (M) marks when the working is consistent with the slip. Record a deduction of type `sign_error` or `arithmetic_error` with 1 mark.
- **Unfinished working.** If the student stops before the final answer, lose the accuracy (A) marks for that question. Method marks already earned stand. Record a deduction of type `unfinished`.
- **Wrong final answer, correct method.** Award method (M) marks only. Lose the accuracy (A) marks. No `wrong_question` deduction unless the student answered a different question.

For non-maths questions, follow the guide points. Award marks for points met in the student's own words. Do not penalise spelling unless the guide says to or the misspelling makes the word ambiguous.
