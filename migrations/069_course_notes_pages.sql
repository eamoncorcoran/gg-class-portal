BEGIN;
/* Courses people work through at their own pace, whatever class they are linked
   to (the Grammar course is linked to the Irish for Primary Teaching class, but it
   is not that class's recordings and must not be folded into its weeks). */
ALTER TABLE courses ADD COLUMN IF NOT EXISTS self_paced boolean NOT NULL DEFAULT false;
/* A lesson's notes as a page of their own, shown under the player: the name of a
   file in web/public/grammar-notes (without .html). A lesson with a notes page and
   no video yet is shown, with "Video coming soon" where the player goes. */
ALTER TABLE course_lessons ADD COLUMN IF NOT EXISTS notes_page text;
DO $$ BEGIN
  ALTER TABLE course_lessons ADD CONSTRAINT course_lessons_notes_page_check CHECK (notes_page IS NULL OR notes_page ~ '^[a-z0-9-]{1,80}$');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
COMMIT;
