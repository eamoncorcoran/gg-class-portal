import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { DateTime } from 'luxon';
import { AccessToken, RoomServiceClient, TrackSource } from 'livekit-server-sdk';
import { config } from './config.js';
import { one, query } from './db.js';
import { randomToken } from './security.js';
import { summarise, summaryFileName, summaryPdf } from './ciorcalreport.js';
import { sendCiorcalSummary } from './email.js';
import {
  dropOut, emptyPlan, formRound, groupOf, phaseAt, place, planFromJson, planToJson, reassign, timeline,
} from './ciorcalgroups.js';

/* Ciorcal cainte: a conversation circle that runs itself.
   ------------------------------------------------------------------
   The teacher sets it up once: a time, an opening video, how many chats and
   how long each is, the questions for each chat, a closing video. From then
   on the clock runs it. People come in through one link, wait in a waiting
   room, watch the opening video together, are put into pairs for each chat,
   watch the closing video and answer a short survey.

   What part of the evening it is follows from the start time alone
   (src/ciorcalgroups.js), so a restart cannot lose the place. Who is paired
   with whom is decided here, kept in memory and written to the session's row
   as it changes. Who has the page open right now is only ever in memory.

   The chats are LiveKit rooms, one per pair, the same service the mock oral
   rooms use. This file hands out passes into them and nothing more. */

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

export const ZONE = 'Europe/Dublin';
/* A page closed for this long has dropped off, and their partner is moved on.
   Shorter, and a reload or a phone changing network would cost a partner. */
export const DROP_MS = 15 * 1000;
/* How long after the end the page still answers (the survey, the teacher's view). */
const OPEN_AFTER_MS = 3 * 60 * 60 * 1000;
const REREAD_MS = 30 * 1000;

export const videoReady = () => Boolean(config.livekit.url && config.livekit.apiKey && config.livekit.apiSecret);
let roomService = null;
function livekit() {
  if (!roomService) {
    roomService = new RoomServiceClient(config.livekit.url.replace(/^ws/, 'http'), config.livekit.apiKey, config.livekit.apiSecret);
  }
  return roomService;
}
const roomName = (sessionId, groupId) => `ciorcal-${sessionId}-${groupId}`;
const identityOf = (personId) => `p-${personId}`;

/* ------------------------------------------------------------ the session */

function sessionFrom(row) {
  const session = {
    id: row.id,
    title: row.title,
    startsAt: new Date(row.starts_at),
    intro: row.intro || {},
    outro: row.outro || {},
    rounds: row.rounds,
    roundSeconds: row.round_seconds,
    wrapSeconds: row.wrap_seconds,
    questions: Array.isArray(row.questions) ? row.questions : [],
    saved: row.live || null,
  };
  session.line = timeline(session);
  return session;
}

const SESSION_COLUMNS = 'id, title, starts_at, intro, outro, rounds, round_seconds, wrap_seconds, questions, live';
async function readSession(id) {
  const row = await one(`SELECT ${SESSION_COLUMNS} FROM ciorcal_sessions WHERE id=$1`, [id]);
  return row ? sessionFrom(row) : null;
}

const video = (clip) => (clip?.src ? { src: clip.src, seconds: Number(clip.seconds) || 0 } : null);

/* What a person's page needs to know about the evening. */
function publicSession(session) {
  return {
    id: session.id,
    title: session.title,
    startsAt: session.line.startsAt,
    endsAt: session.line.endsAt,
    steps: session.line.steps,
    rounds: session.rounds,
    roundSeconds: session.roundSeconds,
    wrapSeconds: session.wrapSeconds,
    intro: video(session.intro),
    outro: video(session.outro),
    questions: session.questions,
  };
}

const stillOpen = (session, now = Date.now()) => now < session.line.endsAt + OPEN_AFTER_MS;

/** The session the shared link leads to: the one on now, else the next to come. */
export async function nextSession(now = Date.now()) {
  const rows = await query(
    `SELECT ${SESSION_COLUMNS} FROM ciorcal_sessions WHERE starts_at > now() - interval '12 hours' ORDER BY starts_at LIMIT 20`);
  return rows.rows.map(sessionFrom).find((session) => stillOpen(session, now)) || null;
}

/* ------------------------------------------------------ what is live now */

/* sessionId -> what is only true right now */
const lives = new Map();

async function liveFor(sessionId, { fresh = false } = {}) {
  let live = lives.get(sessionId);
  if (!live) {
    const session = await readSession(sessionId);
    if (!session) return null;
    // Somebody else may have set it up while the row was being read.
    live = lives.get(sessionId);
    if (!live) {
      live = {
        id: sessionId, session, readAt: Date.now(), people: new Map(),
        streams: new Map(), lastSeen: new Map(), ready: new Set(), rooms: new Map(), notices: new Map(), troubled: new Set(), troubles: new Map(), reports: [], met: new Map(),
        plan: emptyPlan(), step: null, timer: null, saveTimer: null,
      };
      lives.set(sessionId, live);
      await readPeople(live);
      await readReports(live);
      restore(live);
    }
    return live;
  }
  if (fresh || Date.now() - live.readAt > REREAD_MS) {
    const session = await readSession(sessionId);
    if (!session) { lives.delete(sessionId); return null; }
    live.session = session;
    live.readAt = Date.now();
    await readPeople(live);
  }
  return live;
}

async function readPeople(live) {
  const rows = await query(
    'SELECT id, name, email, joined_at, chats, survey, survey_at FROM ciorcal_people WHERE session_id=$1 ORDER BY joined_at', [live.id]);
  live.people = new Map(rows.rows.map((row) => [row.id, row]));
}

const personKey = (id) => `p:${id}`;
const isOnline = (live, personId) => (live.streams.get(personKey(personId))?.size || 0) > 0;
const canChat = (live, personId) => isOnline(live, personId) && live.ready.has(personId);
const stepKey = (step) => `${step.phase}:${step.round}`;
const inChat = (step) => step.phase === 'talk' || step.phase === 'wrap';

/* After a restart in the middle of a chat: the pairs are read back from the
   session's row, and anybody whose page does not come back is dropped as if
   they had just left. */
function restore(live) {
  const saved = live.session.saved;
  const step = phaseAt(live.session.line, Date.now());
  live.step = step;
  if (!saved) return;
  live.plan = planFromJson(saved);
  if (!inChat(step) || saved.round !== step.round) {
    live.plan.groups.clear();
    live.plan.where.clear();
    return;
  }
  for (const id of live.plan.where.keys()) watchForDrop(live, id, DROP_MS * 2);
}

function save(live) {
  if (live.saveTimer) return;
  live.saveTimer = setTimeout(() => {
    live.saveTimer = null;
    const json = { round: live.step?.round || 0, ...planToJson(live.plan) };
    query('UPDATE ciorcal_sessions SET live=$2 WHERE id=$1', [live.id, JSON.stringify(json)])
      .catch((error) => console.error(`Ciorcal cainte: could not save the groups: ${error.message}`));
  }, 250);
}

/* ------------------------------------------------- what is kept for the summary */

/* One row of the evening's record. Never allowed to hold anything up or break
   anything: the record is for the summary afterwards, not for the evening. */
function note(live, kind, personId = null, data = {}) {
  query('INSERT INTO ciorcal_log(session_id, round, kind, person_id, data) VALUES ($1,$2,$3,$4,$5)',
    [live.id, live.step?.round || 0, kind, personId, JSON.stringify(data)])
    .catch((error) => console.error(`Ciorcal cainte: could not write the record: ${error.message}`));
}

/* The groups as they stand, written whenever they are not as they were last
   written. Who talked to whom and for how long is read off these. */
function noteGroups(live) {
  const groups = [...live.plan.groups.values()].map((group) => [...group.members].sort()).filter((members) => members.length).sort();
  for (const members of groups) for (const id of members) { if (!live.met.has(id)) live.met.set(id, new Set()); for (const other of members) if (other !== id) live.met.get(id).add(other); }
  const sig = `${live.step?.round || 0}|${JSON.stringify(groups)}`;
  if (live.noted === undefined && !groups.length) { live.noted = sig; return; }
  if (sig === live.noted) return;
  live.noted = sig;
  note(live, 'groups', null, { groups });
}

/* Tell the people a change touched what happened to them, and take anybody
   whose group changed out of the call they were in. */
function afterChange(live, tell = []) {
  const now = Date.now();
  for (const entry of tell) live.notices.set(entry.id, { kind: entry.kind, at: now });
  for (const [personId, name] of live.rooms) {
    const group = groupOf(live.plan, personId);
    if (group && roomName(live.id, group.id) === name) continue;
    live.rooms.delete(personId);
    if (videoReady()) livekit().removeParticipant(name, identityOf(personId)).catch(() => {});
  }
  save(live);
  noteGroups(live);
  changed(live.id);
}

/* During a chat, anybody here with a working camera and no group is found one. */
function settle(live) {
  if (live.step?.phase !== 'talk') return;
  const tell = [];
  let moved = false;
  for (const personId of live.people.keys()) {
    if (live.plan.where.has(personId) || !canChat(live, personId)) continue;
    tell.push(...place(live.plan, personId));
    moved = true;
  }
  if (moved) afterChange(live, tell);
}

function watchForDrop(live, personId, after = DROP_MS) {
  setTimeout(() => {
    if (isOnline(live, personId) || !live.plan.where.has(personId)) return;
    note(live, 'dropped', personId);
    afterChange(live, dropOut(live.plan, personId));
  }, after + 200).unref();
}

/* The clock. Each session with anybody looking at it is checked a few times a
   second, and the moment its phase changes the groups are made or closed. */
function onStep(live, step) {
  live.step = step;
  live.notices.clear();
  if (step.phase === 'talk') {
    const here = [...live.people.keys()].filter((id) => canChat(live, id));
    formRound(live.plan, here);
  } else if (step.phase !== 'wrap') {
    if (step.phase === 'gap') {
      const talked = [...live.plan.groups.values()].filter((group) => group.members.length > 1).flatMap((group) => group.members);
      if (talked.length) {
        query('UPDATE ciorcal_people SET chats=chats+1 WHERE id = ANY($1::uuid[])', [talked]).catch(() => {});
        for (const id of talked) { const person = live.people.get(id); if (person) person.chats += 1; }
      }
    }
    live.plan.groups.clear();
    live.plan.where.clear();
  }
  afterChange(live);
}

setInterval(() => {
  const now = Date.now();
  for (const [id, live] of lives) {
    const step = phaseAt(live.session.line, now);
    if (!live.step || stepKey(step) !== stepKey(live.step)) onStep(live, step);
    if (!live.streams.size && !stillOpen(live.session, now)) lives.delete(id);
  }
}, 250).unref();

/* ------------------------------------------------- what each person sees */

function personView(live, personId) {
  const person = live.people.get(personId);
  const group = groupOf(live.plan, personId);
  return {
    role: 'person',
    now: Date.now(),
    session: publicSession(live.session),
    videoReady: videoReady(),
    me: person ? { id: person.id, name: person.name, ready: live.ready.has(personId), surveyDone: Boolean(person.survey_at) } : null,
    group: group ? {
      id: group.id,
      members: group.members.map((id) => ({ id, name: live.people.get(id)?.name || '', me: id === personId })),
    } : null,
    notice: live.notices.get(personId) || null,
  };
}

function adminView(live) {
  const now = Date.now();
  const groups = [...live.plan.groups.values()];
  return {
    role: 'admin',
    now,
    session: { ...publicSession(live.session), ...formOf(live.session) },
    step: phaseAt(live.session.line, now),
    videoReady: videoReady(),
    link: `${config.appUrl}/ciorcal`,
    people: [...live.people.values()].map((person) => ({
      id: person.id,
      name: person.name,
      email: person.email,
      online: isOnline(live, person.id),
      ready: live.ready.has(person.id),
      group: groups.findIndex((group) => group.members.includes(person.id)) + 1,
      chats: person.chats,
      survey: person.survey_at ? person.survey : null,
    })),
    groups: groups.map((group) => group.members.map((id) => live.people.get(id)?.name || '')),
    reports: live.reports.map((r) => ({ at: r.at, round: r.round, by: live.people.get(r.by)?.name || 'Somebody', about: live.people.get(r.about)?.name || 'Somebody', reason: r.reason })),
  };
}

const viewFor = (live, who) => (who.role === 'admin' ? adminView(live) : personView(live, who.personId));

/* ---------------------------------------------------------- live updates */

function changed(sessionId) {
  const live = lives.get(sessionId);
  if (!live || live.timer) return;
  live.timer = setTimeout(() => {
    live.timer = null;
    for (const [, open] of live.streams) {
      for (const stream of open) {
        try { stream.res.write(`data: ${JSON.stringify(viewFor(live, stream.who))}\n\n`); } catch { /* closing */ }
      }
    }
  }, 40);
}

export async function openStream(req, res, who) {
  const live = await liveFor(who.sessionId, { fresh: true });
  if (!live) fail(404, 'That ciorcal cainte is no longer there.');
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
  settle(live);
  changed(live.id);

  req.on('close', () => {
    const open = live.streams.get(who.id);
    open?.delete(stream);
    if (open && !open.size) live.streams.delete(who.id);
    live.lastSeen.set(who.id, Date.now());
    changed(live.id);
    if (who.role === 'person' && !isOnline(live, who.personId)) watchForDrop(live, who.personId);
  });
}

/* Proxies close a connection that says nothing; this says something. */
setInterval(() => {
  for (const [id, live] of lives) {
    if (!live.streams.size) continue;
    /* A named event rather than a comment, so the page can tell a quiet
       connection from a dead one: a phone that slept can come back holding a
       connection that will never speak again. */
    const beat = `event: beat\ndata: ${Date.now()}\n\n`;
    for (const [, open] of live.streams) for (const stream of open) { try { stream.res.write(beat); } catch { /* closing */ } }
    if (Date.now() - live.readAt > REREAD_MS) liveFor(id).then(() => changed(id)).catch(() => {});
  }
}, 10 * 1000).unref();

/* --------------------------------------------------------- coming in */

/* What the shared link shows before anybody has typed a name. */
export async function joinInfo() {
  const session = await nextSession();
  if (!session) return { session: null };
  return { session: { id: session.id, title: session.title, startsAt: session.line.startsAt, endsAt: session.line.endsAt }, now: Date.now() };
}

export async function joinSession({ name, email }) {
  const session = await nextSession();
  if (!session) fail(404, 'There is no ciorcal cainte to join right now.');
  const student = await one('SELECT id FROM users WHERE lower(email)=$1', [email]);
  const row = await one(
    `INSERT INTO ciorcal_people(session_id, name, email, token, student_id) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (session_id, lower(email)) DO UPDATE SET name=EXCLUDED.name
     RETURNING id, token`,
    [session.id, name, email, randomToken(24), student?.id || null]);
  const live = lives.get(session.id);
  if (live) { await readPeople(live); changed(live.id); }
  return { token: row.token, sessionId: session.id, personId: row.id };
}

/** Somebody who has shown their token, as { role, sessionId, personId, id }, or null. */
export async function whoIs(token) {
  const row = await one('SELECT id, session_id FROM ciorcal_people WHERE token=$1', [token]);
  return row ? { role: 'person', sessionId: row.session_id, personId: row.id, id: personKey(row.id) } : null;
}

export async function hello(who) {
  const live = await liveFor(who.sessionId);
  if (!live) fail(404, 'That ciorcal cainte is no longer there.');
  if (!live.people.has(who.personId)) await readPeople(live);
  return { ...personView(live, who.personId), over: !stillOpen(live.session) };
}

/* The page says whether its camera and microphone are both working. Only
   somebody with both is ever put into a chat. */
export async function setReady(who, ok, detail = {}) {
  const live = await liveFor(who.sessionId);
  if (!live) fail(404, 'That ciorcal cainte is no longer there.');
  if (ok) {
    if (live.troubled.has(who.personId)) { live.troubled.delete(who.personId); note(live, 'media_fixed', who.personId); }
    live.ready.add(who.personId);
    settle(live);
  } else {
    // Once per spell of trouble, not once for every time the page says so again.
    if (!live.troubled.has(who.personId)) {
      live.troubled.add(who.personId);
      note(live, 'media', who.personId, { camera: Boolean(detail.camera), microphone: Boolean(detail.microphone), why: text(detail.why).slice(0, 60), device: text(detail.device).slice(0, 160), midChat: live.plan.where.has(who.personId) });
    }
    live.ready.delete(who.personId);
    // Their camera or microphone stopped in the middle of a chat: their partner is not left looking at nothing.
    if (live.plan.where.has(who.personId)) afterChange(live, dropOut(live.plan, who.personId));
  }
  changed(live.id);
  return { ok: true };
}

/* A pass into the call of the group this person is in right now. */
export async function videoPass(who) {
  if (!videoReady()) fail(503, 'Video is not set up on the portal yet.');
  const live = await liveFor(who.sessionId);
  const group = live && groupOf(live.plan, who.personId);
  if (!group) fail(409, 'You are not in a chat right now.');
  const room = roomName(live.id, group.id);
  live.rooms.set(who.personId, room);
  const pass = new AccessToken(config.livekit.apiKey, config.livekit.apiSecret, {
    identity: identityOf(who.personId), name: live.people.get(who.personId)?.name || '', ttl: '2h',
  });
  pass.addGrant({
    room, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: false,
    canPublishSources: [TrackSource.CAMERA, TrackSource.MICROPHONE],
  });
  return { url: config.livekit.url, token: await pass.toJwt(), group: group.id };
}

/* "Move me to a new group." */
export async function askToMove(who) {
  const live = await liveFor(who.sessionId);
  if (!live || live.step?.phase !== 'talk') fail(409, 'You can only change group during a chat.');
  if (!live.plan.where.has(who.personId)) fail(409, 'You are not in a chat right now.');
  const result = reassign(live.plan, who.personId);
  if (!result.ok) fail(409, 'There is nobody else to move you to right now.');
  note(live, 'asked_to_move', who.personId);
  afterChange(live, result.tell);
  return { ok: true };
}

/* One person reports another, with a line saying why. Only somebody they have
   been in a chat with this evening, and a handful at most. The teacher sees it
   on the dashboard at once and in the summary afterwards; nobody else does. */
async function readReports(live) {
  const rows = await query(`SELECT at, round, person_id, data FROM ciorcal_log WHERE session_id=$1 AND kind='report' ORDER BY at`, [live.id]);
  live.reports = rows.rows.map((row) => ({ at: new Date(row.at).getTime(), round: row.round, by: row.person_id, about: row.data?.about, reason: row.data?.reason || '' }));
}
export async function reportPerson(who, body) {
  const live = await liveFor(who.sessionId);
  if (!live) fail(404, 'That ciorcal cainte is no longer there.');
  const about = String(body?.about || '');
  const reason = text(body?.reason).slice(0, 500);
  if (!live.people.has(about) || about === who.personId) fail(400, 'Choose who you are reporting.');
  if (reason.length < 3) fail(400, 'Say in a few words what happened.');
  const met = (live.met.get(who.personId) || new Set()).has(about) || groupOf(live.plan, who.personId)?.members.includes(about);
  if (!met) fail(403, 'You can only report somebody you have been in a chat with.');
  if (live.reports.filter((r) => r.by === who.personId).length >= 6) fail(429, 'You have sent several reports already. Your teacher has them.');
  live.reports.push({ at: Date.now(), round: live.step?.round || 0, by: who.personId, about, reason });
  await query('INSERT INTO ciorcal_log(session_id, round, kind, person_id, data) VALUES ($1,$2,$3,$4,$5)',
    [live.id, live.step?.round || 0, 'report', who.personId, JSON.stringify({ about, reason })]);
  changed(live.id);
  return { ok: true };
}

/* Something the page itself noticed going wrong: a call that was lost, a
   video that would not play. Kept for the summary, a few per person at most. */
const TROUBLES = new Set(['call_lost', 'call_failed', 'video_failed', 'elsewhere', 'reconnected']);
export async function reportTrouble(who, body) {
  const live = await liveFor(who.sessionId);
  if (!live) fail(404, 'That ciorcal cainte is no longer there.');
  const kind = String(body?.kind || '');
  if (!TROUBLES.has(kind)) fail(400, 'Not a kind of trouble this keeps.');
  const count = (live.troubles.get(who.personId) || 0) + 1;
  live.troubles.set(who.personId, count);
  if (count <= 25) note(live, kind, who.personId, { detail: text(body?.detail).slice(0, 200) });
  return { ok: true };
}

/* ------------------------------------------------------------ the survey */

const text = (value) => String(value ?? '').trim().slice(0, 1500);
export async function answerSurvey(who, body) {
  const survey = {
    best: text(body?.best),
    learned: text(body?.learned),
    again: ['yes', 'no'].includes(body?.again) ? body.again : '',
    better: text(body?.better),
  };
  if (!survey.best && !survey.learned && !survey.again && !survey.better) fail(400, 'Answer at least one question first.');
  await query('UPDATE ciorcal_people SET survey=$2, survey_at=now() WHERE id=$1', [who.personId, JSON.stringify(survey)]);
  const live = lives.get(who.sessionId);
  if (live) { await readPeople(live); changed(live.id); }
  return { saved: true };
}

export async function surveyCsv(sessionId) {
  const session = await readSession(sessionId);
  if (!session) fail(404, 'That ciorcal cainte is no longer there.');
  const cell = (value) => {
    const raw = String(value ?? '');
    // A leading =, +, - or @ would be run as a formula by a spreadsheet.
    const safe = /^[=+\-@\t]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const people = await query(
    'SELECT name, email, chats, survey FROM ciorcal_people WHERE session_id=$1 AND survey_at IS NOT NULL ORDER BY survey_at', [sessionId]);
  const rows = [['Name', 'Email', 'Chats', 'Best part', 'Learned', 'Would come again', 'Could be better']];
  for (const person of people.rows) {
    const a = person.survey || {};
    rows.push([person.name, person.email, person.chats, a.best, a.learned, a.again, a.better]);
  }
  return { title: session.title, csv: `﻿${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n` };
}

/* ------------------------------------------------------------ the teacher */

/* A session as the form shows it: Irish time, minutes. */
function formOf(session) {
  return {
    startsLocal: DateTime.fromJSDate(session.startsAt, { zone: ZONE }).toFormat("yyyy-LL-dd'T'HH:mm"),
    roundMinutes: Math.round((session.roundSeconds / 60) * 100) / 100,
    introClip: session.intro,
    outroClip: session.outro,
  };
}

const MEDIA = /^ciorcal-[a-f0-9]{24}\.(mp4|webm|mov|m4v)$/;
const MEDIA_URL = '/api/ciorcal/public/media/';
const MEDIA_DIR = path.join(config.privateUploadDir, 'ciorcal');

function cleanClip(clip) {
  const src = String(clip?.src || '').trim();
  if (!src) return {};
  const own = src.startsWith(MEDIA_URL) && MEDIA.test(src.slice(MEDIA_URL.length));
  if (!own && !/^https:\/\/[^\s"'<>]+$/i.test(src)) fail(400, 'A video must be uploaded here or be an https link to a video file.');
  const seconds = Math.round(Number(clip.seconds));
  if (!Number.isFinite(seconds) || seconds < 1 || seconds > 4 * 3600) fail(400, 'The length of a video could not be read. Try the file or link again.');
  return { src, seconds, name: String(clip.name || '').slice(0, 200) };
}

function cleanQuestions(input, rounds) {
  const list = Array.isArray(input) ? input : [];
  return Array.from({ length: rounds }, (_, index) => (Array.isArray(list[index]) ? list[index] : [])
    .map((entry) => ({
      q: String(entry?.q || '').trim().slice(0, 300),
      // A sub heading shown above this question, where a new part of the list begins.
      ...(String(entry?.head || '').trim() ? { head: String(entry.head).trim().slice(0, 80) } : {}),
      lines: (Array.isArray(entry?.lines) ? entry.lines : []).map((line) => String(line || '').trim().slice(0, 300)).filter(Boolean).slice(0, 12),
    }))
    .filter((entry) => entry.q)
    .slice(0, 100));
}

function columnsFrom(input) {
  const starts = DateTime.fromISO(String(input.startsLocal || ''), { zone: ZONE });
  if (!starts.isValid) fail(400, 'Pick the date and time it starts.');
  const rounds = Math.round(Number(input.rounds));
  if (!(rounds >= 1 && rounds <= 12)) fail(400, 'Choose between 1 and 12 chats.');
  const roundSeconds = Math.round(Number(input.roundMinutes) * 60);
  if (!(roundSeconds >= 30 && roundSeconds <= 3600)) fail(400, 'A chat can be from half a minute to an hour long.');
  const wrapSeconds = Math.round(Number(input.wrapSeconds ?? 30));
  if (!(wrapSeconds >= 0 && wrapSeconds <= 300)) fail(400, 'The countdown at the end of a chat can be up to five minutes.');
  return [
    String(input.title || '').trim().slice(0, 120) || 'Ciorcal Cainte',
    starts.toJSDate(),
    JSON.stringify(cleanClip(input.intro)),
    JSON.stringify(cleanClip(input.outro)),
    rounds, roundSeconds, wrapSeconds,
    JSON.stringify(cleanQuestions(input.questions, rounds)),
  ];
}

/* ------------------------------------------------------ the summary afterwards */

export async function sessionSummary(sessionId) {
  const session = await readSession(sessionId);
  if (!session) fail(404, 'That ciorcal cainte is no longer there.');
  const people = await query('SELECT id, name, email, joined_at, survey FROM ciorcal_people WHERE session_id=$1', [sessionId]);
  const log = await query('SELECT at, round, kind, person_id, data FROM ciorcal_log WHERE session_id=$1 ORDER BY at, id', [sessionId]);
  return summarise(session, people.rows, log.rows);
}

export async function summaryFile(sessionId) {
  const summary = await sessionSummary(sessionId);
  return { summary, pdf: await summaryPdf(summary), name: summaryFileName(summary) };
}

/* The summary goes to the lead teacher by email once an evening is over:
   twenty minutes after the end, so most of the surveys are in. An evening
   nobody came to sends nothing. Called from the reminder cycle. */
const SUMMARY_AFTER_MS = 20 * 60 * 1000;
export async function runCiorcalSummaries(now = Date.now()) {
  const due = await query(
    `SELECT ${SESSION_COLUMNS} FROM ciorcal_sessions s
     WHERE report_sent_at IS NULL AND starts_at < now() AND starts_at > now() - interval '3 days'`);
  for (const row of due.rows) {
    const session = sessionFrom(row);
    if (now < session.line.endsAt + SUMMARY_AFTER_MS) continue;
    // Claimed first, so two cycles never send the same one.
    const mine = await one('UPDATE ciorcal_sessions SET report_sent_at=now() WHERE id=$1 AND report_sent_at IS NULL RETURNING id', [session.id]);
    if (!mine) continue;
    try {
      const { summary, pdf, name } = await summaryFile(session.id);
      if (!summary.totals.joined) continue;
      const teachers = await query(`SELECT name, email FROM users WHERE role='admin' AND active=true AND is_super_admin=true`);
      for (const teacher of teachers.rows) {
        await sendCiorcalSummary({ to: teacher.email, summary, pdf, fileName: name, link: `${config.appUrl}/teach/ciorcal` });
      }
    } catch (error) {
      console.error(`Ciorcal cainte: the summary could not be sent: ${error.message}`);
      await query('UPDATE ciorcal_sessions SET report_sent_at=NULL WHERE id=$1', [session.id]).catch(() => {});
    }
  }
}

/* For the calendars: every ciorcal cainte from a little while ago onwards. */
export async function calendarSessions() {
  const rows = await query(
    `SELECT ${SESSION_COLUMNS} FROM ciorcal_sessions s WHERE starts_at > now() - interval '120 days' ORDER BY starts_at LIMIT 200`);
  return rows.rows.map((row) => {
    const session = sessionFrom(row);
    return { id: session.id, title: session.title, startsAt: new Date(session.line.startsAt).toISOString(), endsAt: new Date(session.line.endsAt).toISOString(), rounds: session.rounds, updatedAt: row.updated_at || row.created_at || null };
  });
}

export async function listSessions() {
  const rows = await query(
    `SELECT ${SESSION_COLUMNS}, (SELECT count(*)::int FROM ciorcal_people p WHERE p.session_id=s.id) people,
            (SELECT count(*)::int FROM ciorcal_people p WHERE p.session_id=s.id AND p.survey_at IS NOT NULL) surveys
     FROM ciorcal_sessions s ORDER BY starts_at DESC LIMIT 100`);
  const now = Date.now();
  return {
    now,
    videoReady: videoReady(),
    link: `${config.appUrl}/ciorcal`,
    sessions: rows.rows.map((row) => {
      const session = sessionFrom(row);
      return {
        ...publicSession(session), ...formOf(session), people: row.people, surveys: row.surveys,
        step: phaseAt(session.line, now), open: stillOpen(session, now),
      };
    }),
  };
}

export async function createSession(input, userId) {
  const row = await one(
    `INSERT INTO ciorcal_sessions(title, starts_at, intro, outro, rounds, round_seconds, wrap_seconds, questions, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`, [...columnsFrom(input), userId]);
  return row.id;
}

export async function updateSession(id, input) {
  const row = await one(
    `UPDATE ciorcal_sessions SET title=$2, starts_at=$3, intro=$4, outro=$5, rounds=$6, round_seconds=$7, wrap_seconds=$8,
            questions=$9, updated_at=now() WHERE id=$1 RETURNING id`, [id, ...columnsFrom(input)]);
  if (!row) fail(404, 'That ciorcal cainte is no longer there.');
  if (lives.has(id)) { await liveFor(id, { fresh: true }); changed(id); }
  return row.id;
}

export async function deleteSession(id) {
  await query('DELETE FROM ciorcal_sessions WHERE id=$1', [id]);
  const live = lives.get(id);
  if (live) {
    for (const [, open] of live.streams) for (const stream of open) stream.res.end();
    lives.delete(id);
  }
}

/* A copy that starts in a few minutes, for trying an evening out. */
export async function copySession(id, { minutes, userId }) {
  const row = await one(
    `INSERT INTO ciorcal_sessions(title, starts_at, intro, outro, rounds, round_seconds, wrap_seconds, questions, created_by)
     SELECT left(title || ' (test)', 120), now() + make_interval(secs => $2), intro, outro, rounds, round_seconds, wrap_seconds, questions, $3
     FROM ciorcal_sessions WHERE id=$1 RETURNING id`, [id, minutes * 60, userId]);
  if (!row) fail(404, 'That ciorcal cainte is no longer there.');
  return row.id;
}

export async function adminState(id) {
  const live = await liveFor(id, { fresh: true });
  if (!live) fail(404, 'That ciorcal cainte is no longer there.');
  return adminView(live);
}

export async function adminStream(req, res, id) {
  await openStream(req, res, { role: 'admin', sessionId: id, id: `admin:${crypto.randomUUID()}` });
}

/* ------------------------------------------------------------ the videos */

/* A video is uploaded in pieces, because the host in front of the portal
   refuses any one request over 100 MB. Each piece is added to the end of the
   file, and only if it starts exactly where the file stops, so a piece sent
   twice or out of order changes nothing. */
const MAX_VIDEO_BYTES = 2 * 1024 * 1024 * 1024;
const KINDS = { mp4: 'mp4', m4v: 'm4v', mov: 'mov', webm: 'webm' };

export async function startVideo(name) {
  const ext = KINDS[String(name || '').toLowerCase().split('.').pop()];
  if (!ext) fail(400, 'Upload an MP4, MOV or WebM video.');
  await fs.mkdir(MEDIA_DIR, { recursive: true });
  const file = `ciorcal-${crypto.randomBytes(12).toString('hex')}.${ext}`;
  await fs.writeFile(path.join(MEDIA_DIR, file), '');
  return { file, src: `${MEDIA_URL}${file}` };
}

export async function addToVideo(file, offset, bytes) {
  if (!MEDIA.test(file)) fail(404, 'That upload is not there.');
  const full = path.join(MEDIA_DIR, file);
  const size = await fs.stat(full).then((stat) => stat.size, () => null);
  if (size === null) fail(404, 'That upload is not there.');
  if (!Buffer.isBuffer(bytes) || !bytes.length) fail(400, 'That piece of the video was empty.');
  if (offset !== size) return { size };
  if (size === 0) {
    const mp4 = bytes.subarray(4, 8).toString('latin1') === 'ftyp';
    const webm = bytes.readUInt32BE(0) === 0x1a45dfa3;
    if (!mp4 && !webm) { await fs.unlink(full).catch(() => {}); fail(400, 'That file is not a video this page can play. Export it as MP4.'); }
  }
  if (size + bytes.length > MAX_VIDEO_BYTES) fail(413, 'That video is over 2 GB. Export a smaller one.');
  await fs.appendFile(full, bytes);
  return { size: size + bytes.length };
}

/** Where an uploaded video is on disk, or '' for a name that is not one. */
export const videoFile = (file) => (MEDIA.test(String(file || '')) ? path.join(MEDIA_DIR, file) : '');
