-- A mock oral day can go without its day-before reminder email.
-- Mock 1 (12 December 2026) does: the teacher called it off on the morning it was due.
ALTER TABLE mock_oral_days ADD COLUMN IF NOT EXISTS day_reminder_off boolean NOT NULL DEFAULT false;
UPDATE mock_oral_days SET day_reminder_off = true WHERE on_date = DATE '2026-12-12';
