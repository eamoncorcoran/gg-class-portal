BEGIN;

/* Mock oral rooms.
   Until now a mock oral day ended at the booking: each examiner had a link to a
   meeting held somewhere else, and the portal's part was over once the student
   had it. With rooms switched on for a day, the oral itself happens here.

   A student opens the link they already have and waits. Each examiner has a
   private link to their own video room, sees who is waiting, and brings a
   student in. Beside the video is a marking sheet; when the oral is over the
   marks are submitted, and the student is emailed a report.

   Off by default, so a day that uses outside links carries on as it did. */
ALTER TABLE mock_oral_days ADD COLUMN IF NOT EXISTS rooms_on boolean NOT NULL DEFAULT false;

/* An examiner's email, for sending them their link, and the key that link
   carries. The key is all an examiner needs: they have no portal account. */
ALTER TABLE mock_oral_examiners ADD COLUMN IF NOT EXISTS email text NOT NULL DEFAULT '';
ALTER TABLE mock_oral_examiners ADD COLUMN IF NOT EXISTS room_key text;
ALTER TABLE mock_oral_examiners ADD COLUMN IF NOT EXISTS invited_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS mock_oral_examiners_key
  ON mock_oral_examiners(room_key) WHERE room_key IS NOT NULL;

/* Where a booking is on the day.
     ''         not examined yet (waiting, or not arrived)
     'in_exam'  in an examiner's room
     'marking'  the oral is over and the examiner is finishing the marks
     'done'     marks submitted, or finished without any
   room_examiner is whoever brought them in, which need not be the examiner
   they were booked with: any examiner who is free may take anyone waiting. */
ALTER TABLE mock_oral_bookings ADD COLUMN IF NOT EXISTS room_status text NOT NULL DEFAULT ''
  CHECK (room_status IN ('', 'in_exam', 'marking', 'done'));
ALTER TABLE mock_oral_bookings ADD COLUMN IF NOT EXISTS room_examiner integer;
ALTER TABLE mock_oral_bookings ADD COLUMN IF NOT EXISTS admitted_at timestamptz;
ALTER TABLE mock_oral_bookings ADD COLUMN IF NOT EXISTS ended_at timestamptz;
ALTER TABLE mock_oral_bookings ADD COLUMN IF NOT EXISTS room_chat jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE mock_oral_bookings ADD COLUMN IF NOT EXISTS marks jsonb;
ALTER TABLE mock_oral_bookings ADD COLUMN IF NOT EXISTS marks_submitted_at timestamptz;
ALTER TABLE mock_oral_bookings ADD COLUMN IF NOT EXISTS report_emailed_at timestamptz;

/* One student in a room at a time. Two examiners pressing Admit on the same
   student, or one examiner pressing it twice, is settled here rather than in
   code that might be running the two requests side by side. */
CREATE UNIQUE INDEX IF NOT EXISTS mock_oral_bookings_in_room
  ON mock_oral_bookings(day_id, room_examiner) WHERE room_status IN ('in_exam', 'marking');

COMMIT;
