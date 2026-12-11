BEGIN;

/* Mock oral feedback goes out by itself.
   A sheet is no longer emailed the moment the examiner hands it in. Every
   sheet of a day is emailed at three the next afternoon, by the scheduler,
   and until then the examiner can change it. This counts the tries, so a
   report that cannot be sent (an address that bounces) is tried a dozen times
   and then left for the teacher, rather than every five minutes for ever. */
ALTER TABLE mock_oral_bookings ADD COLUMN IF NOT EXISTS report_attempts integer NOT NULL DEFAULT 0;
/* Set while one report is on its way to the mail server, and cleared when it
   has gone or failed. If the server stops in between, the mark goes stale and
   the report is sent again, so a restart can never lose one. */
ALTER TABLE mock_oral_bookings ADD COLUMN IF NOT EXISTS report_sending_at timestamptz;

/* The sraith pictiúr the examiner is showing the student, if any: its slug.
   Cleared when the oral ends. */
ALTER TABLE mock_oral_bookings ADD COLUMN IF NOT EXISTS room_sraith text NOT NULL DEFAULT '';

/* What the student said on the way out: the four questions of the exit
   survey, answered once. */
ALTER TABLE mock_oral_bookings ADD COLUMN IF NOT EXISTS exit_survey jsonb;
ALTER TABLE mock_oral_bookings ADD COLUMN IF NOT EXISTS exit_survey_at timestamptz;

COMMIT;
