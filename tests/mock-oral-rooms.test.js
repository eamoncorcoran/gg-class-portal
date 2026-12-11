import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SRAITHEANNA, cleanSurvey, matchBooking, plainName, sendsAtWords, sraithFile, studentGate } from '../src/oralrooms.js';
import { reportSendsAt } from '../src/mockoral.js';
import { PARTS, SECTIONS, TOTAL_MARKS, bandFor, buildReportPdf, cleanMarks, marksTotal, missingScores, reportFileName, sectionTotal } from '../src/oralreport.js';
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

test('a student gets in on the day and before it, and not once it is over', () => {
  const noon = new Date('2027-02-06T12:00:00Z');
  const day = (date, roomsOn = true) => ({ date, roomsOn });
  assert.equal(studentGate(day('2027-02-06'), noon), 'open');
  // Open before the day too: it can all be tried at any time.
  assert.equal(studentGate(day('2027-02-07'), noon), 'open');
  assert.equal(studentGate(day('2027-02-05'), noon), 'past');
  assert.equal(studentGate(day('2027-02-06', false), noon), 'off');
  // The day is Ireland's day: just after midnight in Dublin in summer is still yesterday in UTC.
  assert.equal(studentGate(day('2027-06-12'), new Date('2027-06-11T23:30:00Z')), 'open');
});

test('the sheet is the examiners\' own: Beannú 5, Sraith Pictiúr 80, Comhrá 120, 205 in all', () => {
  assert.deepEqual(SECTIONS.map((section) => [section.key, section.max]),
    [['beannu', 5], ['sraith', 80], ['comhra', 120]]);
  assert.deepEqual(PARTS.map((part) => [part.key, part.max]), [
    ['beannu', 5],
    ['sraith_cumarsaid', 50], ['sraith_cumas', 20], ['sraith_ceisteanna', 10],
    ['comhra_stor', 75], ['comhra_cumas', 45],
  ]);
  assert.equal(TOTAL_MARKS, 205);
});

test('the bands of a graded part cover every mark it can be given, once', () => {
  for (const part of PARTS.filter((entry) => entry.bands)) {
    for (let score = 0; score <= part.max; score += 1) {
      assert.equal(part.bands.filter((band) => score >= band.min && score <= band.max).length, 1, `${part.key} ${score}`);
    }
    assert.equal(part.bands[0].max, part.max, part.key);
    assert.equal(part.bands.at(-1).min, 0, part.key);
  }
  const part = (key) => PARTS.find((entry) => entry.key === key);
  assert.equal(bandFor(part('comhra_stor'), 64), 'Sármhaith');
  assert.equal(bandFor(part('comhra_stor'), 63), 'An-mhaith');
  assert.equal(bandFor(part('comhra_cumas'), 11), 'An-lag');
  assert.equal(bandFor(part('sraith_cumarsaid'), 27), 'Maith');
  assert.equal(bandFor(part('sraith_cumas'), 8), 'Measartha');
  assert.equal(bandFor(part('sraith_ceisteanna'), 8), '');
  assert.equal(bandFor(part('comhra_stor'), null), '');
});

test('a mark is a whole number between nought and the most that part is worth', () => {
  const marks = cleanMarks({
    scores: { beannu: 9, sraith_cumarsaid: -3, sraith_cumas: 15.6, sraith_ceisteanna: '7', comhra_stor: 'abc', comhra_cumas: 30, failtiu: 5 },
    feedback: { sraith: '  Go maith  ', beannu: 'x'.repeat(5000), nonsense: 'y' },
    overall: 'x',
  });
  assert.equal(marks.scores.beannu, 5);
  assert.equal(marks.scores.sraith_cumarsaid, 0);
  assert.equal(marks.scores.sraith_cumas, 16);
  assert.equal(marks.scores.sraith_ceisteanna, 7);
  assert.equal(marks.scores.comhra_stor, null);
  assert.equal(marks.feedback.sraith, 'Go maith');
  assert.equal(marks.feedback.beannu.length, 2000);
  assert.deepEqual(Object.keys(marks.scores).sort(), PARTS.map((part) => part.key).sort());
  assert.deepEqual(Object.keys(marks.feedback).sort(), SECTIONS.map((section) => section.key).sort());
  assert.deepEqual(missingScores(marks), ['Comhrá: Stór Gaeilge']);
  assert.equal(marksTotal(marks), 58);
  assert.equal(sectionTotal(marks, SECTIONS[1]), 23);
  // A sheet from before the sheet changed shape has every mark missing, so it is never sent as it stands.
  assert.equal(missingScores(cleanMarks({ scores: { failtiu: 5, filiocht: 30, sraith: 70, comhra: 100 } })).length, PARTS.length);
  assert.equal(missingScores(cleanMarks(null)).length, PARTS.length);
});

const FULL = { beannu: 5, sraith_cumarsaid: 44, sraith_cumas: 15, sraith_ceisteanna: 8, comhra_stor: 58, comhra_cumas: 33 };

test('the report is a PDF named for the student, whatever is written on the sheet', async () => {
  const marks = cleanMarks({ scores: FULL, overall: 'Obair mhaith.' });
  assert.equal(marksTotal(marks), 163);
  const pdf = await buildReportPdf({ title: 'Mock oral 1', studentName: 'Aoife Ní Bhriain', examinerName: 'Máire', date: new Date(), marks });
  assert.equal(pdf.subarray(0, 4).toString(), '%PDF');
  assert.equal(reportFileName('Aoife Ní Bhriain'), 'Mock oral feedback - Aoife Ni Bhriain.pdf');
  // Nothing written at all, and far too much written: both still make a report.
  const bare = await buildReportPdf({ title: 'Mock 1', studentName: 'A B', examinerName: 'Examiner 1', date: new Date(), marks: cleanMarks({ scores: FULL }) });
  assert.equal(bare.subarray(0, 4).toString(), '%PDF');
  const long = 'Tá go leor le rá agam faoin scrúdú seo. '.repeat(60);
  const heavy = await buildReportPdf({ title: 'Mock 1', studentName: 'A B', examinerName: 'Examiner 1', date: new Date(),
    marks: cleanMarks({ scores: FULL, feedback: { beannu: long, sraith: long, comhra: long }, overall: long }) });
  assert.equal(heavy.subarray(0, 4).toString(), '%PDF');
  assert.ok(heavy.length > bare.length);
});

/* Feedback is not sent as the examiner hands it in. It goes by itself at four
   on the Monday afternoon after, and can be changed until it does. */

test('feedback goes at four in the afternoon, Irish time, on the Monday after the oral', () => {
  // Winter: Ireland is on UTC. Mock 1 is a Saturday.
  assert.equal(reportSendsAt('2026-12-12').toISOString(), '2026-12-14T16:00:00.000Z');
  // Summer: four o'clock in Dublin is three o'clock UTC.
  assert.equal(reportSendsAt('2027-06-12').toISOString(), '2027-06-14T15:00:00.000Z');
  // Over the clock change (the last Sunday of March 2027 is the 28th).
  assert.equal(reportSendsAt('2027-03-27').toISOString(), '2027-03-29T15:00:00.000Z');
  // A Sunday goes the next day; a Monday waits for the Monday after, never the same afternoon.
  assert.equal(reportSendsAt('2026-12-13').toISOString(), '2026-12-14T16:00:00.000Z');
  assert.equal(reportSendsAt('2026-12-14').toISOString(), '2026-12-21T16:00:00.000Z');
  assert.equal(sendsAtWords('2026-12-12'), '4pm on Monday 14 December');
  assert.equal(sendsAtWords('2026-12-31'), '4pm on Monday 4 January');
});

test('handing a sheet in emails nothing: only the scheduler and the teacher send', () => {
  const submit = rooms.slice(rooms.indexOf('export async function submitMarks'), rooms.indexOf('/* ------------------------------------------------- changing a sheet later */'));
  assert.ok(submit.length > 200);
  assert.ok(!/sendReport|emailReport|sendMockOralReport/.test(submit));
  const reminders = read('../src/reminders.js');
  assert.match(reminders, /try \{ await runMockOralReports\(\); \} catch/);
  // No switch to forget: the job is part of the cycle that already runs every few minutes.
  assert.ok(reminders.indexOf('runMockOralReports()') > reminders.indexOf('cron.schedule(config.reminderCron'));
});

test('a sheet is claimed before it is sent, so it cannot go twice, and handed back if it does not go', () => {
  const job = rooms.slice(rooms.indexOf('export async function runMockOralReports'), rooms.indexOf('/* The marks are in.'));
  const claim = job.indexOf('SET report_sending_at=now(), report_attempts=report_attempts+1');
  assert.ok(claim > 0 && claim < job.indexOf('await sendReport('));
  assert.match(job, /WHERE id=\$1 AND report_emailed_at IS NULL AND \$\{NOT_SENDING\} RETURNING id/);
  // It is marked as emailed only after the mail server has taken it, so a restart mid-send cannot lose it.
  assert.ok(job.indexOf('SET report_emailed_at=now(), report_sending_at=NULL') > job.indexOf('await sendReport('));
  assert.match(rooms, /report_sending_at < now\(\) - interval '10 minutes'/);
  assert.match(job, /SET report_sending_at=NULL, report_attempts=report_attempts - \$2/);
  assert.match(job, /b\.report_attempts < \$2/);
  assert.match(job, /if \(now < reportSendsAt\(booking\.on_date\)\) continue;/);
  assert.match(job, /if \(missingScores\(cleanMarks\(booking\.marks\)\)\.length\) continue;/);
  assert.match(read('../migrations/074_mock_oral_feedback.sql'), /ADD COLUMN IF NOT EXISTS report_attempts integer NOT NULL DEFAULT 0;[\s\S]*ADD COLUMN IF NOT EXISTS report_sending_at timestamptz/);
});

test('an examiner can change their own sheet until it has been emailed, and not after', () => {
  const revise = rooms.slice(rooms.indexOf('export async function reviseMarks'), rooms.indexOf('/* -------------------------------------------------------------- reports */'));
  assert.match(revise, /AND report_emailed_at IS NULL AND \$\{NOT_SENDING\} RETURNING id/);
  assert.match(rooms, /const mine = "day_id=\$1 AND room_examiner=\$2 AND id=\$3 AND status='booked' AND room_status='done'"/);
  assert.match(revise, /already been emailed to the student/);
  assert.match(revise, /if \(missing\.length\) fail\(400/);
  assert.match(routes, /room\.get\('\/sheet', examinerOnly/);
  assert.match(routes, /room\.post\('\/revise', examinerOnly/);
  // The morning after, the shared link takes an examiner back to yesterday's rooms.
  assert.match(rooms, /const chosen = today \|\| review \|\| next;/);
  assert.match(rooms, /now < reportSendsAt\(before\.on_date\) \? shape\(before\) : null/);
  const examiner = read('../public/oral/examiner.js');
  assert.match(examiner, /data-review=/);
  assert.match(examiner, /send\('revise', \{ bookingId: review\.id, \.\.\.marks \}\)/);
});

test('a student has no report to download: it is emailed to them', () => {
  assert.match(routes, /room\.get\('\/report', examinerOnly/);
  assert.ok(!/studentReport/.test(rooms + routes));
  for (const file of ['../public/oral/room.js', '../public/oral/room.html', '../public/mock-oral.js']) {
    assert.ok(!/download (my|your) report|\/report\?/i.test(read(file)), file);
  }
  assert.ok(!/hasReport/.test(read('../src/mockoral.js')));
  assert.match(read('../public/oral/room.html'), /emailed to you on Monday at 4pm/);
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
  for (const file of ['../src/oralrooms.js', '../src/oralreport.js', '../src/routes/oralrooms.js', '../public/oral/room.js', '../public/oral/examiner.js', '../public/oral/rooms.js', '../public/oral/room.html', '../public/oral/examiner.html', '../public/oral/rooms.html', '../public/oral/sheet.js', '../public/oral/common.js', '../public/oral/join.js', '../src/email.js', '../migrations/074_mock_oral_feedback.sql']) {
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
  assert.match(rooms, /safeEqual\(String\(code \|\| ''\)\.trim\(\), want\)/);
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

/* A sraith pictiúr on the student's screen, and the survey on the way out. */

test('the examiner can show Imreoir Gortaithe or Rialacha na Scoile, and all six pictures of each are there', () => {
  assert.deepEqual(SRAITHEANNA.map((sraith) => sraith.title), ['Imreoir Gortaithe', 'Rialacha na Scoile']);
  for (const sraith of SRAITHEANNA) {
    assert.equal(sraith.images.length, 6);
    for (const file of sraith.images) {
      assert.ok(fs.statSync(new URL(`../content/sraith/img/${file}`, import.meta.url)).size > 10000, file);
      assert.equal(sraithFile(file), file);
    }
  }
  // Only those twelve are served to somebody holding a room link.
  assert.equal(sraithFile('an-ghaeilge-1.jpg'), '');
  assert.equal(sraithFile('../sraith.json'), '');
  assert.equal(sraithFile('imreoir-gortaithe-7.jpg'), '');
  assert.match(routes, /room\.post\('\/sraith', examinerOnly/);
  assert.match(rooms, /SET room_sraith=\$3\s+WHERE day_id=\$1 AND room_examiner=\$2 AND room_status='in_exam'/);
  // It comes down when the oral ends, so the next student starts with a clear screen.
  assert.match(rooms, /room_status='marking', ended_at=now\(\), room_sraith=''/);
  assert.match(rooms, /marks=NULL, room_sraith=''\n\s+WHERE id=\$1 AND day_id=\$2/);
  for (const file of ['../public/oral/room.js', '../public/oral/examiner.js']) assert.match(read(file), /classList\.toggle\('split', !!sraith\)/, file);
  assert.match(read('../public/oral/style.css'), /\.stage-row\.split \.stage\{flex:1\}/);
});

test('the exit survey asks the four questions, and is kept once', () => {
  const page = read('../public/oral/room.html');
  for (const question of ["One thing you're proud of from this oral?", 'One thing you learned from this oral?', 'Did you find this oral helpful?', 'Any questions?']) {
    assert.ok(page.includes(question), question);
  }
  assert.deepEqual(cleanSurvey({ proud: '  Mo chuid Gaeilge  ', learned: 'x'.repeat(3000), helpful: 'yes', questions: '', extra: 1 }),
    { proud: 'Mo chuid Gaeilge', learned: 'x'.repeat(1500), helpful: 'yes', questions: '' });
  assert.equal(cleanSurvey({ helpful: 'maybe' }).helpful, '');
  assert.equal(cleanSurvey({ helpful: false }).helpful, 'no');
  assert.deepEqual(cleanSurvey(null), { proud: '', learned: '', helpful: '', questions: '' });
  assert.match(rooms, /room_status IN \('marking','done'\) AND exit_survey_at IS NULL RETURNING id/);
  assert.match(routes, /room\.post\('\/survey'/);
  assert.match(routes, /admin\.get\('\/:id\/survey\.csv'/);
  // The spreadsheet never runs a student's answer as a formula.
  assert.match(rooms, /\^\[=\+\\-@\\t\]/);
});
