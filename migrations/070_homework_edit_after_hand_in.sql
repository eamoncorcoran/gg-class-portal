BEGIN;
/* Changing homework after handing it in.
   ------------------------------------------------------------------
   A student who has handed homework in may go back and change their answers
   until the teacher starts correcting it. While they are changing it, what they
   type goes into edited_answers, not answers: the teacher's queue keeps showing
   what was handed in, and a change left half made never reaches anybody. When
   they hand it in again, edited_answers becomes answers, the feedback is
   drafted afresh, and the moment is kept here so the review drawer can say the
   work was changed after the first hand-in. The first hand-in time and whether
   it was late stay as they were. */
ALTER TABLE homework_submissions
  ADD COLUMN IF NOT EXISTS edited_answers jsonb,
  ADD COLUMN IF NOT EXISTS resubmitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS resubmissions integer NOT NULL DEFAULT 0;
COMMIT;
