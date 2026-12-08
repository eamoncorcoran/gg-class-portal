import { Router } from 'express';
import { z } from 'zod';
import { DateTime } from 'luxon';
import { asyncRoute } from '../middleware.js';
import { requireStudent } from '../session.js';
import { studentProgress } from '../status.js';
import { one, query, transaction } from '../db.js';
import { draftCheckinFeedback, draftHomeworkFeedback, draftingSwitches, markListening } from '../ai.js';
import { audit } from '../audit.js';
import { COUNTIES, normaliseCounty, normaliseEircode, hasAddress } from '../address.js';
import { notifyNewComment, notifyNewPost } from '../boardnotify.js';
import { checkinOpen, checkinOpenSql, ensureWeeksForClass } from '../weeks.js';
import { withVoiceNote, withVoiceNotes } from '../voice.js';
import { ensureCalendarToken, rotateCalendarToken } from '../calendar.js';
import { FILE_TYPE_GROUPS, mimeTypesFor, extractText } from '../documents.js';
import { nextClassAt, nextClassWithSessions, joinLinkFor, classSittings } from '../classtime.js';
import { listThreads, getThread, createThread, createPost, unreadCount, markRead,
  listCategories, toggleReaction, topContributors, REACTIONS, forStudentView, draftReplyFor } from '../community.js';
import { extractVideoLinks } from '../videolinks.js';
import { listCoursesForStudent, getCourse, studentCanSeeLesson, setLessonProgress } from '../courses.js';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { liveRoomOn, liveRoomEnabled } from '../live/zoom.js';
import { liveFor } from '../live/room.js';
import { canSeeSraith } from '../sraith.js';
import { studentMockOral } from '../mockoral.js';
import { sendEmail } from '../email.js';
import { FIELD_NAMES, problemFrom } from '../validation.js';
import { MESSAGE_MAX, studentThread, studentUnread, studentSends } from '../messages.js';
import { receiveMessageFiles, checkMessageFiles } from '../messagefiles.js';
import { allMarkable, markPastQuestions, returnMarked } from '../pqhomework.js';
import { taughtClass } from '../coursetypes.js';

const router = Router();
router.use(requireStudent);

/**
 * The photograph gate.
 *
 * Until this ran on the server it ran only in the browser: the sign-in screen
 * sent somebody to the upload step, but every student route answered normally
 * to anything that skipped it. A gate the client enforces is a suggestion.
 *
 * Answers 428 — the status for "you must do something first" — with a code the
 * interface reads, so a session that gets here mid-flight is sent to the upload
 * step rather than shown a broken screen.
 *
 * Students already on the course when this shipped are unaffected: their
 * must_set_avatar is false.
 */
router.use(asyncRoute(async (req, res, next) => {
  if (!req.user.mustSetAvatar || req.user.hasAvatar) return next();
  return res.status(428).json({
    error: 'Add a photograph of yourself to continue.',
    code: 'avatar_required',
  });
}));

const homeworkUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024, files: 10 },
});

/* Students join class in Zoom itself, from the plain class link, whatever
   the live classroom switch says (10 Nov 2026). The room inside the portal
   turned students away with "Signature is invalid" two class nights running,
   so it stays out of their way until it has been made to work. STUDENTS_USE_ZOOM_LINK=false
   in the environment offers the room again; the switch under Feedback drafting then decides as before. */
const STUDENTS_USE_ZOOM_LINK = process.env.STUDENTS_USE_ZOOM_LINK !== 'false';

async function studentClass(studentId) {
  return one(
    `SELECT c.*, cs.enrolled_at FROM classes c
     JOIN class_students cs ON cs.class_id=c.id
     WHERE cs.student_id=$1 AND cs.active=true AND c.active=true
       -- the taught class: an on-demand (Hibernia) enrolment has no weeks, homework or board
       AND ${taughtClass('c')}
     ORDER BY cs.enrolled_at DESC LIMIT 1`,
    [studentId],
  );
}

function assignmentOpen(row) {
  const now = Date.now();
  const deadline = new Date(row.deadline_at).getTime();
  const reopened = row.reopened_until ? new Date(row.reopened_until).getTime() : 0;
  return !row.hard_deadline || now <= deadline || now <= reopened;
}

async function accessibleAssignment(studentId, assignmentId) {
  return one(
    `SELECT a.*,c.timezone,
      COALESCE((SELECT json_agg(jsonb_build_object(
        'id',q.id,'position',q.position,'prompt',q.prompt,'imageUrl',q.image_url,'required',q.required
      ) ORDER BY q.position) FROM assignment_questions q WHERE q.assignment_id=a.id),'[]'::json) questions,
      COALESCE((SELECT json_agg(jsonb_build_object(
        'id',r.id,'fileName',r.file_name,'fileUrl',r.file_url,'mimeType',r.mime_type
      ) ORDER BY r.created_at) FROM assignment_resources r WHERE r.assignment_id=a.id),'[]'::json) resources,
      /* Which dialects actually have a recording, and what each one is called.
         Only the ready ones: a student offered a dialect that failed would press
         play and get nothing, which on a listening exercise reads as their own
         fault rather than the recording's. */
      COALESCE((SELECT json_agg(jsonb_build_object('key',la.dialect,'label',la.label) ORDER BY la.dialect)
        FROM listening_audio la WHERE la.assignment_id=a.id AND la.state='ready'),'[]'::json) dialects
     FROM assignments a
     JOIN classes c ON c.id=a.class_id
     JOIN class_students cs ON cs.class_id=a.class_id AND cs.student_id=$1 AND cs.active=true
     WHERE a.id=$2 AND a.status='published' AND a.visible_at<=now()`,
    [studentId, assignmentId],
  );
}

/**
 * Everything a student is allowed to see of a check-in or a submission.
 *
 * The `ai_*` columns and the `ai_drafted` state are working notes for the
 * teacher: what the model proposed before it was read, edited and approved. What
 * the student receives is the teacher's reply, because that is what it is by the
 * time it reaches them — nobody returns a draft without reading it.
 *
 * Stripped on the way out rather than merely hidden in the interface, so opening
 * the network tab reveals nothing the screen does not. `feedback_state` collapses
 * to the only two states that mean anything from this side.
 */
/* Every column that carries feedback, drafted or approved. */
const FEEDBACK_COLUMNS = [
  'ai_feedback', 'ai_corrections', 'ai_general_feedback',
  'ai_marks', 'ai_score', 'ai_max', 'ai_marked_at',
  'teacher_feedback', 'teacher_corrections', 'teacher_general_feedback',
  'teacher_marks', 'teacher_score', 'teacher_max',
  'teacher_audio_path', 'teacher_audio_mime', 'teacher_audio_seconds', 'teacher_audio_recorded_at',
  /* withVoiceNote runs before this and turns the path into a player, so the
     player has to go as well: otherwise an unreturned voice note shows up as
     something to press, even though the media route refuses to serve it. */
  'voice_note',
];

/* Homework that is in may still be changed by the student, until the teacher
   has started on it. Starting is editing the draft feedback or returning it;
   the machine's own draft does not count, it is drafted again on a re-hand-in. */
const STARTED_CORRECTING = new Set(['teacher_edited', 'returned']);
const homeworkEditable = (row) => Boolean(row) && row.status === 'submitted' && !STARTED_CORRECTING.has(row.feedback_state);
const NO_LONGER_EDITABLE = 'Your teacher has already started correcting this homework, so it can no longer be changed.';

function forStudent(row) {
  if (!row) return row;
  /* Whether the student may still change it, worked out here because the
     feedback_state it depends on is hidden from them below. */
  if ('assignment_id' in row) row = { ...row, editable: homeworkEditable(row) };
  /* Either flag is enough. They are written together when feedback is returned,
     but redrafting afterwards moves feedback_state back to ai_drafted while the
     status stays returned, and a student who has already read their feedback
     must not have it taken off them while the teacher rewrites it. Reading it
     this way can only ever show what was already shown. */
  const returned = row.feedback_state === 'returned' || row.status === 'returned';
  const out = { ...row, feedback_state: returned ? 'returned' : 'pending' };

  /* Held back until the teacher returns it, and held back by deleting it rather
     than by not drawing it: the network tab must reveal nothing the screen does
     not.
     
     The ai_* columns were already stripped. The teacher_* ones were not, and
     they are seeded with the model's draft the moment the work is submitted, so
     a student reloading the page a second later was being sent the machine's
     corrections, its general feedback and, for a listening comprehension, its
     marks and their score. Everything now goes together and comes back together
     when it has actually been read and approved. */
  if (!returned) for (const column of FEEDBACK_COLUMNS) delete out[column];
  else for (const column of FEEDBACK_COLUMNS) if (column.startsWith('ai_')) delete out[column];

  return out;
}

const allForStudent = (rows = []) => rows.map(forStudent);

/* Once someone has withdrawn, nothing more is asked of them. Their existing work
   and feedback stay exactly where they are. */
async function refuseIfWithdrawn(req, res) {
  const me = await one('SELECT withdrawn_at FROM users WHERE id=$1', [req.user.id]);
  if (me?.withdrawn_at) {
    res.status(409).json({ error: 'You have withdrawn from this course, so submissions are closed.' });
    return true;
  }
  return false;
}

/* ------------------------------------------------------------------
   Private messages
   ------------------------------------------------------------------
   One conversation with the teacher, and it is always this student's own: the
   id comes from the session and never from the request. */
router.get('/messages', asyncRoute(async (req, res) => {
  res.json(await studentThread(req.user.id));
}));

router.get('/messages/unread', asyncRoute(async (req, res) => {
  res.json({ unread: await studentUnread(req.user.id) });
}));

/* Words, or a PDF or Word document, or both. Nothing else may be attached by a
   student and a voice note is refused: src/messagefiles.js decides by what the
   file is, not by what it is called. */
router.post('/messages', receiveMessageFiles, asyncRoute(async (req, res) => {
  const parsed = z.object({ body: z.string().trim().max(MESSAGE_MAX).default('') }).safeParse(req.body || {});
  if (!parsed.success) return res.status(400).json({ error: problemFrom(parsed.error, FIELD_NAMES, 'Write a message first.') });
  const files = checkMessageFiles(req, { role: 'student' });
  const message = await studentSends(req.user, parsed.data.body, files);
  res.status(201).json({ message });
}));

router.get('/bootstrap', asyncRoute(async (req, res) => {
  const me = await one(
    'SELECT withdrawn_at, address_line1, address_county, eircode FROM users WHERE id=$1', [req.user.id]);
  /* Asked here rather than in a call of its own. The bar that requests an
     address is on the first screen a student sees, and a second round trip only
     to decide whether to draw a bar is a second round trip on every load. */
  const addressNeeded = !hasAddress(me);
  const klass = await studentClass(req.user.id);
  if (!klass) {
    return res.json({ student: req.user, class: null, weeks: [], attendance: [], checkins: [], assignments: [], homework: [], notifications: 0, withdrawnAt: me?.withdrawn_at || null, addressNeeded });
  }
  await ensureWeeksForClass(klass);
  const now = DateTime.utc();
  const currentMonday = now.setZone(klass.timezone).startOf('week').toISODate();
  const [weeksResult, attendanceResult, checkinsResult, assignmentsResult, dismissalsResult, homeworkResult] = await Promise.all([
    query(
      `SELECT *, ${checkinOpenSql()} checkin_available
       FROM weeks
       WHERE class_id=$1 AND week_start<=$2
       ORDER BY week_start`,
      [klass.id, currentMonday],
    ),
    query(
      `SELECT at.* FROM attendance at
       JOIN weeks w ON w.id=at.week_id
       WHERE w.class_id=$1 AND at.student_id=$2`,
      [klass.id, req.user.id],
    ),
    query(
      `SELECT ch.* FROM checkins ch
       JOIN weeks w ON w.id=ch.week_id
       WHERE w.class_id=$1 AND ch.student_id=$2`,
      [klass.id, req.user.id],
    ),
    query(
      `SELECT a.*,
        COALESCE((SELECT json_agg(jsonb_build_object(
          'id',q.id,'position',q.position,'prompt',q.prompt,'imageUrl',q.image_url,'required',q.required
        ) ORDER BY q.position) FROM assignment_questions q WHERE q.assignment_id=a.id),'[]'::json) questions,
        COALESCE((SELECT json_agg(jsonb_build_object(
          'id',r.id,'fileName',r.file_name,'fileUrl',r.file_url,'mimeType',r.mime_type
        ) ORDER BY r.created_at) FROM assignment_resources r WHERE r.assignment_id=a.id),'[]'::json) resources
       FROM assignments a
       WHERE a.class_id=$1 AND a.status='published' AND a.visible_at<=now()
       ORDER BY a.deadline_at`,
      [klass.id],
    ),
    query('SELECT kind, ref_id FROM dismissed_deadlines WHERE student_id=$1', [req.user.id]),
    query(
      `SELECT hs.*,
         COALESCE((SELECT json_agg(jsonb_build_object('id',f.id,'fileName',f.file_name,'mimeType',f.mime_type,
           'sizeBytes',f.size_bytes,'extractionState',f.extraction_state) ORDER BY f.created_at)
           FROM homework_files f WHERE f.submission_id=hs.id),'[]'::json) files
       FROM homework_submissions hs
       JOIN assignments a ON a.id=hs.assignment_id
       WHERE a.class_id=$1 AND hs.student_id=$2`,
      [klass.id, req.user.id],
    ),
  ]);
  /* Only feedback the student can get to counts. A returned check-in on a
     week since switched off, or returned homework on an assignment since
     archived or hidden, has no tile and no card, so counting it left a badge
     that nothing could clear. */
  const openWeeks = new Set(weeksResult.rows.filter((week) => week.checkin_enabled !== false).map((week) => week.id));
  const shownAssignments = new Set(assignmentsResult.rows.map((row) => row.id));
  const notifications =
    checkinsResult.rows.filter((row) => row.status === 'returned' && !row.feedback_read_at && openWeeks.has(row.week_id)).length +
    homeworkResult.rows.filter((row) => row.status === 'returned' && !row.feedback_read_at && shownAssignments.has(row.assignment_id)).length;

  /* The next class and the link to join it. Worked out from the class day, time
     and timezone rather than stored, so there is no weekly row to forget to fill
     in. The week the sitting falls in is looked up separately because it may be
     ahead of the weeks a student can otherwise see. */
  /* Extra sessions are pulled in so an added Thursday shows as the next class
     with its own link, rather than the usual Monday. */
  const sessions = (await query(
    `SELECT id, starts_at, duration_minutes, join_url, label, cancelled
     FROM class_sessions WHERE class_id=$1 AND starts_at > now() - interval '4 hours'
     ORDER BY starts_at`, [klass.id],
  )).rows;
  const dateChanges = (await query(
    'SELECT on_date, kind, moved_to, reason FROM class_date_changes WHERE class_id=$1', [klass.id])).rows;
  const next = nextClassWithSessions(klass, sessions, undefined, dateChanges);

  /* What is happening to this week specifically. The banner names the next live
     class, which is the right thing to point at — but a week replaced by a
     recording would otherwise pass in silence, and a student would only know
     because no class happened. */
  const thisWeeksClass = DateTime.now().setZone(klass.timezone || config.defaultTimezone)
    .startOf('week').plus({ days: Number(klass.day_of_week || 1) - 1 }).toISODate();
  const thisWeek = dateChanges.find((row) => String(row.on_date).slice(0, 10) === thisWeeksClass) || null;
  const overrideWeeks = next
    ? (await query('SELECT week_start, join_url FROM weeks WHERE class_id=$1 AND week_start=$2', [klass.id, next.weekStart])).rows
    : [];
  const community = await unreadCount({ userId: req.user.id, classId: klass.id });

  res.json({
    student: req.user,
    class: {
      ...klass,
      label: `${klass.programme_name} | ${['','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'][klass.day_of_week]} | ${String(klass.start_time).slice(0,5)}`,
    },
    nextClass: next
      ? {
          ...next,
          // A session's own link wins; otherwise the week override, otherwise
          // the class link.
          joinUrl: next.sessionJoinUrl || joinLinkFor(klass, overrideWeeks, next),
          note: next.sessionLabel || klass.join_note || null,
        }
      : null,
    /* Every sitting, for the calendar. Built from the same rule the banner
       uses, so the two cannot disagree about which Monday is on. */
    classDates: classSittings(klass, { changes: dateChanges, sessions }),
    // What is happening to this week, when it is not the usual thing.
    thisWeek: thisWeek
      ? { kind: thisWeek.kind, reason: thisWeek.reason || '',
          movedTo: thisWeek.moved_to ? thisWeek.moved_to.toISOString() : null }
      : null,
    // Hidden entirely for a class without one, and for anybody with no class.
    hasCommunity: Boolean(klass.has_community),
    // Whether "Join live classroom" is on offer at all.
    /* Two things, kept apart: the Live class tab shows on the switch alone, so
       the section is there to find; the banner and the calendar only send a
       student into it once the Zoom keys are in place, and hand out the plain
       class link until then, so nobody loses their door on a class night. */
    liveClassroom: !STUDENTS_USE_ZOOM_LINK && await liveRoomEnabled(),
    // The Sraith Pictiúr section, for the Irish for Primary Teaching class.
    sraith: await canSeeSraith(req.user),
    // Mock oral booking: shown while a day is open to this student, or they hold a booking.
    mockOral: await studentMockOral(req.user.id),
    liveReady: !STUDENTS_USE_ZOOM_LINK && await liveRoomOn(),
    // The teacher has pressed Go live for this student's class.
    liveNow: !STUDENTS_USE_ZOOM_LINK && (await liveRoomOn()) && await liveFor(req.user.id),
    communityUnread: community,
    weeks: weeksResult.rows,
    attendance: attendanceResult.rows,
    checkins: allForStudent(withVoiceNotes(checkinsResult.rows, 'checkin')),
    assignments: assignmentsResult.rows,
    homework: allForStudent(withVoiceNotes(homeworkResult.rows, 'homework')),
    notifications,
    // When this student joined the class: work that closed before then was never theirs to miss.
    enrolledAt: klass.enrolled_at || null,
    progress: studentProgress({ checkins: checkinsResult.rows, homework: homeworkResult.rows }),
    dismissals: dismissalsResult.rows.map((row) => ({ kind: row.kind, refId: row.ref_id })),
    withdrawnAt: me?.withdrawn_at || null,
    addressNeeded,
    serverNow: new Date().toISOString(),
  });
}));

router.put('/checkins/:weekId/draft', asyncRoute(async (req, res) => {
  const parsed = z.object({
    answers: z.object({
      attendance: z.string().optional(),
      reviewed: z.string().optional(),
      understanding: z.number().int().min(1).max(10).optional(),
      confidence: z.number().int().min(1).max(10).optional(),
      weeklyWin: z.string().max(2000).optional(),
      support: z.string().max(4000).optional(),
    }),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: problemFrom(parsed.error, FIELD_NAMES, 'Invalid check-in draft.') });
  const week = await one(
    `SELECT w.* FROM weeks w
     JOIN class_students cs ON cs.class_id=w.class_id
     WHERE w.id=$1 AND cs.student_id=$2 AND cs.active=true
       AND w.checkin_enabled=true AND w.checkin_release_at<=now()`,
    [req.params.weekId, req.user.id],
  );
  if (!week) return res.status(404).json({ error: 'This check-in is not available.' });
  const row = await one(
    `INSERT INTO checkins(week_id,student_id,status,answers,updated_at)
     VALUES ($1,$2,'draft',$3::jsonb,now())
     ON CONFLICT (week_id,student_id) DO UPDATE
       SET answers=EXCLUDED.answers,
           status=CASE WHEN checkins.status IN ('submitted','returned') THEN checkins.status ELSE 'draft' END,
           updated_at=now()
     RETURNING *`,
    [week.id, req.user.id, JSON.stringify(parsed.data.answers)],
  );
  res.json(forStudent(row));
}));

router.post('/checkins/:weekId/submit', asyncRoute(async (req, res) => {
  if (await refuseIfWithdrawn(req, res)) return;
  const parsed = z.object({
    answers: z.object({
      attendance: z.string().min(1),
      reviewed: z.string().min(1),
      understanding: z.number().int().min(1).max(10),
      confidence: z.number().int().min(1).max(10),
      weeklyWin: z.string().min(1).max(2000),
      support: z.string().max(4000).optional().default(''),
    }),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: problemFrom(parsed.error, FIELD_NAMES, 'Complete every required check-in question.') });
  const week = await one(
    `SELECT w.*,c.programme_name,c.timezone FROM weeks w
     JOIN classes c ON c.id=w.class_id
     JOIN class_students cs ON cs.class_id=w.class_id
     WHERE w.id=$1 AND cs.student_id=$2 AND cs.active=true
       AND w.checkin_enabled=true AND w.checkin_release_at<=now()`,
    [req.params.weekId, req.user.id],
  );
  if (!week) return res.status(404).json({ error: 'This check-in is not available.' });
  /* The same predicate the student's screen was given, so a check-in that was
     offered is a check-in that will be accepted. */
  if (!checkinOpen(week)) {
    return res.status(409).json({ error: 'This check-in deadline has passed.' });
  }
  /* Once the teacher has replied, a second submission would write over the
     reply. A form left open in another tab is the usual way that happens. */
  const already = await one('SELECT status FROM checkins WHERE week_id=$1 AND student_id=$2', [week.id, req.user.id]);
  if (already?.status === 'returned') return res.status(409).json({ error: 'Your teacher has already replied to this check-in. Open it from your tracker to read the reply.' });
  /* Whether a reply is drafted at all is a switch on the Feedback drafting
     screen, read before the row is written so a check-in nobody is going to
     draft for never shows the teacher "Generating": it lands as "No draft",
     which is the truth, and they write the reply themselves. */
  const drafting = await draftingSwitches();
  const initialState = drafting.checkins ? 'generating' : 'none';
  const row = await one(
    `INSERT INTO checkins(week_id,student_id,status,answers,submitted_at,feedback_state,updated_at)
     VALUES ($1,$2,'submitted',$3::jsonb,now(),$4,now())
     ON CONFLICT (week_id,student_id) DO UPDATE
       SET answers=EXCLUDED.answers,status='submitted',submitted_at=now(),
           ai_feedback=NULL,teacher_feedback=NULL,feedback_state=EXCLUDED.feedback_state,
           feedback_returned_at=NULL,feedback_read_at=NULL,updated_at=now()
     RETURNING *`,
    [week.id, req.user.id, JSON.stringify(parsed.data.answers), initialState],
  );
  let feedbackState = initialState;
  if (drafting.checkins) {
    try {
      const reply = await draftCheckinFeedback({
        student: { name: req.user.name, email: req.user.email },
        class: { programmeName: week.programme_name },
        weekStart: week.week_start,
        checkin: parsed.data.answers,
      });
      await query(
        `UPDATE checkins SET ai_feedback=$1,teacher_feedback=$1,feedback_state='ai_drafted',updated_at=now()
         WHERE id=$2`,
        [reply, row.id],
      );
      feedbackState = 'ai_drafted';
    } catch (error) {
      console.error('Check-in draft generation failed', error);
      await query(`UPDATE checkins SET feedback_state='failed',updated_at=now() WHERE id=$1`, [row.id]);
      feedbackState = 'failed';
    }
  }
  await audit({ actorId: req.user.id, action: 'checkin.submitted', entityType: 'checkin', entityId: row.id, ip: req.ip });
  res.json(forStudent({ ...row, feedback_state: feedbackState }));
}));

router.post('/checkins/:id/read-feedback', asyncRoute(async (req, res) => {
  const row = await one(
    `UPDATE checkins SET feedback_read_at=now(),updated_at=now()
     WHERE id=$1 AND student_id=$2 AND status='returned' RETURNING *`,
    [req.params.id, req.user.id],
  );
  if (!row) return res.status(404).json({ error: 'Returned feedback not found.' });
  res.json(forStudent(withVoiceNote(row, 'checkin')));
}));

router.get('/assignments/:id', asyncRoute(async (req, res) => {
  const assignment = await accessibleAssignment(req.user.id, req.params.id);
  if (!assignment) return res.status(404).json({ error: 'Assignment not found.' });
  const submission = await one(
    `SELECT hs.*,
       COALESCE((SELECT json_agg(jsonb_build_object('id',f.id,'fileName',f.file_name,'mimeType',f.mime_type,
         'sizeBytes',f.size_bytes,'extractionState',f.extraction_state) ORDER BY f.created_at)
         FROM homework_files f WHERE f.submission_id=hs.id),'[]'::json) files
     FROM homework_submissions hs WHERE hs.assignment_id=$1 AND hs.student_id=$2`,
    [assignment.id, req.user.id],
  );
  const open = assignmentOpen(assignment);
  /* A hard deadline that has passed closes the assignment outright. The
     questions are withheld rather than shown behind a refusal: offering
     somebody a form that cannot be submitted is worse than telling them
     plainly, and the answers are of no use to them now. */
  const payload = open ? assignment : { ...assignment, questions: [], instructions: '' };
  res.json({
    assignment: {
      ...payload,
      open,
      hardDeadline: assignment.hard_deadline !== false,
      // A soft deadline that has passed still accepts work, marked late.
      acceptsLate: assignment.hard_deadline === false && Date.now() > new Date(assignment.deadline_at).getTime(),
    },
    submission: submission ? forStudent(withVoiceNote(submission, 'homework')) : null,
  });
}));

router.put('/assignments/:id/draft', asyncRoute(async (req, res) => {
  const parsed = z.object({
    answers: z.array(z.string().max(20000)),
    currentQuestion: z.number().int().min(0),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: problemFrom(parsed.error, FIELD_NAMES, 'Invalid homework draft.') });
  const assignment = await accessibleAssignment(req.user.id, req.params.id);
  if (!assignment) return res.status(404).json({ error: 'Assignment not found.' });
  if (!assignmentOpen(assignment)) return res.status(409).json({ error: 'This assignment is closed.' });
  /* Work that is in is not rewritten as it is typed: the changes wait in
     edited_answers until the student hands it in again, so the teacher's queue
     keeps what was handed in and a change left half made reaches nobody. */
  const existing = await one('SELECT status, feedback_state FROM homework_submissions WHERE assignment_id=$1 AND student_id=$2', [assignment.id, req.user.id]);
  if (existing && existing.status !== 'draft') {
    if (!homeworkEditable(existing)) return res.status(409).json({ error: NO_LONGER_EDITABLE });
    const edited = await one(
      `UPDATE homework_submissions SET edited_answers=$3::jsonb,current_question=$4,updated_at=now()
       WHERE assignment_id=$1 AND student_id=$2 RETURNING *`,
      [assignment.id, req.user.id, JSON.stringify(parsed.data.answers), parsed.data.currentQuestion],
    );
    return res.json(forStudent(edited));
  }
  const row = await one(
    `INSERT INTO homework_submissions(assignment_id,student_id,status,answers,current_question,updated_at)
     VALUES ($1,$2,'draft',$3::jsonb,$4,now())
     ON CONFLICT (assignment_id,student_id) DO UPDATE
       SET answers=EXCLUDED.answers,current_question=EXCLUDED.current_question,
           /* Never back to draft once it is in. A student who reopened their
              submitted homework (the reminder email's link did exactly that)
              had it silently turned back into a draft by the autosave: gone
              from the teacher's queue, and chased by every reminder after. */
           status=CASE WHEN homework_submissions.status IN ('submitted','returned') THEN homework_submissions.status ELSE 'draft' END,
           updated_at=now()
     RETURNING *`,
    [assignment.id, req.user.id, JSON.stringify(parsed.data.answers), parsed.data.currentQuestion],
  );
  res.json(forStudent(row));
}));

router.post('/assignments/:id/submit', asyncRoute(async (req, res) => {
  if (await refuseIfWithdrawn(req, res)) return;
  const parsed = z.object({
    answers: z.array(z.string().max(20000)),
    // Which dialect they listened in, and how often. Worth knowing, and nothing
    // is refused on the strength of it: a player is not evidence.
    listeningDialect: z.string().max(40).optional(),
    listeningPlays: z.coerce.number().int().min(0).max(999).optional(),
    /* A past question done on the paper: what was typed into each answer space
       and how each was marked, by question. The plain answers above carry the
       same thing as text, which is what the review and the feedback read. */
    pqResult: z.object({
      answers: z.record(z.string().max(160), z.record(z.string().max(80), z.string().max(8000))),
      results: z.record(z.string().max(160), z.array(z.object({
        key: z.string().max(80),
        verdict: z.enum(['correct', 'partial', 'wrong', 'blank']),
        awarded: z.coerce.number().min(0).max(1000),
        max: z.coerce.number().min(0).max(1000),
        expected: z.string().max(4000).default(''),
        feedback: z.string().max(4000).default(''),
      })).max(200)),
      got: z.coerce.number().min(0).max(100000),
      total: z.coerce.number().min(0).max(100000),
    }).optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: problemFrom(parsed.error, FIELD_NAMES, 'Invalid homework submission.') });
  const assignment = await accessibleAssignment(req.user.id, req.params.id);
  if (!assignment) return res.status(404).json({ error: 'Assignment not found.' });
  if (!assignmentOpen(assignment)) return res.status(409).json({ error: 'This assignment is closed.' });
  const already = await one('SELECT status, feedback_state FROM homework_submissions WHERE assignment_id=$1 AND student_id=$2', [assignment.id, req.user.id]);
  if (already?.status === 'returned') return res.status(409).json({ error: 'Your teacher has already returned this homework. Open it from your calendar to read the feedback.' });
  /* Handing in again: allowed until the teacher has started on it. */
  const again = already?.status === 'submitted';
  if (again && !homeworkEditable(already)) return res.status(409).json({ error: NO_LONGER_EDITABLE });
  /* A listening or comprehension from the past papers is answered on the paper,
     in its own answer spaces, because that is what the scheme marks. Two
     students handed one in through the old plain form instead, as loose text,
     and it could not be marked. So a hand-in of this kind with nothing typed
     into the paper is turned away with the way to the paper. */
  if (allMarkable(assignment.pq_ids)) {
    const spaces = Object.values(parsed.data.pqResult?.answers || {}).flatMap((typed) => Object.values(typed || {}));
    if (!spaces.some((text) => String(text).trim())) {
      return res.status(400).json({ error: `This homework is done on the past paper itself. Open it at ${config.appUrl}/hw/${assignment.id} and type your answers into the paper.` });
    }
  }
  const questions = Array.isArray(assignment.questions) ? assignment.questions : [];
  const missingRequired = questions.some((question, index) => question.required && !String(parsed.data.answers[index] || '').trim());
  if (missingRequired) return res.status(400).json({ error: 'Complete every required homework question.' });

  const uploaded = assignment.allow_uploads
    ? (await query(
        `SELECT f.file_name, f.extracted_text, f.extraction_state FROM homework_files f
         JOIN homework_submissions hs ON hs.id=f.submission_id
         WHERE hs.assignment_id=$1 AND hs.student_id=$2 ORDER BY f.created_at`,
        [assignment.id, req.user.id],
      )).rows
    : [];
  if (assignment.uploads_required && !uploaded.length) {
    return res.status(400).json({ error: 'Upload your work before submitting this assignment.' });
  }
  /* A soft deadline keeps accepting work; whether this particular submission
     arrived after the deadline is recorded now rather than inferred later, so
     reopening the assignment cannot rewrite somebody's history. */
  const late = Date.now() > new Date(assignment.deadline_at).getTime();

  /* The Irish corrections are drafted; the general note underneath is not,
     unless its switch on the Feedback drafting screen is on. With both off the
     row lands as "No draft" rather than "Generating", because nothing is. */
  const drafting = await draftingSwitches();
  /* Homework made only of past questions the scheme can mark (a listening, a
     reading comprehension) is marked against that scheme and handed straight
     back, further down. No Irish corrections are drafted for it: the scheme
     gives the mark for meaning, and a draft that corrected every slip in every
     short answer was marking it by a different rule. */
  const markedByScheme = allMarkable(assignment.pq_ids);
  const draftsHomework = (drafting.corrections || drafting.generalFeedback) && !markedByScheme;
  const initialState = draftsHomework ? 'generating' : 'none';
  let row = await one(
    `INSERT INTO homework_submissions(
       assignment_id,student_id,status,answers,current_question,submitted_at,submitted_late,feedback_state,updated_at
     ) VALUES ($1,$2,'submitted',$3::jsonb,$4,now(),$5,$6,now())
     ON CONFLICT (assignment_id,student_id) DO UPDATE
       SET answers=EXCLUDED.answers,current_question=EXCLUDED.current_question,status='submitted',
           /* A re-hand-in keeps the first hand-in's time and whether it was late,
              and is counted and dated as a change instead. */
           submitted_at=CASE WHEN homework_submissions.status='draft' THEN now() ELSE COALESCE(homework_submissions.submitted_at, now()) END,
           submitted_late=CASE WHEN homework_submissions.status='draft' THEN EXCLUDED.submitted_late ELSE homework_submissions.submitted_late END,
           edited_answers=NULL,
           resubmitted_at=CASE WHEN homework_submissions.status='draft' THEN homework_submissions.resubmitted_at ELSE now() END,
           resubmissions=homework_submissions.resubmissions + CASE WHEN homework_submissions.status='draft' THEN 0 ELSE 1 END,
           ai_corrections=NULL,ai_general_feedback=NULL,
           teacher_corrections=NULL,teacher_general_feedback=NULL,feedback_state=EXCLUDED.feedback_state,
           feedback_returned_at=NULL,feedback_read_at=NULL,updated_at=now()
     RETURNING *`,
    [assignment.id, req.user.id, JSON.stringify(parsed.data.answers), Math.max(0, questions.length - 1), late, initialState],
  );

  if (assignment.kind === 'listening') {
    await query(
      'UPDATE homework_submissions SET listening_dialect=$1, listening_plays=$2 WHERE id=$3',
      [parsed.data.listeningDialect || null, parsed.data.listeningPlays || 0, row.id],
    );
  }
  /* Only for homework that was set from past questions, and only about the
     questions it was set from: nothing else a browser sends is kept. */
  const pastQuestions = Array.isArray(assignment.pq_ids) ? assignment.pq_ids : [];
  let feedbackState = initialState;
  if (pastQuestions.length) {
    const sent = parsed.data.pqResult || { answers: {}, results: {}, got: 0, total: 0 };
    const only = (record) => Object.fromEntries(pastQuestions.filter((id) => record[id]).map((id) => [id, record[id]]));
    const typed = only(sent.answers);
    /* What was typed is kept first, so it is safe whatever happens next. The
       marks the browser sent are not kept: the marking is done here. */
    let kept = { answers: typed, results: {}, got: 0, total: 0 };
    await query('UPDATE homework_submissions SET pq_result=$1::jsonb WHERE id=$2', [JSON.stringify(kept), row.id]);
    row.pq_result = kept;
    try {
      const marks = await markPastQuestions(pastQuestions, typed);
      kept = { answers: typed, ...marks };
      if (markedByScheme && marks.total > 0) {
        /* Marked and returned in one go. The student is looking at it, so it
           does not also arrive as unread feedback. */
        row = await returnMarked({ submissionId: row.id, answers: typed, marks, seen: true, actorId: req.user.id });
        feedbackState = 'returned';
      } else {
        await query('UPDATE homework_submissions SET pq_result=$1::jsonb WHERE id=$2', [JSON.stringify(kept), row.id]);
        row.pq_result = kept;
      }
    } catch (error) {
      /* The marker not answering is not a failed hand-in. The work is saved,
         and the sweep in src/pqhomework.js marks and returns it when it can. */
      console.error('Past question marking failed at hand-in', row.id, error.message);
    }
  }
  if (draftsHomework) {
    try {
      const feedback = await draftHomeworkFeedback({
        student: { name: req.user.name, email: req.user.email },
        assignment: { title: assignment.title, instructions: assignment.instructions },
        questions: [
          ...questions.map((question, index) => ({
            prompt: question.prompt,
            answer: parsed.data.answers[index] || '',
          })),
          // Work handed up as a file is read into text on upload, so corrections
          // cover a photo of handwriting the same as anything typed in.
          ...uploaded
            .filter((file) => file.extraction_state === 'done' && String(file.extracted_text || '').trim())
            .map((file) => ({ prompt: `Uploaded work: ${file.file_name}`, answer: file.extracted_text })),
        ],
      });
      /* A section that was not drafted is stored as nothing, not as an empty
         string, so the review drawer offers an empty box rather than a draft. */
      await query(
        `UPDATE homework_submissions SET
           ai_corrections=NULLIF($1,''),ai_general_feedback=NULLIF($2,''),
           teacher_corrections=NULLIF($1,''),teacher_general_feedback=NULLIF($2,''),
           feedback_state='ai_drafted',updated_at=now()
         WHERE id=$3`,
        [feedback.corrections, feedback.generalFeedback, row.id],
      );
      feedbackState = 'ai_drafted';
    } catch (error) {
      console.error('Homework draft generation failed', error);
      await query(`UPDATE homework_submissions SET feedback_state='failed',updated_at=now() WHERE id=$1`, [row.id]);
      feedbackState = 'failed';
    }
  }
  /* A listening comprehension is marked as well as commented on.
     ------------------------------------------------------------------
     The expected answers are fetched here rather than coming through
     accessibleAssignment, which deliberately does not carry them: the query a
     student's request runs must not be able to return the answer sheet, however
     carefully the interface avoids drawing it.

     The marks go into the same held-back columns as the prose and are stripped
     by forStudent on the way out, so a submitted listening tells the student
     nothing except that it was submitted. */
  if (assignment.kind === 'listening') {
    try {
      const sheet = (await query(
        'SELECT position, prompt, expected_answer, marks FROM assignment_questions WHERE assignment_id=$1 ORDER BY position',
        [assignment.id],
      )).rows;
      const marked = await markListening({
        story: assignment.listening_text || '',
        questions: sheet.map((question, index) => ({
          position: question.position ?? index,
          question: question.prompt,
          expectedAnswer: question.expected_answer || '',
          available: question.marks ?? 1,
          studentAnswer: parsed.data.answers[index] || '',
        })),
      });
      const score = marked.reduce((total, mark) => total + mark.awarded, 0);
      const max = sheet.reduce((total, question) => total + (question.marks ?? 1), 0);
      await query(
        `UPDATE homework_submissions SET ai_marks=$1::jsonb, ai_score=$2, ai_max=$3,
           teacher_marks=$1::jsonb, teacher_score=$2, teacher_max=$3,
           ai_marked_at=now(), updated_at=now() WHERE id=$4`,
        [JSON.stringify(marked), score, max, row.id],
      );
    } catch (error) {
      /* Marking failing is not a failed submission. The work is saved either
         way and the teacher marks it themselves, which is what they would be
         doing if none of this existed. */
      console.error('Listening marking failed', error);
    }
  }

  await audit({ actorId: req.user.id, action: again ? 'homework.resubmitted' : 'homework.submitted', entityType: 'homework_submission', entityId: row.id, ip: req.ip });
  res.json(forStudent({ ...row, feedback_state: feedbackState }));
}));

router.post('/homework/:id/read-feedback', asyncRoute(async (req, res) => {
  const row = await one(
    `UPDATE homework_submissions SET feedback_read_at=now(),updated_at=now()
     WHERE id=$1 AND student_id=$2 AND status='returned' RETURNING *`,
    [req.params.id, req.user.id],
  );
  if (!row) return res.status(404).json({ error: 'Returned feedback not found.' });
  res.json(forStudent(withVoiceNote(row, 'homework')));
}));

/* Students subscribe to their own deadlines. The token is theirs alone and only
   ever reaches the signed-in owner. */
/* Into the live classroom, already known.
   ------------------------------------------------------------------
   The portal signs a hand-off saying who this student is and which class, and
   the live room takes it at the door. Nobody types a name into a gate, and a
   student who is not in the class has no way to get a token that says they are. */
router.get('/lessons/:id/practice', asyncRoute(async (req, res) => {
  if (await refuseIfWithdrawn(req, res)) return;
  const klass = await studentClass(req.user.id);
  if (!(await studentCanSeeLesson({ lessonId: req.params.id, classId: klass?.id || null }))) {
    return res.status(404).json({ error: 'Lesson not found.' });
  }
  const lesson = await one('SELECT video_provider, video_ref FROM course_lessons WHERE id=$1', [req.params.id]);
  if (lesson?.video_provider !== 'practice' || !lesson.video_ref) {
    return res.status(404).json({ error: 'This lesson is not a practice lesson.' });
  }
  res.json({ url: `/live/lesson.html?id=${encodeURIComponent(lesson.video_ref)}&embed=1` });
}));

router.get('/calendar-feed', asyncRoute(async (req, res) => {
  const token = await ensureCalendarToken(req.user.id);
  res.json({ url: `${config.appUrl}/calendar/${token}.ics`, token });
}));

router.post('/calendar-feed/rotate', asyncRoute(async (req, res) => {
  const token = await rotateCalendarToken(req.user.id);
  await audit({ actorId: req.user.id, action: 'calendar.token_rotated', entityType: 'user', entityId: req.user.id, ip: req.ip });
  res.json({ url: `${config.appUrl}/calendar/${token}.ics`, token });
}));

/* The course withdrawal form. Deliberately tucked away under the account screen:
   it should be findable when someone genuinely needs it and invisible otherwise. */
/* The address, asked for once and then left alone.
   ------------------------------------------------------------------
   Needed so that anything on paper — certificates, materials — can actually be
   posted. It is a request rather than a requirement: the portal works perfectly
   well for somebody who never fills it in, and the bar that asks for it goes
   away for good once they have.

   The county and the Eircode are put into their one proper form before they are
   stored. Somebody typing "co. galway" and "h91abc1" means the same place as
   somebody typing "Galway" and "H91 ABC1", and a spreadsheet of these has to be
   sortable and postable, which it is not if both forms are in it. */
router.get('/address', asyncRoute(async (req, res) => {
  const row = await one(
    `SELECT address_line1, address_line2, address_county, eircode, address_updated_at
     FROM users WHERE id=$1`, [req.user.id]);
  /* Named one by one rather than spread. Spreading a database row into a student
     response is how the drafting columns nearly reached a student once, and the
     habit is worth keeping even where this particular row is harmless — a
     `SELECT` that grows later should not widen what is sent without anybody
     deciding it should. */
  res.json({
    address_line1: row?.address_line1 || '',
    address_line2: row?.address_line2 || '',
    address_county: row?.address_county || '',
    eircode: row?.eircode || '',
    address_updated_at: row?.address_updated_at || null,
    counties: COUNTIES,
    complete: hasAddress(row),
  });
}));

router.put('/address', asyncRoute(async (req, res) => {
  const parsed = z.object({
    line1: z.string().trim().min(2).max(200),
    line2: z.string().trim().max(200).optional().default(''),
    county: z.string().trim().min(2).max(60),
    eircode: z.string().trim().min(6).max(10),
  }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Fill in the first line of your address, your county and your Eircode.' });
  }
  const county = normaliseCounty(parsed.data.county);
  if (!county) return res.status(400).json({ error: 'Choose your county from the list.' });
  const eircode = normaliseEircode(parsed.data.eircode);
  if (!eircode) {
    return res.status(400).json({
      error: 'That does not look like an Eircode. They are seven characters, like A65 F4E2. You can look yours up at finder.eircode.ie.',
    });
  }
  const row = await one(
    `UPDATE users SET address_line1=$1, address_line2=$2, address_county=$3, eircode=$4,
       address_updated_at=now(), updated_at=now()
     WHERE id=$5
     RETURNING address_line1, address_line2, address_county, eircode, address_updated_at`,
    [parsed.data.line1, parsed.data.line2 || null, county, eircode, req.user.id],
  );
  res.json({
    address_line1: row.address_line1,
    address_line2: row.address_line2 || '',
    address_county: row.address_county,
    eircode: row.eircode,
    address_updated_at: row.address_updated_at,
    complete: hasAddress(row),
  });
}));

router.get('/withdrawal', asyncRoute(async (req, res) => {
  const row = await one('SELECT * FROM course_withdrawals WHERE student_id=$1', [req.user.id]);
  const me = await one('SELECT withdrawn_at FROM users WHERE id=$1', [req.user.id]);
  res.json({ withdrawnAt: me?.withdrawn_at || null, response: row || null });
}));

router.post('/withdrawal', asyncRoute(async (req, res) => {
  const parsed = z.object({
    reason: z.string().trim().min(1).max(120),
    detail: z.string().max(4000).optional().default(''),
    overallRating: z.coerce.number().int().min(1).max(5).optional(),
    teachingRating: z.coerce.number().int().min(1).max(5).optional(),
    materialsRating: z.coerce.number().int().min(1).max(5).optional(),
    pace: z.string().max(60).optional().default(''),
    whatWorked: z.string().max(4000).optional().default(''),
    whatToImprove: z.string().max(4000).optional().default(''),
    wouldRecommend: z.string().max(60).optional().default(''),
    mayContact: z.boolean().optional().default(false),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: problemFrom(parsed.error, FIELD_NAMES, 'Tell us the main reason before submitting.') });

  const existing = await one('SELECT withdrawn_at FROM users WHERE id=$1', [req.user.id]);
  if (existing?.withdrawn_at) return res.status(409).json({ error: 'You have already withdrawn from this course.' });

  const klass = await studentClass(req.user.id);
  const data = parsed.data;
  const row = await transaction(async (client) => {
    const inserted = await client.query(
      `INSERT INTO course_withdrawals(student_id,class_id,reason,detail,overall_rating,teaching_rating,
         materials_rating,pace,what_worked,what_to_improve,would_recommend,may_contact)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT (student_id) DO UPDATE SET
         reason=EXCLUDED.reason, detail=EXCLUDED.detail, overall_rating=EXCLUDED.overall_rating,
         teaching_rating=EXCLUDED.teaching_rating, materials_rating=EXCLUDED.materials_rating,
         pace=EXCLUDED.pace, what_worked=EXCLUDED.what_worked, what_to_improve=EXCLUDED.what_to_improve,
         would_recommend=EXCLUDED.would_recommend, may_contact=EXCLUDED.may_contact, submitted_at=now()
       RETURNING *`,
      [req.user.id, klass?.id || null, data.reason, data.detail, data.overallRating || null,
       data.teachingRating || null, data.materialsRating || null, data.pace, data.whatWorked,
       data.whatToImprove, data.wouldRecommend, data.mayContact],
    );
    // This is what stops reminders, nudges and new work reaching them.
    await client.query('UPDATE users SET withdrawn_at=now(), updated_at=now() WHERE id=$1', [req.user.id]);
    return inserted.rows[0];
  });

  await audit({ actorId: req.user.id, action: 'course.withdrawn', entityType: 'user', entityId: req.user.id, metadata: { reason: data.reason, classId: klass?.id }, ip: req.ip });
  res.status(201).json({ ok: true, withdrawnAt: new Date().toISOString(), response: row });

  /* Somebody leaving the course is the one thing here worth interrupting a day
     for. It was recorded and nothing else: it would sit in the withdrawals
     screen until somebody happened to look, which could be weeks, by which time
     the conversation that might have kept them is long past having.

     After the response and never awaited, on the same rule as everywhere else:
     the withdrawal is saved and the student has been told, and a mail server
     having a bad minute must not turn that into an error on their screen. */
  notifyWithdrawal({ student: req.user, klass, answers: data }).catch((error) => {
    console.error(`Could not send the withdrawal notice for ${req.user.email}: ${error.message}`);
  });
}));

const DAYS = [, 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/* What the teacher is sent when somebody leaves. Plain text and the whole form,
   because the point is to be able to read it on a phone without opening the
   portal and decide whether this is somebody to ring. */
async function notifyWithdrawal({ student, klass, answers }) {
  const to = config.withdrawalNoticeTo || config.emailReplyTo;
  if (!to) return;

  const rating = (value) => (value ? `${value} out of 5` : 'not answered');
  const said = (value) => (String(value || '').trim() || 'nothing said');

  const lines = [
    `${student.name} has withdrawn from ${klass ? klass.programme_name : 'the course'}.`,
    '',
    `Student:   ${student.name} <${student.email}>`,
    klass ? `Class:     ${klass.programme_name} | ${DAYS[klass.day_of_week] || ''} | ${String(klass.start_time).slice(0, 5)}` : null,
    `Reason:    ${answers.reason}`,
    '',
    'In their words:',
    said(answers.detail),
    '',
    `Overall:    ${rating(answers.overallRating)}`,
    `Teaching:   ${rating(answers.teachingRating)}`,
    `Materials:  ${rating(answers.materialsRating)}`,
    `Pace:       ${said(answers.pace)}`,
    `Recommend:  ${said(answers.wouldRecommend)}`,
    '',
    'What worked:',
    said(answers.whatWorked),
    '',
    'What would have helped:',
    said(answers.whatToImprove),
    '',
    answers.mayContact
      ? 'They are happy to be contacted about this.'
      : 'They have NOT agreed to be contacted about this.',
    '',
    'Their reminders and new homework have stopped. Everything they submitted is still in their account.',
    /* Only the line that may not apply is dropped. Filtering every empty string
       would take the blank lines with it and run the whole notice together into
       one paragraph, which is the opposite of the point. */
  ].filter((line) => line !== null);

  await sendEmail({
    to,
    subject: `Withdrawal: ${student.name}${klass ? ` (${klass.programme_name})` : ''}`,
    text: lines.join('\n'),
    metadata: { type: 'withdrawal_notice', studentId: student.id },
  });
}

/* Uploading work. The file is read straight away so the correction pipeline has
   something to work with, but a failed read never costs the student their upload. */
router.post('/assignments/:id/files', homeworkUpload.single('file'), asyncRoute(async (req, res) => {
  const assignment = await accessibleAssignment(req.user.id, req.params.id);
  if (!assignment) return res.status(404).json({ error: 'Assignment not found.' });
  if (!assignment.allow_uploads) return res.status(409).json({ error: 'This assignment does not accept uploads.' });
  if (!assignmentOpen(assignment)) return res.status(409).json({ error: 'This assignment is closed.' });
  if (await refuseIfWithdrawn(req, res)) return;
  if (!req.file) return res.status(400).json({ error: 'Choose a file to upload.' });

  const accepted = mimeTypesFor(assignment.accepted_file_types || []);
  const base = String(req.file.mimetype).split(';')[0];
  if (!accepted.has(base)) {
    const names = (assignment.accepted_file_types || []).map((group) => FILE_TYPE_GROUPS[group]?.label).filter(Boolean);
    return res.status(400).json({ error: `That file type is not accepted. This assignment takes: ${names.join(', ') || 'nothing'}.` });
  }

  const submission = await one(
    `INSERT INTO homework_submissions(assignment_id,student_id,status,answers,updated_at)
     VALUES ($1,$2,'draft','[]'::jsonb,now())
     ON CONFLICT (assignment_id,student_id) DO UPDATE SET updated_at=now()
     RETURNING *`,
    [assignment.id, req.user.id],
  );

  const existing = await one('SELECT count(*)::int count FROM homework_files WHERE submission_id=$1', [submission.id]);
  if (existing.count >= (assignment.max_files || 3)) {
    return res.status(409).json({ error: `You can upload up to ${assignment.max_files || 3} file${(assignment.max_files || 3) === 1 ? '' : 's'} for this assignment.` });
  }

  const extension = path.extname(req.file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 10);
  const storedName = `homework-${crypto.randomUUID()}${extension}`;
  await fs.writeFile(path.join(config.privateUploadDir, storedName), req.file.buffer);

  const read = await extractText({ buffer: req.file.buffer, mimeType: base, fileName: req.file.originalname });
  const row = await one(
    `INSERT INTO homework_files(submission_id,student_id,stored_name,file_name,mime_type,size_bytes,extracted_text,extraction_state,extraction_error)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id,file_name,mime_type,size_bytes,extraction_state`,
    [submission.id, req.user.id, storedName, req.file.originalname.slice(0, 200), base, req.file.size, read.text, read.state, read.error || null],
  );
  res.status(201).json({
    id: row.id, fileName: row.file_name, mimeType: row.mime_type,
    sizeBytes: row.size_bytes, extractionState: row.extraction_state,
  });
}));

router.delete('/files/:fileId', asyncRoute(async (req, res) => {
  const file = await one(
    `SELECT f.* FROM homework_files f JOIN homework_submissions hs ON hs.id=f.submission_id
     WHERE f.id=$1 AND f.student_id=$2`,
    [req.params.fileId, req.user.id],
  );
  if (!file) return res.status(404).json({ error: 'File not found.' });
  const submission = await one('SELECT status FROM homework_submissions WHERE id=$1', [file.submission_id]);
  if (submission?.status !== 'draft') return res.status(409).json({ error: 'This homework has been submitted, so its files cannot be removed.' });
  await fs.unlink(path.join(config.privateUploadDir, path.basename(file.stored_name))).catch(() => {});
  await query('DELETE FROM homework_files WHERE id=$1', [file.id]);
  res.status(204).end();
}));

/* Clearing a deadline that can no longer be met. The record of the miss is not
   touched — the tracker still shows it and the teacher still sees it. All that
   changes is whether it keeps sitting in this student's list of things to do. */
const dismissal = z.object({ kind: z.enum(['checkin', 'homework']), refId: z.string().uuid() });

router.post('/dismissals', asyncRoute(async (req, res) => {
  const parsed = dismissal.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: problemFrom(parsed.error, FIELD_NAMES, 'Say which deadline to dismiss.') });
  const { kind, refId } = parsed.data;

  /* Only genuinely unreachable work can be cleared. Anything still open, and
     anything already handed in, stays where it is. */
  const open = kind === 'checkin'
    ? await one(
        `SELECT 1 FROM weeks w
         JOIN class_students cs ON cs.class_id=w.class_id AND cs.student_id=$2 AND cs.active=true
         WHERE w.id=$1 AND w.checkin_enabled=true AND w.checkin_hard_deadline=true
           AND w.checkin_due_at<now()
           AND NOT EXISTS (SELECT 1 FROM checkins c WHERE c.week_id=w.id AND c.student_id=$2 AND c.status<>'draft')`,
        [refId, req.user.id],
      )
    : await one(
        `SELECT 1 FROM assignments a
         JOIN class_students cs ON cs.class_id=a.class_id AND cs.student_id=$2 AND cs.active=true
         WHERE a.id=$1 AND a.status='published' AND a.hard_deadline=true
           AND COALESCE(a.reopened_until, a.deadline_at)<now()
           AND NOT EXISTS (SELECT 1 FROM homework_submissions h WHERE h.assignment_id=a.id AND h.student_id=$2 AND h.status<>'draft')`,
        [refId, req.user.id],
      );
  if (!open) return res.status(409).json({ error: 'Only a missed deadline that has closed can be cleared.' });

  await query(
    `INSERT INTO dismissed_deadlines(student_id, kind, ref_id) VALUES ($1,$2,$3)
     ON CONFLICT (student_id, kind, ref_id) DO NOTHING`,
    [req.user.id, kind, refId],
  );
  res.status(201).json({ ok: true, kind, refId });
}));

router.delete('/dismissals/:kind/:refId', asyncRoute(async (req, res) => {
  const parsed = dismissal.safeParse({ kind: req.params.kind, refId: req.params.refId });
  if (!parsed.success) return res.status(400).json({ error: problemFrom(parsed.error, FIELD_NAMES, 'Say which deadline to restore.') });
  await query('DELETE FROM dismissed_deadlines WHERE student_id=$1 AND kind=$2 AND ref_id=$3',
    [req.user.id, parsed.data.kind, parsed.data.refId]);
  res.status(204).end();
}));

/* ------------------------------------------------------------------
   Courses
   ------------------------------------------------------------------ */

router.get('/courses', asyncRoute(async (req, res) => {
  const klass = await studentClass(req.user.id);
  res.json({ courses: await listCoursesForStudent({ studentId: req.user.id, classId: klass?.id || null }) });
}));

router.get('/courses/:id', asyncRoute(async (req, res) => {
  const klass = await studentClass(req.user.id);
  const course = await getCourse({ courseId: req.params.id, viewerId: req.user.id, classId: klass?.id || null });
  if (!course) return res.status(404).json({ error: 'Course not found.' });
  res.json(course);
}));

/* Marking a lesson watched. Belongs to the student who watched it, so there is
   no course or lesson id in the path that could be pointed at somebody else's
   progress. */
router.post('/lessons/:id/progress', asyncRoute(async (req, res) => {
  const parsed = z.object({
    completed: z.boolean().optional().default(true),
    positionSeconds: z.coerce.number().int().min(0).max(60 * 60 * 12).optional().default(0),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: problemFrom(parsed.error, FIELD_NAMES, 'Invalid progress.') });
  const klass = await studentClass(req.user.id);
  if (!await studentCanSeeLesson({ lessonId: req.params.id, classId: klass?.id || null })) {
    return res.status(404).json({ error: 'Lesson not found.' });
  }
  res.json(await setLessonProgress({
    studentId: req.user.id, lessonId: req.params.id,
    completed: parsed.data.completed, positionSeconds: parsed.data.positionSeconds,
  }));
}));

/* ------------------------------------------------------------------
   The class board
   ------------------------------------------------------------------ */

/* Everything below is scoped to the one class this student belongs to. There is
   no route that takes a class id from the caller, so there is nothing to tamper
   with to read another group's board. */
async function boardClass(req, res) {
  const klass = await studentClass(req.user.id);
  if (!klass) {
    res.status(404).json({ error: 'You are not in a class yet.' });
    return null;
  }
  /* A class set up without a board has no Community in its menu, and no board
     behind it either — hiding the button is not the same as closing the door. */
  if (!klass.has_community) {
    res.status(404).json({ error: 'This class does not have a community board.' });
    return null;
  }
  return klass;
}

router.get('/community', asyncRoute(async (req, res) => {
  const klass = await boardClass(req, res);
  if (!klass) return;
  const sort = req.query.sort === 'hot' ? 'hot' : 'new';
  const categoryId = req.query.categoryId || null;
  const [rawThreads, categories, contributors] = await Promise.all([
    listThreads({ classId: klass.id, viewerId: req.user.id, categoryId, sort }),
    listCategories(klass.id),
    topContributors({ classId: klass.id }),
  ]);
  res.json({
    // The teacher's drafted replies are working notes and never leave the server.
    threads: rawThreads.map(forStudentView),
    categories, contributors, sort, categoryId,
    unread: await unreadCount({ userId: req.user.id, classId: klass.id }),
  });
}));

/* Opening the board is what clears the badge, not opening each thread. */
router.post('/community/read', asyncRoute(async (req, res) => {
  const klass = await boardClass(req, res);
  if (!klass) return;
  await markRead({ userId: req.user.id, classId: klass.id });
  res.json({ ok: true, unread: 0 });
}));

router.get('/community/thread/:id', asyncRoute(async (req, res) => {
  const klass = await boardClass(req, res);
  if (!klass) return;
  const thread = await getThread({ threadId: req.params.id, viewerId: req.user.id });
  if (!thread || thread.class_id !== klass.id) return res.status(404).json({ error: 'Post not found.' });
  res.json(forStudentView(thread));
}));

router.post('/community/threads', asyncRoute(async (req, res) => {
  const klass = await boardClass(req, res);
  if (!klass) return;
  if (await refuseIfWithdrawn(req, res)) return;
  const parsed = z.object({
    title: z.string().trim().min(2).max(200),
    body: z.string().trim().min(1).max(20000),
    categoryId: z.string().uuid().nullable().optional(),
    /* A GIF, but never a file upload — nothing a student sends here reaches the
       disk. Videos arrive as links in the body rather than through this. */
    attachments: z.array(z.object({
      kind: z.literal('gif'),
      url: z.string().min(1).max(2000).refine((value) => /^https?:\/\//i.test(value)),
    })).max(4).optional().default([]),
  }).safeParse(req.body);
  if (!parsed.success) {
    const onAttachment = parsed.error.issues[0]?.path?.[0] === 'attachments';
    return res.status(400).json({
      error: onAttachment
        ? 'That attachment could not be added. Try adding it again.'
        : 'Give your post a title and a message.',
    });
  }
  // A category from another class would put the post somewhere its own filters
  // could never reach.
  const category = parsed.data.categoryId
    ? await one('SELECT id FROM discussion_categories WHERE id=$1 AND class_id=$2', [parsed.data.categoryId, klass.id])
    : null;
  const video = extractVideoLinks(parsed.data.body);
  const row = await createThread({
    classId: klass.id, authorId: req.user.id,
    title: parsed.data.title, body: video.body || parsed.data.body,
    categoryId: category?.id || null,
    attachments: [...parsed.data.attachments, ...video.attachments],
  });
  await audit({ actorId: req.user.id, action: 'community.thread_created', entityType: 'thread', entityId: row.id, ip: req.ip });
  res.status(201).json(forStudentView(row));

  /* Draft a suggested reply now, so one is waiting rather than being written
     while an administrator watches a spinner.

     Deliberately after the response and deliberately not awaited: the student's
     post is already saved and acknowledged, and nothing about drafting should be
     able to slow that down or fail it. A missing key, a rate limit or a bad
     minute for the model all end the same way — no draft, and the teacher writes
     their own reply, which is what they were going to do anyway. */
  /* A student's post reaches the class the same way the teacher's does. It was
     asked for by the person who is about to be told about it, so there is no
     scheduled case here: a student cannot schedule a post. */
  query('UPDATE discussion_threads SET notified_at=now() WHERE id=$1', [row.id])
    .then(() => notifyNewPost(row.id))
    .catch((error) => console.error(`Could not announce post ${row.id}: ${error.message}`));

  draftReplyFor({ threadId: row.id }).catch((error) => {
    console.error(`Could not draft a reply for ${row.id}: ${error.message}`);
  });
}));

/* Reacting. Scoped to this student's own class the same way everything else is:
   the target has to belong to a thread on their board or it does not exist. */
router.post('/community/react/:type/:id', asyncRoute(async (req, res) => {
  const klass = await boardClass(req, res);
  if (!klass) return;
  const parsed = z.object({ emoji: z.enum(REACTIONS) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: problemFrom(parsed.error, FIELD_NAMES, 'That is not one of the reactions.') });
  const type = req.params.type === 'post' ? 'post' : 'thread';
  const owned = type === 'thread'
    ? await one('SELECT 1 FROM discussion_threads WHERE id=$1 AND class_id=$2 AND deleted_at IS NULL', [req.params.id, klass.id])
    : await one(
        `SELECT 1 FROM discussion_posts p JOIN discussion_threads t ON t.id=p.thread_id
         WHERE p.id=$1 AND t.class_id=$2 AND p.deleted_at IS NULL AND t.deleted_at IS NULL`,
        [req.params.id, klass.id],
      );
  if (!owned) return res.status(404).json({ error: 'Not found.' });
  res.json(await toggleReaction({ userId: req.user.id, targetType: type, targetId: req.params.id, emoji: parsed.data.emoji }));
}));

router.post('/community/thread/:id/replies', asyncRoute(async (req, res) => {
  const klass = await boardClass(req, res);
  if (!klass) return;
  if (await refuseIfWithdrawn(req, res)) return;
  const parsed = z.object({
    body: z.string().trim().min(1).max(20000),
    // Present when replying to one comment rather than to the post itself.
    parentId: z.string().uuid().nullable().optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: problemFrom(parsed.error, FIELD_NAMES, 'Write a reply before sending.') });
  const thread = await one(
    'SELECT * FROM discussion_threads WHERE id=$1 AND class_id=$2 AND deleted_at IS NULL',
    [req.params.id, klass.id],
  );
  if (!thread) return res.status(404).json({ error: 'Post not found.' });
  if (thread.locked) return res.status(409).json({ error: 'This conversation has been closed to new replies.' });
  const row = await createPost({ threadId: thread.id, authorId: req.user.id, body: parsed.data.body, parentId: parsed.data.parentId || null });
  res.status(201).json(row);

  notifyNewComment(row.id).catch((error) => {
    console.error(`Could not tell anybody about comment ${row.id}: ${error.message}`);
  });

  /* The draft was written against the post and the comments that existed at the
     time. A new comment can make it wrong — the commonest way being that it now
     says something another student has just said. So it is drafted again,
     forced past the cache, rather than left to look current while being stale. */
  draftReplyFor({ threadId: thread.id, force: true }).catch((error) => {
    console.error(`Could not redraft a reply for ${thread.id}: ${error.message}`);
  });
}));

export default router;
