import express from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { audit } from '../audit.js';
import { asyncRoute } from '../middleware.js';
import { requireAdmin, requireAuth } from '../session.js';
import {
  addToVideo, adminState, adminStream, answerSurvey, askToMove, copySession, createSession, deleteSession, hello,
  joinInfo, joinSession, listSessions, openStream, setReady, startVideo, surveyCsv, updateSession, videoFile, videoPass, whoIs, reportTrouble, summaryFile, calendarSessions, reportPerson,
} from '../ciorcal.js';

/* Ciorcal cainte: what its two pages ask for. Mounted on /api/ciorcal. */
const router = express.Router();
const uuid = z.string().uuid();
const key = z.string().regex(/^[A-Za-z0-9_-]{20,80}$/);

/* ------------------------------------------------------- the shared link */

/* A whole class can arrive from one address in a few minutes. */
const joinLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, limit: 3000, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many requests from this connection. Wait a minute and try again.' },
});

router.get('/public/next', joinLimiter, asyncRoute(async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(await joinInfo());
}));

/* Names and times only, for the calendars in the hub. */
router.get('/public/calendar', joinLimiter, asyncRoute(async (_req, res) => {
  res.setHeader('Cache-Control', 'private, max-age=60');
  res.json({ link: '/ciorcal', sessions: await calendarSessions() });
}));

router.post('/public/join', joinLimiter, asyncRoute(async (req, res) => {
  const parsed = z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().toLowerCase().email().max(200),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Enter your name and check your email address.' });
  const joined = await joinSession(parsed.data);
  res.json({ token: joined.token });
}));

/* The videos. Anybody with the address can play one, as with any video on a
   page that needs no sign-in; the names cannot be guessed. */
router.get('/public/media/:file', (req, res) => {
  const file = videoFile(req.params.file);
  if (!file) return res.status(404).end();
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(file, (error) => { if (error && !res.headersSent) res.status(404).end(); });
});

/* ---------------------------------------------------- a person's own page */

/* Counted for each person's link by itself, never for an address: a class in
   one building must not be able to use up each other's allowance. */
const roomLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, limit: 1500, standardHeaders: true, legacyHeaders: false,
  keyGenerator: (req) => (key.safeParse(req.query.p).success ? `ciorcal:${req.query.p}` : ipKeyGenerator(req.ip || '')),
  message: { error: 'Too many requests from this connection. Wait a minute and try again.' },
});

const room = express.Router();
room.use(roomLimiter, asyncRoute(async (req, res, next) => {
  req.who = key.safeParse(req.query.p).success ? await whoIs(req.query.p) : null;
  if (!req.who) return res.status(404).json({ error: 'That link is not valid any more.' });
  next();
}));

room.get('/hello', asyncRoute(async (req, res) => {
  res.json(await hello(req.who));
}));

room.get('/events', asyncRoute(async (req, res) => {
  await openStream(req, res, req.who);
}));

room.post('/ready', asyncRoute(async (req, res) => {
  res.json(await setReady(req.who, req.body?.ok === true, req.body || {}));
}));

room.get('/video', asyncRoute(async (req, res) => {
  res.json(await videoPass(req.who));
}));

room.post('/move', asyncRoute(async (req, res) => {
  res.json(await askToMove(req.who));
}));

room.post('/report', asyncRoute(async (req, res) => {
  res.json(await reportPerson(req.who, req.body));
}));

room.post('/trouble', asyncRoute(async (req, res) => {
  res.json(await reportTrouble(req.who, req.body));
}));

room.post('/survey', asyncRoute(async (req, res) => {
  res.json(await answerSurvey(req.who, req.body));
}));

router.use('/public/room', room);

/* ------------------------------------------------------------ the teacher */

const admin = express.Router();
admin.use(requireAuth, requireAdmin);
admin.param('id', (req, res, next, value) => (uuid.safeParse(value).success
  ? next() : res.status(404).json({ error: 'That ciorcal cainte is no longer there.' })));

admin.get('/sessions', asyncRoute(async (_req, res) => {
  res.json(await listSessions());
}));

admin.post('/sessions', asyncRoute(async (req, res) => {
  const id = await createSession(req.body || {}, req.user.id);
  await audit({ actorId: req.user.id, action: 'ciorcal.created', entityType: 'ciorcal_session', entityId: id, ip: req.ip });
  res.status(201).json({ id });
}));

admin.put('/sessions/:id', asyncRoute(async (req, res) => {
  await updateSession(req.params.id, req.body || {});
  await audit({ actorId: req.user.id, action: 'ciorcal.changed', entityType: 'ciorcal_session', entityId: req.params.id, ip: req.ip });
  res.json({ id: req.params.id });
}));

admin.delete('/sessions/:id', asyncRoute(async (req, res) => {
  await deleteSession(req.params.id);
  await audit({ actorId: req.user.id, action: 'ciorcal.deleted', entityType: 'ciorcal_session', entityId: req.params.id, ip: req.ip });
  res.json({ ok: true });
}));

admin.post('/sessions/:id/copy', asyncRoute(async (req, res) => {
  const parsed = z.object({ minutes: z.number().min(0.5).max(600) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Say how many minutes from now it should start.' });
  const id = await copySession(req.params.id, { minutes: parsed.data.minutes, userId: req.user.id });
  res.status(201).json({ id });
}));

admin.get('/sessions/:id', asyncRoute(async (req, res) => {
  res.json(await adminState(req.params.id));
}));

admin.get('/sessions/:id/events', asyncRoute(async (req, res) => {
  await adminStream(req, res, req.params.id);
}));

admin.get('/sessions/:id/summary.pdf', asyncRoute(async (req, res) => {
  const { pdf, name } = await summaryFile(req.params.id);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
  res.end(pdf);
}));

admin.get('/sessions/:id/survey.csv', asyncRoute(async (req, res) => {
  const { title, csv } = await surveyCsv(req.params.id);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Disposition', `attachment; filename="${title.replace(/[^A-Za-z0-9 ]/g, '') || 'Ciorcal cainte'} survey.csv"`);
  res.end(csv);
}));

/* A video, sent up in pieces of a few megabytes. */
admin.post('/video', asyncRoute(async (req, res) => {
  res.status(201).json(await startVideo(req.body?.name));
}));

admin.put('/video/:file', express.raw({ type: 'application/octet-stream', limit: '24mb' }), asyncRoute(async (req, res) => {
  const offset = Number(req.query.offset);
  if (!Number.isInteger(offset) || offset < 0) return res.status(400).json({ error: 'That piece of the video was sent to the wrong place.' });
  res.json(await addToVideo(String(req.params.file), offset, req.body));
}));

router.use('/admin', admin);

export default router;
