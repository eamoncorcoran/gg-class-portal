-- Ciorcal cainte: the Thursday evenings up to the oral exams.
--
-- 7pm Irish time. One before Christmas, then every week from the second week
-- back in January: ten in all. Three chats of eight minutes each, with the
-- same questions drilled in all three; the questions are added once they are
-- agreed. Videos are uploaded from the dashboard. A date that already has a
-- ciorcal cainte is left alone, so this can be run again without doubling up.

INSERT INTO ciorcal_sessions (title, starts_at, rounds, round_seconds, wrap_seconds, questions)
SELECT 'Ciorcal Cainte', (d || ' 19:00')::timestamp AT TIME ZONE 'Europe/Dublin', 3, 480, 30, '[[],[],[]]'::jsonb
FROM unnest(ARRAY[
  '2026-12-17',
  '2027-01-14', '2027-01-21', '2027-01-28',
  '2027-02-04', '2027-02-11', '2027-02-18', '2027-02-25',
  '2027-03-04', '2027-03-11'
]) AS d
WHERE NOT EXISTS (
  SELECT 1 FROM ciorcal_sessions s
  WHERE s.starts_at = (d || ' 19:00')::timestamp AT TIME ZONE 'Europe/Dublin'
);
