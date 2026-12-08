import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { studentGate } from '../src/oralrooms.js';
import { SECTIONS, TOTAL_MARKS, buildReportPdf, cleanMarks, marksTotal, missingScores, reportFileName } from '../src/oralreport.js';
import { openToAll } from '../src/wall.js';

/* Mock oral rooms.
   ------------------------------------------------------------------
   The orals themselves, held in the portal: a waiting room, a room for each
   examiner, a marking sheet and a report. These pin the rules that must not
   drift: who may come in and when, what a mark can be, and that one student
   can only ever be in one room. */

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const rooms = read('../src/oralrooms.js');
const routes = read('../src/routes/oralrooms.js');
const migration = read('../migrations/072_mock_oral_rooms.sql');
const server = read('../server.js');

test('a student gets in on the day itself and no other', () => {
  const noon = new Date('2027-02-06T12:00:00Z');
  const day = (date, roomsOn = true) => ({ date, roomsOn });
  assert.equal(studentGate(day('2027-02-06'), noon), 'open');
  assert.equal(studentGate(day('2027-02-07'), noon), 'early');
  assert.equal(studentGate(day('2027-02-05'), noon), 'past');
  assert.equal(studentGate(day('2027-02-06', false), noon), 'off');
  // The day is Ireland's day: just after midnight in Dublin in summer is still yesterday in UTC.
  assert.equal(studentGate(day('2027-06-12'), new Date('2027-06-11T23:30:00Z')), 'open');
});

test('the sheet is the four parts of the oral and adds up to 240', () => {
  assert.deepEqual(SECTIONS.map((section) => [section.key, section.max]),
    [['failtiu', 5], ['filiocht', 35], ['sraith', 80], ['comhra', 120]]);
  assert.equal(TOTAL_MARKS, 240);
});

test('a mark is a whole number between nought and the most that part is worth', () => {
  const marks = cleanMarks({ scores: { failtiu: 9, filiocht: -3, sraith: 61.6, comhra: 'abc' }, feedback: { sraith: '  Go maith  ' }, overall: 'x' });
  assert.equal(marks.scores.failtiu, 5);
  assert.equal(marks.scores.filiocht, 0);
  assert.equal(marks.scores.sraith, 62);
  assert.equal(marks.scores.comhra, null);
  assert.equal(marks.feedback.sraith, 'Go maith');
  assert.deepEqual(missingScores(marks), ['Comhrá']);
  assert.equal(marksTotal(marks), 67);
});

test('the report is a PDF named for the student', async () => {
  const marks = cleanMarks({ scores: { failtiu: 5, filiocht: 30, sraith: 70, comhra: 100 }, overall: 'Obair mhaith.' });
  const pdf = await buildReportPdf({ title: 'Mock oral 1', studentName: 'Aoife Ní Bhriain', examinerName: 'Máire', date: new Date(), marks });
  assert.equal(pdf.subarray(0, 4).toString(), '%PDF');
  assert.equal(reportFileName('Aoife Ní Bhriain'), 'Mock oral report - Aoife Ni Bhriain.pdf');
});

test('one student, one room: the database decides, not the page', () => {
  assert.match(migration, /UNIQUE INDEX IF NOT EXISTS mock_oral_bookings_in_room[\s\S]*room_status IN \('in_exam', ?'marking'\)/);
  assert.match(rooms, /WHERE id=\$1 AND day_id=\$2 AND status='booked' AND room_status=''/);
  assert.match(rooms, /error\.code === '23505'/);
});

test('a student can publish a camera and a microphone, and only an examiner a screen', () => {
  const student = rooms.match(/sources = \[TrackSource\.CAMERA, TrackSource\.MICROPHONE\];/);
  assert.ok(student);
  assert.match(rooms, /canPublishData: false/);
});

test('only an examiner can admit, end, send back or mark', () => {
  for (const path of ['admit', 'end', 'return', 'marks', 'submit', 'name']) {
    assert.match(routes, new RegExp(`room\\.post\\('/${path}', examinerOnly`), path);
  }
  assert.match(routes, /admin\.use\(requireAuth, requireAdmin\)/);
});

test('the room pages and their code are open, and what they show is not', () => {
  const get = (path) => ({ method: 'GET', path });
  assert.equal(openToAll(get('/mock-oral/room')), true);
  assert.equal(openToAll(get('/mock-oral/examiner')), true);
  assert.equal(openToAll(get('/oral/room.js')), true);
  assert.equal(openToAll(get('/api/mock-oral/public/room/hello')), true);
  assert.equal(openToAll(get('/api/mock-oral/admin/rooms/x')), false);
  assert.match(server, /req\.user\?\.role !== 'admin'\) return res\.redirect/);
});

test('the rooms are mounted ahead of the booking routes they sit inside', () => {
  assert.ok(server.indexOf("app.use('/api/mock-oral', oralRoomRoutes)") < server.indexOf("app.use('/api/mock-oral', mockOralRoutes)"));
});

test('nothing here is written with an em dash', () => {
  for (const file of ['../src/oralrooms.js', '../src/oralreport.js', '../src/routes/oralrooms.js', '../public/oral/room.js', '../public/oral/examiner.js', '../public/oral/rooms.js', '../public/oral/room.html', '../public/oral/examiner.html', '../public/oral/rooms.html', '../public/oral/sheet.js', '../public/oral/common.js']) {
    assert.ok(!read(file).includes('—'), file);
  }
});
