-- Mock 1 (12 December 2026) packed towards the morning so the examiners
-- finish at 14:40 rather than 15:20. Nobody moves later, nobody more than an
-- hour earlier, and everybody keeps their examiner. In SQL so nobody is emailed.
UPDATE mock_oral_bookings b SET examiner = b.examiner + 1000
  FROM mock_oral_days d
  WHERE d.id = b.day_id AND b.status = 'booked' AND d.on_date = DATE '2026-12-12'
    AND b.id IN (
      'fff8944d-7614-481f-a3ff-4b6c61864afd', 'b65aa564-9303-4e84-96b6-b84ced31afb5', 'bee173d4-f28e-4181-b73a-0938f4eaf821',
      'db3782fa-16e5-46be-a992-564f2c4371a9', '1638d6f5-1367-41be-93e8-9870831bafe0', 'd888c1d5-633a-41d2-b5e2-f173bdd80daa',
      '6c345e28-d763-4928-a722-a2a7c25ac242', '30a84276-772a-4385-a0fe-0c79d966fa18', 'f72b1690-5d81-42d1-bc70-d53ea1eaed94',
      '70e558e0-1e93-405b-ba97-cc4745693e0d', 'ec174eac-d190-4f26-94af-3cd2c4838e3c');

UPDATE mock_oral_bookings b
   SET slot = m.slot, examiner = m.examiner,
       starts_at = ((d.on_date::text || ' ' || m.clock)::timestamp AT TIME ZONE 'Europe/Dublin')
  FROM (VALUES
    ('fff8944d-7614-481f-a3ff-4b6c61864afd'::uuid, 15, 3, '14:20'),  -- JohnglenCorcoran, was 14:40
    ('b65aa564-9303-4e84-96b6-b84ced31afb5'::uuid, 15, 4, '14:20'),  -- Sarah Dunning, was 14:40
    ('bee173d4-f28e-4181-b73a-0938f4eaf821'::uuid, 15, 5, '14:20'),  -- Jake Cunningham, was 14:40
    ('db3782fa-16e5-46be-a992-564f2c4371a9'::uuid, 15, 1, '14:20'),  -- Leona Temple, was 15:00
    ('1638d6f5-1367-41be-93e8-9870831bafe0'::uuid, 15, 2, '14:20'),  -- Jenna Jackson, was 15:00
    ('d888c1d5-633a-41d2-b5e2-f173bdd80daa'::uuid, 12, 3, '13:00'),  -- Tessa O Halloran, was 14:00
    ('6c345e28-d763-4928-a722-a2a7c25ac242'::uuid, 12, 5, '13:00'),  -- Sophie Kearns, was 14:00
    ('30a84276-772a-4385-a0fe-0c79d966fa18'::uuid, 13, 4, '13:40'),  -- Louise, was 14:00
    ('f72b1690-5d81-42d1-bc70-d53ea1eaed94'::uuid, 14, 3, '14:00'),  -- Holly Donnelly, was 15:00
    ('70e558e0-1e93-405b-ba97-cc4745693e0d'::uuid, 14, 4, '14:00'),  -- Megan Herdman, was 15:00
    ('ec174eac-d190-4f26-94af-3cd2c4838e3c'::uuid, 14, 5, '14:00')   -- Una Powers, was 15:00
  ) AS m(id, slot, examiner, clock), mock_oral_days d
  WHERE b.id = m.id AND d.id = b.day_id AND b.status = 'booked' AND b.examiner > 1000;

UPDATE mock_oral_bookings SET examiner = examiner - 1000 WHERE examiner > 1000;
