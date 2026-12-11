-- The mock oral day is now 09:00 to 15:20: six orals, a break at 11:00, six
-- orals, a break at 13:20, five orals. Seventeen as before, but no lunch hour
-- and nothing after 15:20. Every future booking keeps its clock time where that
-- time still exists. 11:00 becomes 10:40 and 15:40 becomes 14:40 with the same
-- examiner; 16:00 becomes 15:00, after whoever already had 15:00.
-- Mock 1 (12 December 2026) is then laid out by hand on five examiners, as the
-- teacher asked. All of it here, not through the portal, so nobody is emailed.

-- Park everybody first so that no two bookings pass through one seat.
UPDATE mock_oral_bookings b SET examiner = b.examiner + 1000
  FROM mock_oral_days d
  WHERE d.id = b.day_id AND b.status = 'booked' AND d.on_date >= DATE '2026-12-12';

-- Mock 1, seat by seat.
UPDATE mock_oral_bookings b
   SET slot = m.slot, examiner = m.examiner,
       starts_at = ((d.on_date::text || ' ' || m.clock)::timestamp AT TIME ZONE 'Europe/Dublin')
  FROM (VALUES
    ('33ef374c-d391-4fa7-b3c6-83cf83bc974d'::uuid, 3, 5, '09:40'),  -- John o Looney
    ('435b020e-07cc-4434-b564-d7c695a02810'::uuid, 6, 2, '10:40'),  -- Michelle Conway
    ('24312c87-a52b-44b6-b62e-a0f798186f41'::uuid, 6, 4, '10:40'),  -- Amanda Dalton
    ('51980c58-9a11-4c7e-a7c4-8815d4c1cf9b'::uuid, 6, 5, '10:40'),  -- Sean O Hanlon
    ('8eb7d6cb-1607-4fa4-b2a0-ee961acf7aa7'::uuid, 6, 1, '10:40'),  -- Amy Comerford
    ('fe426726-5b8f-4c6c-b098-2eeec760cfbb'::uuid, 6, 3, '10:40'),  -- Claire Stapleton
    ('ffcb6a31-60df-4a33-a28b-d1dc2f1565d9'::uuid, 7, 1, '11:20'),  -- John O Callaghan
    ('26c7e45c-e8d7-46c8-a249-58e10c84a8fe'::uuid, 11, 4, '12:40'),  -- Lauren McKeon
    ('ff34d753-2e6b-4cbd-bf45-49a1805edfb6'::uuid, 11, 2, '12:40'),  -- Leah O Neill
    ('372871d1-cb9b-4139-a2f7-a582d9537e7e'::uuid, 11, 1, '12:40'),  -- Hannah Carroll
    ('ab0bfb0d-5c74-4f9a-a662-0df049db4a62'::uuid, 11, 3, '12:40'),  -- Chloe Rafferty
    ('f79dd035-7c91-4da9-9d39-b3c46ea70c1d'::uuid, 12, 1, '13:00'),  -- Rebecca Conway
    ('e6df37f1-8e21-458a-8539-eb1695042cd3'::uuid, 14, 2, '14:00'),  -- Sarah Codd
    ('b65aa564-9303-4e84-96b6-b84ced31afb5'::uuid, 16, 4, '14:40'),  -- Sarah Dunning
    ('bee173d4-f28e-4181-b73a-0938f4eaf821'::uuid, 16, 5, '14:40'),  -- Jake Cunningham
    ('fff8944d-7614-481f-a3ff-4b6c61864afd'::uuid, 16, 3, '14:40'),  -- JohnglenCorcoran
    ('70e558e0-1e93-405b-ba97-cc4745693e0d'::uuid, 17, 4, '15:00'),  -- Megan Herdman
    ('ec174eac-d190-4f26-94af-3cd2c4838e3c'::uuid, 17, 5, '15:00'),  -- Una Powers
    ('f72b1690-5d81-42d1-bc70-d53ea1eaed94'::uuid, 17, 3, '15:00')  -- Holly Donnelly
  ) AS m(id, slot, examiner, clock), mock_oral_days d
  WHERE b.id = m.id AND d.id = b.day_id AND b.status = 'booked' AND d.on_date = DATE '2026-12-12';

-- Everybody else, by the clock.
UPDATE mock_oral_bookings b
   SET slot = m.slot,
       examiner = b.examiner - 1000 + CASE WHEN m.was = '16:00'
         THEN (SELECT count(*) FROM mock_oral_bookings o
                WHERE o.day_id = b.day_id AND o.status = 'booked'
                  AND to_char(o.starts_at AT TIME ZONE 'Europe/Dublin', 'HH24:MI') = '15:00')
         ELSE 0 END,
       starts_at = ((d.on_date::text || ' ' || m.now)::timestamp AT TIME ZONE 'Europe/Dublin')
  FROM mock_oral_days d, (VALUES
    ('09:00', 1, '09:00'),
    ('09:20', 2, '09:20'),
    ('09:40', 3, '09:40'),
    ('10:00', 4, '10:00'),
    ('10:20', 5, '10:20'),
    ('10:40', 6, '10:40'),
    ('11:00', 6, '10:40'),
    ('11:20', 7, '11:20'),
    ('11:40', 8, '11:40'),
    ('12:00', 9, '12:00'),
    ('12:20', 10, '12:20'),
    ('12:40', 11, '12:40'),
    ('13:00', 12, '13:00'),
    ('13:40', 13, '13:40'),
    ('14:00', 14, '14:00'),
    ('14:20', 15, '14:20'),
    ('14:40', 16, '14:40'),
    ('15:00', 17, '15:00'),
    ('15:40', 16, '14:40'),
    ('16:00', 17, '15:00')
  ) AS m(was, slot, now)
  WHERE d.id = b.day_id AND b.examiner > 1000
    AND to_char(b.starts_at AT TIME ZONE 'Europe/Dublin', 'HH24:MI') = m.was;

-- Nobody is ever left parked.
UPDATE mock_oral_bookings SET examiner = examiner - 1000 WHERE examiner > 1000;

UPDATE mock_oral_days SET examiners = 5, updated_at = now() WHERE on_date = DATE '2026-12-12';
