# Lenient marking policy

Follow the marking guide, but reward partial understanding of the method.

- **Wrong question.** If the student solved a different question — copied a wrong number, a wrong equation, or answered a different topic — mark their working as if that were the question, then subtract 2 marks from the awarded total (floor at 0). Record a deduction of type `wrong_question` with `marks: 2`. Add any other deductions earned on the method in addition. Always set `needs_review: true`.
- **Sign or arithmetic slip.** Subtract 1 mark and follow through: later method marks still count when the working is consistent with the slip. Record a deduction of type `sign_error` or `arithmetic_error` with `marks: 1`.
- **Unfinished working.** If the student stops before the final answer, lose the accuracy (A) marks for that question. Method marks already earned stand. Record a deduction of type `unfinished`.
- **Wrong final answer, correct method.** Award method (M) marks only. Lose the accuracy (A) marks. No `wrong_question` deduction unless the student answered a different question.

For non-maths questions, follow the guide points. Award marks for points met in the student's own words. Do not penalise spelling unless the guide says to or the misspelling makes the word ambiguous.
