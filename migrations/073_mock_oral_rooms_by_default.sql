BEGIN;

/* Mock oral rooms start by themselves.
   Until now each day's rooms had to be switched on by the teacher before the
   day, and a day nobody remembered to switch on had no rooms and sent out
   reminders with no link in them. Now a mock oral day is held in the portal
   unless the teacher switches its rooms off: the days already planned are
   switched on here, and every day made from now on starts that way.

   Switched on, a student's emails carry their own link to the waiting room,
   which opens on the day itself and not before. */
ALTER TABLE mock_oral_days ALTER COLUMN rooms_on SET DEFAULT true;
UPDATE mock_oral_days SET rooms_on=true, updated_at=now()
 WHERE rooms_on=false AND on_date >= (now() AT TIME ZONE 'Europe/Dublin')::date;

COMMIT;
