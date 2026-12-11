import { AccessToken, RoomServiceClient, TrackSource } from 'livekit-server-sdk';
import { config } from './config.js';
import { one, query } from './db.js';
import { randomToken, safeEqual } from './security.js';
import { DAY_NUMBER, SLOTS, mockLabel, roomUrl, slotStartsAt, todayInIreland } from './mockoral.js';
import {
  SECTIONS, TOTAL_MARKS, buildReportPdf, cleanMarks, marksTotal, missingScores, reportFileName,
} from './oralreport.js';
import { sendMockOralExaminerInvite, sendMockOralReport } from './email.js';

/* Mock oral rooms: the oral itself, held in the portal.
   ------------------------------------------------------------------
   A day with rooms on works like an oral centre. Students arrive and wait.
   Each examiner has a room of their own, sees everybody who is waiting, and
   brings in whoever they choose: the student booked with them, or anybody
   else if they are running ahead. The oral is a two person video call.
   Beside it the examiner has a marking sheet, and when the oral is over they
   submit it, which gives them a PDF and emails the same report to the student.

   Three kinds of people use it, and none of them signs in:
     a student    is known by the private token of their booking (?b=)
     an examiner  is known by the key in the link they were emailed (?k=)
     the teacher  is an administrator of the portal, signed in as ever

   What is true is in the database: who is in which room, the chat, the marks.
   What is only passing is kept here in memory: who has the page open right
   now. The portal runs as one instance, so one memory is all there is, and a
   restart in the middle of a day loses nothing but a few seconds while every
   page reconnects by itself.

   The video is LiveKit. This file never touches a camera: it hands out short
   passes into LiveKit rooms and takes a student out of one when their oral
   ends. */

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

export const livekitReady = () => Boolean(config.livekit.url && config.livekit.apiKey && config.livekit.apiSecret);

let roomService = null;
function livekit() {
  if (!roomService) {
    roomService = new RoomServiceClient(config.livekit.url.replace(/^ws/, 'http'), config.livekit.apiKey, config.livekit.apiSecret);
  }
  return roomService;
}

const roomName = (dayId, number) => `oral-${dayId}-${number}`;
const studentIdentity = (bookingId) => `student-${bookingId}`;
export const examinerUrl = (key) => `${config.appUrl}/mock-oral/examiner?k=${key}`;

/* Taking a student out of the video room. It fails harmlessly when they have
   already gone, which is the usual case, so nothing waits on it. */
function removeFromRoom(dayId, number, bookingId) {
  if (!livekitReady()) return;
  livekit().removeParticipant(roomName(dayId, number), studentIdentity(bookingId)).catch(() => {});
}

/* ------------------------------------------------------------ who is here */

/* A student whose page has been closed this long is no longer shown as
   waiting. Shorter, and a phone that slept for a moment would lose its place. */
export const GONE_AFTER_MS = 45 * 1000;
/* Bookings and examiner names can change behind this module's back, through
   the booking pages. The picture of a day is re-read this often while anybody
   is looking at it. */
const REREAD_MS = 30 * 1000;

/* dayId -> what is only true right now */
const days = new Map();
function liveDay(dayId) {
  let live = days.get(dayId);
  if (!live) {
    live = { streams: new Map(), lastSeen: new Map(), arrived: new Map(), day: null, readAt: 0, timer: null };
    days.set(dayId, live);
  }
  return live;
}
const isOnline = (live, id) => (live.streams.get(id)?.size || 0) > 0;
const studentId = (bookingId) => `s:${bookingId}`;
const examinerId = (number) => `e:${number}`;

/* An examiner number that is working this day has a row and a key. Rows are
   only made when the teacher names somebody, so the gaps are filled here. */
async function ensureExaminers(dayId, count) {
  await query(
    `INSERT INTO mock_oral_examiners(day_id, number)
     SELECT $1, n FROM generate_series(1, $2::int) n ON CONFLICT (day_id, number) DO NOTHING`, [dayId, count]);
  const keyless = await query('SELECT number FROM mock_oral_examiners WHERE day_id=$1 AND room_key IS NULL', [dayId]);
  for (const row of keyless.rows) {
    await query('UPDATE mock_oral_examiners SET room_key=$3 WHERE day_id=$1 AND number=$2 AND room_key IS NULL',
      [dayId, row.number, randomToken(24)]);
  }
}

/* The whole of a day as the database has it. */
async function readDay(dayId) {
  const day = await one(
    `SELECT d.id, d.on_date, d.examiners, d.rooms_on, ${DAY_NUMBER} day_number FROM mock_oral_days d WHERE d.id=$1`, [dayId]);
  if (!day) return null;
  const read = () => query(
    'SELECT number, name, email, room_key, invited_at FROM mock_oral_examiners WHERE day_id=$1 AND number <= $2 ORDER BY number',
    [dayId, day.examiners]);
  let examiners = await read();
  if (day.rooms_on && (examiners.rows.length < day.examiners || examiners.rows.some((row) => !row.room_key))) {
    await ensureExaminers(dayId, day.examiners);
    examiners = await read();
  }
  const bookings = await query(
    `SELECT b.id, b.slot, b.examiner, b.room_status, b.room_examiner, b.admitted_at, b.ended_at,
            b.room_chat, b.marks, b.marks_submitted_at, b.report_emailed_at,
            COALESCE(NULLIF(b.name,''), u.name, '') name,
            COALESCE(NULLIF(b.email,''), u.email, '') email
     FROM mock_oral_bookings b LEFT JOIN users u ON u.id=b.student_id
     WHERE b.day_id=$1 AND b.status='booked' ORDER BY b.slot, b.examiner`, [dayId]);
  return {
    id: day.id,
    date: day.on_date,
    label: mockLabel(day.day_number),
    roomsOn: day.rooms_on,
    examinerCount: day.examiners,
    examiners: new Map(examiners.rows.map((row) => [row.number, row])),
    bookings: bookings.rows,
  };
}

async function dayFor(dayId, { fresh = false } = {}) {
  const live = liveDay(dayId);
  if (fresh || !live.day || Date.now() - live.readAt > REREAD_MS) {
    live.day = await readDay(dayId);
    live.readAt = Date.now();
  }
  return live.day;
}

/* ------------------------------------------------- what each person sees */

const ms = (value) => (value ? new Date(value).getTime() : null);
const examinerName = (day, number) => day.examiners.get(number)?.name || '';

function pictureOf(day, live) {
  const now = Date.now();
  const byId = new Map(day.bookings.map((booking) => [booking.id, booking]));

  const waiting = day.bookings
    .filter((booking) => booking.room_status === '')
    .map((booking) => {
      const id = studentId(booking.id);
      const online = isOnline(live, id);
      const seen = live.lastSeen.get(id) || 0;
      return { booking, online, here: online || now - seen < GONE_AFTER_MS };
    })
    .filter((entry) => entry.here)
    .map(({ booking, online }) => ({
      id: booking.id,
      name: booking.name,
      start: SLOTS[booking.slot - 1]?.start || '',
      slot: booking.slot,
      bookedWith: booking.examiner,
      arrivedAt: live.arrived.get(booking.id) || now,
      online,
    }));

  const rooms = Array.from({ length: day.examinerCount }, (_, index) => {
    const number = index + 1;
    const current = day.bookings.find((booking) => booking.room_examiner === number
      && (booking.room_status === 'in_exam' || booking.room_status === 'marking'));
    return {
      number,
      name: examinerName(day, number),
      online: isOnline(live, examinerId(number)),
      examined: day.bookings.filter((booking) => booking.room_examiner === number && booking.room_status === 'done').length,
      student: current ? {
        id: current.id,
        name: current.name,
        status: current.room_status,
        admittedAt: ms(current.admitted_at),
        online: isOnline(live, studentId(current.id)),
      } : null,
    };
  });

  return { now, byId, waiting, rooms };
}

function studentView(day, live, bookingId) {
  const { now, byId, rooms } = pictureOf(day, live);
  const booking = byId.get(bookingId);
  // Cancelled, or moved off the day, while the page was open.
  if (!booking) return { role: 'student', title: day.label, now, me: { name: '', status: 'gone' }, exam: null };
  const status = booking.room_status === '' ? 'waiting' : booking.room_status === 'in_exam' ? 'in_exam' : 'done';
  const room = status === 'in_exam' ? rooms.find((entry) => entry.number === booking.room_examiner) : null;
  return {
    role: 'student',
    title: day.label,
    now,
    me: { name: booking.name, status, start: SLOTS[booking.slot - 1]?.start || '', report: Boolean(booking.marks_submitted_at) },
    exam: room ? {
      examinerName: room.name,
      roomNo: room.number,
      examinerOnline: room.online,
      admittedAt: ms(booking.admitted_at),
      chat: booking.room_chat || [],
    } : null,
  };
}

/* An examiner's own students first, then everybody else, each in the order
   they are due. Anybody may be admitted by anybody; this only decides who is
   at the top of whose list. */
function waitingFor(waiting, number) {
  return waiting
    .map((entry) => ({ ...entry, mine: entry.bookedWith === number }))
    .sort((a, b) => Number(b.mine) - Number(a.mine) || a.slot - b.slot || a.arrivedAt - b.arrivedAt);
}

function examinerView(day, live, number) {
  const { now, byId, waiting, rooms } = pictureOf(day, live);
  const mine = rooms.find((room) => room.number === number);
  const others = rooms.filter((room) => room.number !== number);
  const current = mine?.student ? byId.get(mine.student.id) : null;
  return {
    role: 'examiner',
    title: day.label,
    now,
    sheet: { sections: SECTIONS, total: TOTAL_MARKS },
    me: {
      ...mine,
      email: day.examiners.get(number)?.email || '',
      student: current ? {
        ...mine.student,
        email: current.email,
        start: SLOTS[current.slot - 1]?.start || '',
        chat: current.room_chat || [],
        marks: current.marks || null,
      } : null,
    },
    waiting: waitingFor(waiting, number),
    rooms: others,
    // Booked for today and neither examined nor in a room: how much of the day is left.
    toCome: day.bookings.filter((booking) => booking.room_status === '').length,
  };
}

function adminView(day, live) {
  const { now, waiting, rooms } = pictureOf(day, live);
  const arrived = new Set(waiting.map((entry) => entry.id));
  return {
    role: 'admin',
    title: day.label,
    date: day.date,
    now,
    roomsOn: day.roomsOn,
    videoReady: livekitReady(),
    sheet: { total: TOTAL_MARKS },
    rooms: rooms.map((room) => {
      const row = day.examiners.get(room.number);
      return {
        ...room,
        email: row?.email || '',
        invitedAt: ms(row?.invited_at),
        link: row?.room_key ? examinerUrl(row.room_key) : '',
      };
    }),
    waiting: waiting.sort((a, b) => a.slot - b.slot || a.arrivedAt - b.arrivedAt),
    notArrived: day.bookings
      .filter((booking) => booking.room_status === '' && !arrived.has(booking.id))
      .map((booking) => ({ id: booking.id, name: booking.name, start: SLOTS[booking.slot - 1]?.start || '', bookedWith: booking.examiner })),
    done: day.bookings
      .filter((booking) => booking.room_status === 'done')
      .sort((a, b) => ms(b.ended_at) - ms(a.ended_at))
      .map((booking) => ({
        id: booking.id,
        name: booking.name,
        email: booking.email,
        roomNo: booking.room_examiner,
        examiner: examinerName(day, booking.room_examiner) || `Examiner ${booking.room_examiner}`,
        minutes: booking.admitted_at && booking.ended_at ? Math.max(1, Math.round((ms(booking.ended_at) - ms(booking.admitted_at)) / 60000)) : null,
        total: booking.marks_submitted_at ? marksTotal(booking.marks) : null,
        emailed: Boolean(booking.report_emailed_at),
      })),
  };
}

function viewFor(day, live, who) {
  if (who.role === 'student') return studentView(day, live, who.bookingId);
  if (who.role === 'examiner') return examinerView(day, live, who.number);
  return adminView(day, live);
}

/* ---------------------------------------------------------- live updates */

/* Tell everybody looking at a day what it looks like now. Calls made close
   together become one telling: forty students arriving in the same minute
   should not be forty rounds of messages to forty examiners. */
function changed(dayId, { fresh = true } = {}) {
  const live = liveDay(dayId);
  if (fresh) live.readAt = 0;
  if (live.timer) return;
  live.timer = setTimeout(async () => {
    live.timer = null;
    if (!live.streams.size) { live.day = null; return; }
    try {
      const day = await dayFor(dayId);
      if (!day) return;
      for (const [, open] of live.streams) {
        for (const stream of open) stream.res.write(`data: ${JSON.stringify(viewFor(day, live, stream.who))}\n\n`);
      }
    } catch (error) {
      console.error(`Mock oral rooms: could not send an update: ${error.message}`);
    }
  }, 40);
}

/* A page's live connection. It stays open for as long as the page does, and
   the page's presence is exactly this connection being open. */
export async function openStream(req, res, who) {
  const day = await dayFor(who.dayId, { fresh: true });
  if (!day) fail(404, 'That mock oral day is no longer there.');
  const live = liveDay(who.dayId);

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 2000\n\n');

  const stream = { res, who };
  if (!live.streams.has(who.id)) live.streams.set(who.id, new Set());
  live.streams.get(who.id).add(stream);
  if (who.role === 'student' && !live.arrived.has(who.bookingId)) live.arrived.set(who.bookingId, Date.now());
  changed(who.dayId, { fresh: false });

  req.on('close', () => {
    const open = live.streams.get(who.id);
    open?.delete(stream);
    if (open && !open.size) live.streams.delete(who.id);
    live.lastSeen.set(who.id, Date.now());
    changed(who.dayId, { fresh: false });
    // And once more when they have been gone long enough to leave the list.
    if (who.role === 'student') setTimeout(() => changed(who.dayId, { fresh: false }), GONE_AFTER_MS + 500).unref();
  });
}

/* Proxies close a connection that says nothing; this says something. It also
   picks up what changed through the booking pages since the last look. */
setInterval(() => {
  for (const [dayId, live] of days) {
    if (!live.streams.size) continue;
    for (const [, open] of live.streams) for (const stream of open) stream.res.write(': ping\n\n');
    if (Date.now() - live.readAt > REREAD_MS) changed(dayId);
  }
}, 20 * 1000).unref();

/* ------------------------------------------------------- who is asking */

/* The door a student may come through: their own booking, on a day with
   rooms, on the day itself. Before the day their link shows when to come back. */
export function studentGate(day, now = new Date()) {
  if (!day.roomsOn) return 'off';
  const today = todayInIreland(now);
  if (day.date > today) return 'early';
  if (day.date < today) return 'past';
  return 'open';
}

/* Somebody who has shown a key, as { role, dayId, id, ... }, or null. */
export async function whoIs({ token = '', key = '' }) {
  if (key) {
    const row = await one(
      `SELECT e.day_id, e.number FROM mock_oral_examiners e
       JOIN mock_oral_days d ON d.id=e.day_id
       WHERE e.room_key=$1 AND e.number <= d.examiners AND d.rooms_on=true`, [key]);
    return row ? { role: 'examiner', dayId: row.day_id, number: row.number, id: examinerId(row.number) } : null;
  }
  if (token) {
    const row = await one(
      "SELECT b.id, b.day_id FROM mock_oral_bookings b WHERE b.manage_token=$1 AND b.status='booked'", [token]);
    return row ? { role: 'student', dayId: row.day_id, bookingId: row.id, id: studentId(row.id) } : null;
  }
  return null;
}

/* What a student's page needs before it connects: who they are, when their
   oral is, and whether the door is open yet. */
export async function studentArrival(who, now = new Date()) {
  const day = await dayFor(who.dayId, { fresh: true });
  const booking = day?.bookings.find((entry) => entry.id === who.bookingId);
  if (!day || !booking) fail(404, 'That booking link is not valid any more.');
  const slot = SLOTS[booking.slot - 1];
  return {
    name: booking.name,
    label: day.label,
    date: day.date,
    start: slot?.start || '',
    end: slot?.end || '',
    gate: booking.room_status === 'done' || booking.room_status === 'marking' ? 'done' : studentGate(day, now),
    report: Boolean(booking.marks_submitted_at),
  };
}

export async function examinerArrival(who) {
  const day = await dayFor(who.dayId, { fresh: true });
  if (!day) fail(404, 'That mock oral day is no longer there.');
  return { label: day.label, date: day.date, number: who.number, name: examinerName(day, who.number), videoReady: livekitReady() };
}

/* ------------------------------------------------------------ the video */

/* A pass into a video room, good for three hours. An examiner's is for their
   own room and lets them share their screen. A student's is for the room they
   have been brought into, for as long as they are in it, and is for a camera
   and a microphone only. */
export async function videoPass(who) {
  if (!livekitReady()) fail(503, 'Video is not set up on this portal yet.');
  let room;
  let identity;
  let name;
  let sources;
  const day = await dayFor(who.dayId, { fresh: true });
  if (who.role === 'examiner') {
    room = roomName(who.dayId, who.number);
    identity = `examiner-${who.number}`;
    name = examinerName(day, who.number) || `Examiner ${who.number}`;
    sources = [TrackSource.CAMERA, TrackSource.MICROPHONE, TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO];
  } else {
    const booking = day?.bookings.find((entry) => entry.id === who.bookingId);
    if (!booking || booking.room_status !== 'in_exam') fail(409, 'You are not in a room.');
    room = roomName(who.dayId, booking.room_examiner);
    identity = studentIdentity(booking.id);
    name = booking.name;
    sources = [TrackSource.CAMERA, TrackSource.MICROPHONE];
  }
  const pass = new AccessToken(config.livekit.apiKey, config.livekit.apiSecret, { identity, name, ttl: '3h' });
  pass.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: false, canPublishSources: sources });
  return { url: config.livekit.url, token: await pass.toJwt() };
}

/* ------------------------------------------------------------ examiners */

export async function setExaminerName(who, name) {
  await query('UPDATE mock_oral_examiners SET name=$3 WHERE day_id=$1 AND number=$2', [who.dayId, who.number, name]);
  changed(who.dayId);
}

/* Bring a student in. The update only lands if they are still free and this
   examiner's room is empty, and the database is what decides both, so two
   examiners pressing Admit on one student cannot both win. */
export async function admit(who, bookingId) {
  const day = await dayFor(who.dayId, { fresh: true });
  const booking = day?.bookings.find((entry) => entry.id === bookingId);
  if (!booking) fail(404, 'That student is not booked on this day.');
  const live = liveDay(who.dayId);
  if (booking.room_status === '' && !isOnline(live, studentId(bookingId))) {
    fail(409, `${booking.name} has lost their connection. Try again when they are back.`);
  }
  let row;
  try {
    row = await one(
      `UPDATE mock_oral_bookings
       SET room_status='in_exam', room_examiner=$3, admitted_at=now(), ended_at=NULL, room_chat='[]'::jsonb, marks=NULL
       WHERE id=$1 AND day_id=$2 AND status='booked' AND room_status='' RETURNING id`,
      [bookingId, who.dayId, who.number]);
  } catch (error) {
    if (error.code === '23505') fail(409, 'Finish the oral you are in, and submit the marks, before admitting somebody else.');
    throw error;
  }
  if (!row) {
    const taken = booking.room_examiner && booking.room_examiner !== who.number
      ? examinerName(day, booking.room_examiner) || `Examiner ${booking.room_examiner}` : '';
    changed(who.dayId);
    fail(409, taken ? `${booking.name} was just admitted by ${taken}.` : `${booking.name} is no longer waiting.`);
  }
  changed(who.dayId);
}

/* The oral is over: the student leaves, and the examiner keeps them until the
   marks are in. */
export async function endOral(who) {
  const row = await one(
    `UPDATE mock_oral_bookings SET room_status='marking', ended_at=now()
     WHERE day_id=$1 AND room_examiner=$2 AND room_status='in_exam' RETURNING id`, [who.dayId, who.number]);
  if (row) removeFromRoom(who.dayId, who.number, row.id);
  changed(who.dayId);
}

/* Back to the waiting room, as if they had never been brought in: the wrong
   student, or one whose connection will not hold. */
export async function sendBack(who) {
  const row = await one(
    `UPDATE mock_oral_bookings
     SET room_status='', room_examiner=NULL, admitted_at=NULL, room_chat='[]'::jsonb, marks=NULL
     WHERE day_id=$1 AND room_examiner=$2 AND room_status='in_exam' RETURNING id`, [who.dayId, who.number]);
  if (!row) fail(409, 'That oral has already ended.');
  removeFromRoom(who.dayId, who.number, row.id);
  changed(who.dayId);
}

/* Kept as the examiner types, so a page that reloads has lost nothing. Nobody
   else is shown marks in progress, so nobody else is told. */
export async function saveMarks(who, body) {
  const row = await one(
    `UPDATE mock_oral_bookings SET marks=$3
     WHERE day_id=$1 AND room_examiner=$2 AND room_status IN ('in_exam','marking') RETURNING id`,
    [who.dayId, who.number, JSON.stringify(cleanMarks(body))]);
  if (!row) fail(409, 'There is nobody to mark.');
  liveDay(who.dayId).readAt = 0;
}

async function reportFor(dayId, bookingId) {
  const day = await dayFor(dayId, { fresh: true });
  const booking = day?.bookings.find((entry) => entry.id === bookingId);
  if (!booking || !booking.marks_submitted_at) return null;
  const examiner = examinerName(day, booking.room_examiner) || `Examiner ${booking.room_examiner}`;
  const pdf = await buildReportPdf({
    title: day.label,
    studentName: booking.name,
    examinerName: examiner,
    date: booking.ended_at || booking.marks_submitted_at,
    marks: booking.marks,
  });
  return { pdf, fileName: reportFileName(booking.name), booking, examiner, label: day.label };
}

/* The report to the student. An email that fails does not undo the marks: the
   teacher sees it was not sent and can send it again. */
async function emailReport(dayId, bookingId) {
  const report = await reportFor(dayId, bookingId);
  if (!report) return false;
  const row = await one('SELECT manage_token FROM mock_oral_bookings WHERE id=$1', [bookingId]);
  try {
    const result = await sendMockOralReport({
      student: { name: report.booking.name, email: report.booking.email },
      label: report.label,
      examiner: report.examiner,
      total: marksTotal(report.booking.marks),
      outOf: TOTAL_MARKS,
      pdf: report.pdf,
      fileName: report.fileName,
      manageUrl: row?.manage_token ? `${config.appUrl}/mock-oral?b=${row.manage_token}` : '',
      bookingId,
    });
    if (result?.suppressed) return false;
    await query('UPDATE mock_oral_bookings SET report_emailed_at=now() WHERE id=$1', [bookingId]);
    return true;
  } catch (error) {
    console.error(`Mock oral report email failed: ${error.message}`);
    return false;
  }
}

/* The marks are in. With `skip`, the oral is finished without any: no report,
   no email. Either way the examiner is free for the next student. */
export async function submitMarks(who, body) {
  const marks = body?.skip ? null : cleanMarks(body);
  if (marks) {
    const missing = missingScores(marks);
    if (missing.length) fail(400, `Give a mark for ${missing.join(', ')}.`);
  }
  const row = await one(
    `UPDATE mock_oral_bookings
     SET room_status='done', marks=$3, marks_submitted_at=CASE WHEN $3::jsonb IS NULL THEN NULL ELSE now() END
     WHERE day_id=$1 AND room_examiner=$2 AND room_status='marking'
     RETURNING id, COALESCE(NULLIF(email,''), (SELECT u.email FROM users u WHERE u.id=student_id), '') email`,
    [who.dayId, who.number, marks ? JSON.stringify(marks) : null]);
  if (!row) {
    const still = await one(
      "SELECT 1 FROM mock_oral_bookings WHERE day_id=$1 AND room_examiner=$2 AND room_status='in_exam'", [who.dayId, who.number]);
    fail(409, still ? 'End the oral before you submit the marks.' : 'There is nobody to mark.');
  }
  const emailed = marks ? await emailReport(who.dayId, row.id) : false;
  changed(who.dayId);
  return { bookingId: row.id, marked: Boolean(marks), emailed, email: row.email };
}

/* ---------------------------------------------------------------- chat */

/* A private chat between an examiner and the student in their room: a word,
   a spelling, a note. It belongs to the oral and starts empty for each one. */
export async function say(who, text) {
  const message = JSON.stringify([{ from: who.role, text, at: Date.now() }]);
  const row = who.role === 'student'
    ? await one(
      `UPDATE mock_oral_bookings SET room_chat = room_chat || $2::jsonb
       WHERE id=$1 AND room_status='in_exam' AND jsonb_array_length(room_chat) < 300 RETURNING id`, [who.bookingId, message])
    : await one(
      `UPDATE mock_oral_bookings SET room_chat = room_chat || $3::jsonb
       WHERE day_id=$1 AND room_examiner=$2 AND room_status='in_exam' AND jsonb_array_length(room_chat) < 300 RETURNING id`,
      [who.dayId, who.number, message]);
  if (!row) fail(409, 'There is nobody in the room to message.');
  changed(who.dayId);
}

/* -------------------------------------------------------------- reports */

/* The PDF for whoever may have it: the examiner who marked it, the teacher,
   or the student it is about. */
export async function reportPdf({ dayId, bookingId, examiner = null }) {
  const report = await reportFor(dayId, bookingId);
  if (!report) return null;
  if (examiner !== null && report.booking.room_examiner !== examiner) return null;
  return { pdf: report.pdf, fileName: report.fileName };
}

export async function studentReport(token) {
  const row = await one(
    "SELECT id, day_id FROM mock_oral_bookings WHERE manage_token=$1 AND marks_submitted_at IS NOT NULL", [token]);
  return row ? reportPdf({ dayId: row.day_id, bookingId: row.id }) : null;
}

/* -------------------------------------------------------------- teacher */

export async function adminStream(req, res, dayId) {
  return openStream(req, res, { role: 'admin', dayId, id: `a:${randomToken(6)}` });
}

export async function adminState(dayId) {
  const day = await dayFor(dayId, { fresh: true });
  if (!day) fail(404, 'That mock oral day is no longer there.');
  return adminView(day, liveDay(dayId));
}

export async function setRoomsOn(dayId, on) {
  if (on && !livekitReady()) fail(409, 'Video is not set up on this portal yet, so rooms cannot be switched on.');
  const day = await one('UPDATE mock_oral_days SET rooms_on=$2, updated_at=now() WHERE id=$1 RETURNING examiners', [dayId, on]);
  if (!day) fail(404, 'That mock oral day is no longer there.');
  if (on) await ensureExaminers(dayId, day.examiners);
  changed(dayId);
}

/* An examiner's name and email. The outside link they may also have is left
   alone: it is what students are sent on a day that does not use rooms. */
export async function setExaminerContact({ dayId, number, name, email }) {
  const day = await one('SELECT examiners FROM mock_oral_days WHERE id=$1', [dayId]);
  if (!day) fail(404, 'That mock oral day is no longer there.');
  if (number < 1 || number > day.examiners) fail(400, 'That examiner is not working this day.');
  await query(
    `INSERT INTO mock_oral_examiners(day_id, number, name, email, room_key) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (day_id, number) DO UPDATE SET name=EXCLUDED.name, email=EXCLUDED.email`,
    [dayId, number, name, email, randomToken(24)]);
  changed(dayId);
}

/* Somebody who turns up without a booking. They are given the first free
   place on the day, one that has not started yet where there is one, and from
   then on they are a booked student like any other: their own link, a place in
   the waiting room, a report. The link is handed back for the teacher to send. */
export async function addWalkIn({ dayId, name, email, actor }) {
  const day = await dayFor(dayId, { fresh: true });
  if (!day) fail(404, 'That mock oral day is no longer there.');
  if (email && day.bookings.some((booking) => booking.email.toLowerCase() === email)) {
    fail(409, 'Somebody with that email address is already booked on this day.');
  }
  const taken = new Set(day.bookings.map((booking) => `${booking.slot}:${booking.examiner}`));
  const seats = [];
  for (let slot = 1; slot <= SLOTS.length; slot += 1) {
    for (let examiner = 1; examiner <= day.examinerCount; examiner += 1) {
      if (!taken.has(`${slot}:${examiner}`)) seats.push({ slot, examiner, startsAt: slotStartsAt(day.date, slot) });
    }
  }
  if (!seats.length) fail(409, 'Every place on this day is taken. Add an examiner to make room.');
  const seat = seats.find((entry) => entry.startsAt > new Date()) || seats[seats.length - 1];
  const token = randomToken(24);
  try {
    await query(
      `INSERT INTO mock_oral_bookings(day_id,name,email,manage_token,slot,examiner,starts_at,booked_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [dayId, name, email || null, token, seat.slot, seat.examiner, seat.startsAt, actor?.id || null]);
  } catch (error) {
    if (error.code === '23505') fail(409, 'That place was just taken. Try again.');
    throw error;
  }
  changed(dayId);
  return { name, link: roomUrl(token), token, start: SLOTS[seat.slot - 1].start, examiner: seat.examiner };
}

/* Each examiner is emailed their own link. One number sends to that examiner;
   none sends to every examiner who has an email. */
export async function inviteExaminers({ dayId, number = null }) {
  const day = await dayFor(dayId, { fresh: true });
  if (!day) fail(404, 'That mock oral day is no longer there.');
  if (!day.roomsOn) fail(409, 'Switch rooms on for this day first.');
  const chosen = [...day.examiners.values()].filter((row) => (number === null || row.number === number));
  const withEmail = chosen.filter((row) => row.email && row.room_key);
  let sent = 0;
  for (const row of withEmail) {
    try {
      const result = await sendMockOralExaminerInvite({
        examiner: { name: row.name, email: row.email, number: row.number },
        label: day.label,
        date: day.date,
        url: examinerUrl(row.room_key),
        dayId,
      });
      if (result?.suppressed) continue;
      await query('UPDATE mock_oral_examiners SET invited_at=now() WHERE day_id=$1 AND number=$2', [dayId, row.number]);
      sent += 1;
    } catch (error) {
      console.error(`Mock oral examiner invite failed: ${error.message}`);
    }
  }
  changed(dayId);
  return { sent, withoutEmail: chosen.length - withEmail.length, failed: withEmail.length - sent };
}

export async function resendReport({ dayId, bookingId }) {
  const emailed = await emailReport(dayId, bookingId);
  changed(dayId);
  return { emailed };
}

/* ------------------------------------------------------- the shared link */

/* One link for everybody, /mock-oral/join, for a day that has to run by
   itself. It asks whether you are a student or an examiner and sends each to
   the page they would have reached from their own private link:

     a student   gives their name and email. They are matched to their booking
                 for today, and somebody with no booking is given a place, so
                 nobody is ever left outside with nobody to ask.
     an examiner gives the examiners' code and picks their room.

   Nothing new is trusted with anything: what comes back is the same private
   link the emails carry, and the pages behind it are unchanged. */

const dateWords = (date) => new Intl.DateTimeFormat('en-IE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  .format(new Date(`${date}T12:00:00Z`)).replace(',', '');

/* How a name is compared: without accents, capitals, punctuation or spare
   spaces, so "Seán  O'Brien" and "sean o brien" are one person. */
export function plainName(name) {
  return String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

/* Which of a day's bookings is this person's, or null. The email decides. A
   name only counts when exactly one booking has it, so two students who share
   a name are never handed each other's oral. A booking that is not finished
   is preferred to one that is. */
export function matchBooking(bookings, { name, email }) {
  const open = (list) => list.find((booking) => booking.room_status !== 'done') || list[0] || null;
  const typed = String(email || '').trim().toLowerCase();
  const byEmail = typed ? bookings.filter((booking) => (booking.email || '').toLowerCase() === typed) : [];
  if (byEmail.length) return open(byEmail);
  const plain = plainName(name);
  const byName = plain ? bookings.filter((booking) => plainName(booking.name) === plain) : [];
  return byName.length === 1 ? byName[0] : null;
}

export const examinerCodeSet = () => config.mockOralExaminerCode.length >= 4;
export function examinerCodeOk(code) {
  return examinerCodeSet() && safeEqual(String(code || '').trim(), config.mockOralExaminerCode);
}

/* Today's mock oral day with rooms, and the next one after it. */
async function joinDays(now = new Date()) {
  const rows = await query(
    `SELECT d.id, d.on_date, ${DAY_NUMBER} day_number FROM mock_oral_days d
     WHERE d.rooms_on=true AND d.on_date >= $1::date ORDER BY d.on_date LIMIT 2`, [todayInIreland(now)]);
  const today = todayInIreland(now);
  const shape = (row) => (row ? { id: row.id, date: row.on_date, label: mockLabel(row.day_number), when: dateWords(row.on_date) } : null);
  const first = shape(rows.rows[0]);
  return first?.date === today ? { today: first, next: shape(rows.rows[1]) } : { today: null, next: first };
}

/* What the shared page shows before anybody has typed anything. */
export async function joinInfo(now = new Date()) {
  const { today, next } = await joinDays(now);
  const strip = (day) => (day ? { label: day.label, when: day.when } : null);
  return { today: strip(today), next: strip(next), examinerCode: examinerCodeSet(), videoReady: livekitReady() };
}

/* A student at the shared link: their own waiting room link, for today. */
export async function joinAsStudent({ name, email }, now = new Date()) {
  const { today, next } = await joinDays(now);
  if (!today) {
    fail(409, next
      ? `There are no mock orals today. ${next.label} is on ${next.when}. Come back to this page on the day.`
      : 'There are no mock orals today.');
  }
  const day = await dayFor(today.id, { fresh: true });
  let booking = matchBooking(day.bookings, { name, email });
  let walkIn = false;
  let token = '';
  if (!booking) {
    /* Two people arriving in the same second can be offered the same free
       place; the second simply asks again. */
    let added = null;
    for (let attempt = 0; attempt < 4 && !added; attempt += 1) {
      try {
        added = await addWalkIn({ dayId: today.id, name, email, actor: null });
      } catch (error) {
        if (error.status === 409 && /just taken/.test(error.message)) continue;
        if (error.status === 409 && /Every place/.test(error.message)) {
          fail(409, 'Every place today is taken, so you could not be added. Send your teacher a message.');
        }
        throw error;
      }
    }
    if (!added) fail(503, 'Could not add you just now. Try again.');
    token = added.token;
    walkIn = true;
  } else {
    /* Every booking made on the booking page has a token. One made for a
       student by the teacher may not, and is given one now. */
    const row = await one(
      `UPDATE mock_oral_bookings SET manage_token=COALESCE(manage_token, $2) WHERE id=$1 RETURNING manage_token`,
      [booking.id, randomToken(24)]);
    token = row.manage_token;
  }
  return { token, walkIn, bookingId: booking?.id || null, dayId: today.id };
}

/* A room somebody has just been sent to is held for twenty seconds, so two examiners
   picking at the same moment cannot both be sent into it. Once their page is
   open, the room shows as open for as long as it stays open. */
const HOLD_MS = 20 * 1000;
const held = new Map();
const holdKey = (dayId, number) => `${dayId}:${number}`;

async function examinerDay(now) {
  const { today, next } = await joinDays(now);
  const chosen = today || next;
  if (!chosen) fail(409, 'There is no mock oral day coming up with rooms switched on.');
  const day = await dayFor(chosen.id, { fresh: true });
  return { chosen, day, isToday: Boolean(today) };
}

/* The rooms of the day an examiner is working: today's, or before the day the
   next one, so a camera can be tried the evening before. */
export async function joinExaminerRooms(now = new Date()) {
  const { chosen, day, isToday } = await examinerDay(now);
  const live = liveDay(chosen.id);
  const { rooms } = pictureOf(day, live);
  return {
    label: chosen.label,
    when: chosen.when,
    isToday,
    rooms: rooms.map((room) => ({
      number: room.number,
      name: room.name,
      inUse: room.online || (held.get(holdKey(chosen.id, room.number)) || 0) > Date.now(),
    })),
  };
}

/* An examiner has picked a room: the private link to it. A room that is open
   on somebody's screen is refused, because two people in one room on the same
   link would throw each other out of the video. */
export async function joinAsExaminer({ number }, now = new Date()) {
  const { chosen, day } = await examinerDay(now);
  const row = day.examiners.get(number);
  if (!row?.room_key) fail(400, 'That room is not in use on this day. Pick another.');
  const live = liveDay(chosen.id);
  if (isOnline(live, examinerId(number))) {
    fail(409, `${row.name || 'Another examiner'} has Room ${number} open at the moment. Pick another room.`);
  }
  if ((held.get(holdKey(chosen.id, number)) || 0) > Date.now()) {
    fail(409, `Room ${number} was picked a moment ago. If that was you, wait a few seconds and pick it again. If not, pick another room.`);
  }
  held.set(holdKey(chosen.id, number), Date.now() + HOLD_MS);
  return { key: row.room_key, number, dayId: chosen.id };
}

/* Is the video service answering, with the keys this server holds? Asked by
   the teacher's page; the answer says what is wrong in words. */
export async function videoCheck() {
  if (!livekitReady()) return { ok: false, error: 'The three LIVEKIT settings are not all set.' };
  let timer;
  try {
    const rooms = await Promise.race([
      livekit().listRooms(),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('The video service did not answer in 8 seconds.')), 8000); }),
    ]);
    return { ok: true, openRooms: rooms.length };
  } catch (error) {
    return { ok: false, error: error.message || 'The video service refused the keys.' };
  } finally {
    clearTimeout(timer);
  }
}
