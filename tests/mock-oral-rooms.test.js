import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { matchBooking, plainName, studentGate } from '../src/oralrooms.js';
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

/* The shared link, /mock-oral/join: one address for a whole day that has to
   run with nobody minding it. */

test('a name is compared without accents, capitals or punctuation', () => {
  assert.equal(plainName("  Seán  O'Brien "), 'sean o brien');
  assert.equal(plainName('SEAN O BRIEN'), 'sean o brien');
  assert.equal(plainName('Aoife Ní Bhriain'), plainName('aoife ni bhriain'));
});

test('a student at the shared link is matched to their own booking, and never to a namesake', () => {
  const bookings = [
    { id: 'a', name: 'Seán Ó Briain', email: 'Sean@Example.com', room_status: '' },
    { id: 'b', name: 'Mary Walsh', email: 'mary1@example.com', room_status: '' },
    { id: 'c', name: 'Mary Walsh', email: 'mary2@example.com', room_status: '' },
    { id: 'd', name: 'Tadhg Walsh', email: 'tadhg@example.com', room_status: 'done' },
  ];
  // the email decides, whatever name is typed and however it is capitalised
  assert.equal(matchBooking(bookings, { name: 'Somebody Else', email: 'sean@example.com' }).id, 'a');
  // a different email, but the only booking in that name
  assert.equal(matchBooking(bookings, { name: 'sean o briain', email: 'other@example.com' }).id, 'a');
  // two bookings share the name: neither is handed over on the name alone
  assert.equal(matchBooking(bookings, { name: 'Mary Walsh', email: 'other@example.com' }), null);
  assert.equal(matchBooking(bookings, { name: 'Mary Walsh', email: 'mary2@example.com' }).id, 'c');
  // nobody at all: they are a walk-in
  assert.equal(matchBooking(bookings, { name: 'Nora Newcomer', email: 'nora@example.com' }), null);
});

test('the shared link is open to anybody, its code is a setting, and guesses are counted', () => {
  const get = (path) => ({ method: 'GET', path });
  assert.equal(openToAll(get('/mock-oral/join')), true);
  assert.equal(openToAll({ method: 'POST', path: '/api/mock-oral/public/join/student' }), true);
  assert.equal(openToAll({ method: 'POST', path: '/api/mock-oral/public/join/examiner' }), true);
  assert.match(server, /app\.get\('\/mock-oral\/join', oralPage\('join\.html'\)\)/);
  // The code is read from the environment and compared in constant time.
  assert.match(read('../src/config.js'), /mockOralExaminerCode: \(process\.env\.MOCK_ORAL_EXAMINER_CODE \|\| ''\)\.trim\(\)/);
  assert.match(rooms, /safeEqual\(String\(code \|\| ''\)\.trim\(\), config\.mockOralExaminerCode\)/);
  // Both examiner calls check the code and sit behind the limiter that counts wrong ones.
  assert.match(routes, /join\.post\('\/examiner', codeLimiter, examinerCode,/);
  assert.match(routes, /join\.post\('\/examiner\/room', codeLimiter, examinerCode,/);
  assert.match(routes, /requestWasSuccessful: \(_req, res\) => res\.statusCode !== 403/);
  // This repository is public: the code has no value in it, only a name, and Render asks for it.
  assert.match(read('../render.yaml'), /- key: MOCK_ORAL_EXAMINER_CODE\n\s+sync: false/);
  assert.doesNotMatch(read('../public/oral/join.js') + read('../public/oral/join.html'), /\d{4,}/);
});

test('an examiner is not sent into a room that is already open', () => {
  assert.match(rooms, /if \(isOnline\(live, examinerId\(number\)\)\) \{\s*fail\(409,/);
  assert.match(rooms, /held\.set\(holdKey\(chosen\.id, number\), Date\.now\(\) \+ HOLD_MS\)/);
});

test('rooms start by themselves: planned days are switched on and new days start on', () => {
  const byDefault = read('../migrations/073_mock_oral_rooms_by_default.sql');
  assert.match(byDefault, /ALTER COLUMN rooms_on SET DEFAULT true/);
  assert.match(byDefault, /UPDATE mock_oral_days SET rooms_on=true[\s\S]*on_date >= \(now\(\) AT TIME ZONE 'Europe\/Dublin'\)::date/);
});

test('the waiting room gives the student questions to think about, Irish with the English under it', () => {
  const page = read('../public/oral/room.js');
  for (const [ga, en] of [
    ['Inis dom fút féin', 'Tell me about yourself'],
    ['Cá bhfuil tú i do chónaí?', 'Where do you live?'],
    ['Cén saghas áiseanna atá ann?', 'What kind of facilities are there?'],
    ['An dtaitníonn do cheantar leat?', 'Do you like your area?'],
    ['Cén post atá agat?', 'What job do you have?'],
    ['Inis dom faoi do ghnáthlá oibre', 'Tell me about your typical working day'],
  ]) {
    assert.ok(page.includes(`['${ga}', '${en}']`), `${ga} is missing`);
  }
  assert.match(page, /textContent = `\(\$\{en\}\)`/);
});

test('somebody already examined is not reminded that their oral is coming', () => {
  assert.match(read('../src/mockoral.js'), /AND b\.room_status=''/);
});
