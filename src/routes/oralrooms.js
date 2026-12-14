import express from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { audit } from '../audit.js';
import { asyncRoute } from '../middleware.js';
import { requireAdmin, requireAuth } from '../session.js';
import {
  addWalkIn, adminState, adminStream, admit, endOral, examinerArrival, examinerCodeOk, examinerCodeSet, inviteExaminers, setExaminerCode,
  joinAsExaminer, joinAsStudent, joinExaminerRooms, joinInfo, openStream, reportPdf, resendReport, daySheets,
  saveMarks, say, sendBack, setExaminerContact, setExaminerName, setRoomsOn, studentArrival,
  answerSurvey, finishedSheet, reviseMarks, showSraith, sraithFile, submitMarks, surveyCsv, videoCheck, videoPass, whoIs,
} from '../oralrooms.js';
import path from 'node:path';
import { SRAITH_IMG_DIR } from '../sraith.js';

/* Mock oral rooms: what the three pages ask for.
   Mounted on /api/mock-oral, ahead of the booking routes. */
const router = express.Router();
const uuid = z.string().uuid();
const key = z.string().regex(/^[A-Za-z0-9_-]{20,80}$/);

/* ------------------------------------------------------- the room pages */

/* No sign-in on these either. A student shows the private token of their
   booking (?b=), an examiner the key from their invitation (?k=), and each can
   reach only what is theirs: a student their own oral, an examiner their own
   room and the names of the people waiting. */

/* A runaway page, or somebody trying keys. Counted for each link by itself,
   never for an address: six examiners saving sheets and a waiting room full
   of students must not be able to use up each other's allowance, whatever
   address they appear to come from. A request with no well-formed link is
   counted by address, and the limit on the whole site stops a script. */
const roomLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, limit: 1500, standardHeaders: true, legacyHeaders: false,
  keyGenerator: (req) => {
    const link = [req.query.b, req.query.k].find((value) => key.safeParse(value).success);
    return link ? `link:${link}` : ipKeyGenerator(req.ip || '');
  },
  message: { error: 'Too many requests from this connection. Wait a minute and try again.' },
});

const room = express.Router();
room.use(roomLimiter, asyncRoute(async (req, res, next) => {
  const b = key.safeParse(req.query.b).success ? req.query.b : '';
  const k = key.safeParse(req.query.k).success ? req.query.k : '';
  req.who = b || k ? await whoIs({ token: b, key: k }) : null;
  if (!req.who) return res.status(404).json({ error: 'That link is not valid any more.' });
  next();
}));

const examinerOnly = (req, res, next) => (req.who.role === 'examiner'
  ? next() : res.status(403).json({ error: 'That is for examiners.' }));

/* A student may only be in the building on the day. */
const onTheDay = asyncRoute(async (req, res, next) => {
  if (req.who.role !== 'student') return next();
  const arrival = await studentArrival(req.who);
  if (arrival.gate !== 'open') return res.status(403).json({ error: 'The waiting room is not open.', gate: arrival.gate });
  next();
});

room.get('/hello', asyncRoute(async (req, res) => {
  res.json(req.who.role === 'student'
    ? { role: 'student', ...(await studentArrival(req.who)) }
    : { role: 'examiner', ...(await examinerArrival(req.who)) });
}));

room.get('/events', onTheDay, asyncRoute(async (req, res) => {
  await openStream(req, res, req.who);
}));

room.get('/video', onTheDay, asyncRoute(async (req, res) => {
  res.json(await videoPass(req.who));
}));

room.post('/chat', asyncRoute(async (req, res) => {
  const parsed = z.object({ text: z.string().trim().min(1).max(1000) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Write a message first.' });
  await say(req.who, parsed.data.text);
  res.json({ ok: true });
}));

room.post('/name', examinerOnly, asyncRoute(async (req, res) => {
  const parsed = z.object({ name: z.string().trim().min(2).max(80) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Enter your name.' });
  await setExaminerName(req.who, parsed.data.name);
  res.json({ ok: true });
}));

room.post('/admit', examinerOnly, asyncRoute(async (req, res) => {
  const parsed = z.object({ bookingId: uuid }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Pick a student from the waiting room.' });
  await admit(req.who, parsed.data.bookingId);
  await audit({ actorId: null, action: 'mock_oral.admitted', entityType: 'mock_oral_booking', entityId: parsed.data.bookingId,
    metadata: { examiner: req.who.number }, ip: req.ip });
  res.json({ ok: true });
}));

room.post('/end', examinerOnly, asyncRoute(async (req, res) => {
  await endOral(req.who);
  res.json({ ok: true });
}));

room.post('/return', examinerOnly, asyncRoute(async (req, res) => {
  await sendBack(req.who);
  res.json({ ok: true });
}));

room.post('/marks', examinerOnly, asyncRoute(async (req, res) => {
  await saveMarks(req.who, req.body);
  res.json({ ok: true });
}));

room.post('/submit', examinerOnly, asyncRoute(async (req, res) => {
  const result = await submitMarks(req.who, req.body);
  await audit({ actorId: null, action: result.marked ? 'mock_oral.marked' : 'mock_oral.finished_unmarked',
    entityType: 'mock_oral_booking', entityId: result.bookingId,
    metadata: { examiner: req.who.number, emailed: result.emailed }, ip: req.ip });
  res.json(result);
}));

/* A sraith pictiúr, shown to the student in the room: on, changed or off. */
room.post('/sraith', examinerOnly, asyncRoute(async (req, res) => {
  const parsed = z.object({ key: z.string().max(60) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Pick a sraith.' });
  res.json(await showSraith(req.who, parsed.data.key));
}));

/* One of its pictures. Only the twelve that can be shown are served here, to
   somebody holding a room link. */
room.get('/sraith/:file', (req, res) => {
  const file = sraithFile(path.basename(String(req.params.file || '')));
  if (!file) return res.status(404).end();
  res.set('Cache-Control', 'private, max-age=86400');
  res.sendFile(path.join(SRAITH_IMG_DIR, file), (error) => { if (error && !res.headersSent) res.status(404).end(); });
});

/* The student's exit survey, once their oral is over. */
room.post('/survey', asyncRoute(async (req, res) => {
  if (req.who.role !== 'student') return res.status(403).json({ error: 'That is for students.' });
  res.json(await answerSurvey(req.who, req.body));
}));

/* A sheet the examiner has handed in, to look at again. */
room.get('/sheet', examinerOnly, asyncRoute(async (req, res) => {
  if (!uuid.safeParse(req.query.student).success) return res.status(400).json({ error: 'Pick a student.' });
  res.json(await finishedSheet(req.who, req.query.student));
}));

/* Changing one, which is allowed until it has been emailed to the student. */
room.post('/revise', examinerOnly, asyncRoute(async (req, res) => {
  if (!uuid.safeParse(req.body?.bookingId).success) return res.status(400).json({ error: 'Pick a student.' });
  const result = await reviseMarks(req.who, req.body.bookingId, req.body);
  await audit({ actorId: null, action: 'mock_oral.sheet_changed', entityType: 'mock_oral_booking', entityId: result.bookingId,
    metadata: { examiner: req.who.number, total: result.total }, ip: req.ip });
  res.json(result);
}));

/* The report as a PDF, for the examiner who wrote it. A student is emailed
   theirs the day after, and has no way to fetch it here. */
room.get('/report', examinerOnly, asyncRoute(async (req, res) => {
  const report = uuid.safeParse(req.query.student).success
    ? await reportPdf({ dayId: req.who.dayId, bookingId: req.query.student, examiner: req.who.number })
    : null;
  if (!report) return res.status(404).json({ error: 'There is no report for that oral yet.' });
  sendPdf(res, report, req.query.view === '1');
}));

function sendPdf(res, { pdf, fileName }, inline = false) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Disposition',
    `${inline ? 'inline' : 'attachment'}; filename="${fileName.replace(/[^\x20-\x7e]|"/g, '')}"; filename*=UTF-8''${encodeURIComponent(fileName)}`);
  res.end(pdf);
}

router.use('/public/room', room);

/* ------------------------------------------------------- the shared link */

/* /mock-oral/join: one link for a whole day. A student types a name and an
   email and is sent to their own waiting room; an examiner types the
   examiners' code and picks a room. What each is handed is the private link
   they would have been emailed. */
const join = express.Router();

/* A whole class can arrive from one school address in a few minutes. */
const joinLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, limit: 3000, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many requests from this connection. Wait a minute and try again.' },
});
/* Guesses at the examiners' code. Only wrong codes are counted, so six
   examiners coming in and out all day never meet this. */
const codeLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, limit: 12, standardHeaders: true, legacyHeaders: false, skipSuccessfulRequests: true,
  requestWasSuccessful: (_req, res) => res.statusCode !== 403,
  message: { error: 'Too many wrong codes from this connection. Wait ten minutes and try again.' },
});
join.use(joinLimiter);

join.get('/', asyncRoute(async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(await joinInfo());
}));

join.post('/student', asyncRoute(async (req, res) => {
  const parsed = z.object({
    name: z.string().trim().min(3).max(80).regex(/\S\s+\S/),
    email: z.string().trim().toLowerCase().email().max(200),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Enter your full name, first name and surname, and check your email address.' });
  const joined = await joinAsStudent(parsed.data);
  if (joined.walkIn) {
    await audit({ actorId: null, action: 'mock_oral.walk_in_self', entityType: 'mock_oral_day', entityId: joined.dayId,
      metadata: { name: parsed.data.name }, ip: req.ip });
  }
  res.json({ link: `/mock-oral/room?b=${joined.token}`, token: joined.token });
}));

const examinerCode = asyncRoute(async (req, res, next) => {
  if (!(await examinerCodeSet())) return res.status(503).json({ error: 'The examiners\' code is not set up yet. Use the link in your invitation email.' });
  if (!(await examinerCodeOk(req.body?.code))) return res.status(403).json({ error: 'That code is not right. Check it and try again.' });
  next();
});

join.post('/examiner', codeLimiter, examinerCode, asyncRoute(async (_req, res) => {
  res.json(await joinExaminerRooms());
}));

join.post('/examiner/room', codeLimiter, examinerCode, asyncRoute(async (req, res) => {
  const parsed = z.object({ number: z.number().int().min(1).max(40) }).safeParse({ number: req.body?.number });
  if (!parsed.success) return res.status(400).json({ error: 'Pick a room.' });
  const joined = await joinAsExaminer(parsed.data);
  await audit({ actorId: null, action: 'mock_oral.examiner_joined', entityType: 'mock_oral_day', entityId: joined.dayId,
    metadata: { examiner: joined.number }, ip: req.ip });
  res.json({ link: `/mock-oral/examiner?k=${joined.key}` });
}));

router.use('/public/join', join);

/* ------------------------------------------------------------ the teacher */

const admin = express.Router();
admin.use(requireAuth, requireAdmin);

/* The examiners' code, set here rather than in the environment. Empty goes
   back to the environment's. */
admin.put('/examiner-code', asyncRoute(async (req, res) => {
  const result = await setExaminerCode(req.body?.code, req.user.id);
  await audit({ actorId: req.user.id, action: 'mock_oral.examiner_code_set', entityType: 'settings', entityId: 'mockOralExaminerCode', metadata: result, ip: req.ip });
  res.json(result);
}));
admin.param('id', (req, res, next, value) => (uuid.safeParse(value).success
  ? next() : res.status(404).json({ error: 'That mock oral day is no longer there.' })));

/* Is the video service answering with the keys this server holds? */
admin.get('/video-check', asyncRoute(async (_req, res) => {
  res.json(await videoCheck());
}));

admin.get('/:id/survey.csv', asyncRoute(async (req, res) => {
  if (!uuid.safeParse(req.params.id).success) return res.status(404).end();
  const { label, csv } = await surveyCsv(req.params.id);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Disposition', `attachment; filename="${label.replace(/[^A-Za-z0-9 ]/g, '')} exit survey.csv"`);
  res.end(csv);
}));

admin.get('/:id/sheets', asyncRoute(async (req, res) => {
  if (!uuid.safeParse(req.params.id).success) return res.status(404).json({ error: 'That mock oral day is no longer there.' });
  res.json(await daySheets(req.params.id));
}));

admin.get('/:id', asyncRoute(async (req, res) => {
  res.json(await adminState(req.params.id));
}));

admin.get('/:id/events', asyncRoute(async (req, res) => {
  await adminStream(req, res, req.params.id);
}));

admin.post('/:id/on', asyncRoute(async (req, res) => {
  const parsed = z.object({ on: z.boolean() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Say whether rooms are on or off.' });
  await setRoomsOn(req.params.id, parsed.data.on);
  await audit({ actorId: req.user.id, action: parsed.data.on ? 'mock_oral.rooms_on' : 'mock_oral.rooms_off',
    entityType: 'mock_oral_day', entityId: req.params.id, ip: req.ip });
  res.json(await adminState(req.params.id));
}));

admin.put('/:id/examiners/:number', asyncRoute(async (req, res) => {
  const parsed = z.object({
    name: z.string().trim().max(80).optional().default(''),
    email: z.union([z.literal(''), z.string().trim().toLowerCase().email().max(200)]).optional().default(''),
  }).safeParse(req.body);
  const number = Number(req.params.number);
  if (!parsed.success || !Number.isInteger(number)) return res.status(400).json({ error: 'Check the name and the email address.' });
  await setExaminerContact({ dayId: req.params.id, number, ...parsed.data });
  res.json(await adminState(req.params.id));
}));

admin.post('/:id/invite', asyncRoute(async (req, res) => {
  const parsed = z.object({ number: z.number().int().min(1).optional() }).safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: 'Pick an examiner.' });
  const result = await inviteExaminers({ dayId: req.params.id, number: parsed.data.number ?? null });
  await audit({ actorId: req.user.id, action: 'mock_oral.examiners_invited', entityType: 'mock_oral_day', entityId: req.params.id,
    metadata: result, ip: req.ip });
  res.json({ ...result, ...(await adminState(req.params.id)) });
}));

admin.post('/:id/walk-in', asyncRoute(async (req, res) => {
  const parsed = z.object({
    name: z.string().trim().min(2).max(80),
    email: z.union([z.literal(''), z.string().trim().toLowerCase().email().max(200)]).optional().default(''),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Enter their full name, and check the email address.' });
  const added = await addWalkIn({ dayId: req.params.id, ...parsed.data, actor: req.user });
  await audit({ actorId: req.user.id, action: 'mock_oral.walk_in', entityType: 'mock_oral_day', entityId: req.params.id,
    metadata: { name: added.name, examiner: added.examiner }, ip: req.ip });
  res.status(201).json({ added, ...(await adminState(req.params.id)) });
}));

admin.get('/:id/report/:bookingId', asyncRoute(async (req, res) => {
  const report = uuid.safeParse(req.params.bookingId).success
    ? await reportPdf({ dayId: req.params.id, bookingId: req.params.bookingId }) : null;
  if (!report) return res.status(404).json({ error: 'There is no report for that oral yet.' });
  sendPdf(res, report, req.query.view === '1');
}));

admin.post('/:id/report/:bookingId/email', asyncRoute(async (req, res) => {
  if (!uuid.safeParse(req.params.bookingId).success) return res.status(404).json({ error: 'There is no report for that oral yet.' });
  res.json(await resendReport({ dayId: req.params.id, bookingId: req.params.bookingId }));
}));

router.use('/admin/rooms', admin);

export default router;
