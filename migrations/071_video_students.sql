BEGIN;
/* Video Students: a mark the teacher puts on a student, and a filter in
   Private messages that shows only them. For the students filmed for the
   YouTube series about joining the course, so their conversations are easy to
   find together. Teacher-only: no student route reads it. */
ALTER TABLE users ADD COLUMN IF NOT EXISTS video_student boolean NOT NULL DEFAULT false;
COMMIT;
