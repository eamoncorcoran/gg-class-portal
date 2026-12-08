import cron from 'node-cron';
import { one, query } from './db.js';
import { sendPrivateMessageNotice } from './email.js';
import { storeMessageFile, removeStoredMessageFile } from './messagefiles.js';

/**
 * Private messages: one long conversation between each student and the teacher.
 *
 * A student has exactly one conversation and it is never closed, so going into
 * Private message always shows everything the two of them have said, oldest at
 * the top, with the place to write underneath. The teacher has the same thread
 * from the other side, plus a list of who has written.
 *
 * Any administrator may read and answer; to the student it is all "the
 * teacher". Nobody else can ever see a conversation, and a student can only
 * ever reach their own: every query here is keyed by the signed-in student's
 * id, never by an id taken from the request.
 */

export const MESSAGE_MAX = 5000;
/* More than this from one person inside ten minutes is not a conversation. */
const BURST_LIMIT = 30;

/* A file on a message, as the page needs it: what it is called, how big, and
   the address that plays or opens it (which checks again who is asking). */
const shapeFile = (file) => ({
  id: file.id,
  kind: file.kind,
  name: file.file_name,
  mime: file.mime_type,
  size: Number(file.size_bytes) || 0,
  seconds: file.seconds || 0,
  url: `/api/media/message-file/${file.id}`,
});

const shape = (row) => ({
  id: row.id,
  fromTeacher: row.from_teacher,
  senderName: row.sender_name || (row.from_teacher ? 'Teacher' : 'Student'),
  body: row.body,
  createdAt: row.created_at,
  readAt: row.read_at,
  files: (row.files || []).map(shapeFile),
});

const FILES_SQL = `COALESCE((SELECT json_agg(f ORDER BY f.created_at, f.id) FROM private_message_files f WHERE f.message_id=m.id), '[]'::json) files`;
const THREAD_SQL = `SELECT m.*, u.name sender_name, ${FILES_SQL} FROM private_messages m
  LEFT JOIN users u ON u.id=m.sender_id WHERE m.student_id=$1 ORDER BY m.created_at, m.id`;

/* A message is words, or files, or both, but not neither. */
const needSomething = (body, files) => {
  if (!String(body || '').trim() && !files.length) throw Object.assign(new Error('Write a message or attach something first.'), { status: 400 });
};

/* The files are written to the private store, then recorded against the
   message. If recording one fails, what was written is taken away again and
   the message with it, so nothing is left half sent. */
async function attach(messageId, files) {
  const stored = [];
  try {
    const rows = [];
    for (const file of files) {
      const storedName = await storeMessageFile(file);
      stored.push(storedName);
      rows.push(await one(
        `INSERT INTO private_message_files(message_id,kind,stored_name,file_name,mime_type,size_bytes,seconds)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [messageId, file.kind, storedName, file.fileName, file.mimeType, file.size, file.seconds],
      ));
    }
    return rows;
  } catch (error) {
    await Promise.all(stored.map(removeStoredMessageFile));
    await query('DELETE FROM private_messages WHERE id=$1', [messageId]);
    throw error;
  }
}

/** May this person read the teacher's side? The lead teacher, or any administrator when nobody is marked as lead. */
export async function mayReadAsTeacher(user) {
  if (user?.role !== 'admin') return false;
  if (user.isSuperAdmin) return true;
  const lead = await one(`SELECT 1 ok FROM users WHERE role='admin' AND active=true AND is_super_admin=true LIMIT 1`);
  return !lead;
}

/** One attached file with whose conversation it belongs to, for the route that serves it. */
export async function messageFile(fileId) {
  return one(
    `SELECT f.*, m.student_id FROM private_message_files f JOIN private_messages m ON m.id=f.message_id WHERE f.id=$1`,
    [fileId],
  );
}

/** The teacher a student is writing to: the lead administrator, by name and face. */
export async function leadTeacher() {
  const row = await one(
    `SELECT id, name, avatar_path FROM users WHERE role='admin' AND active=true
     ORDER BY is_super_admin DESC NULLS LAST, created_at LIMIT 1`,
  );
  return row ? { id: row.id, name: row.name, firstName: String(row.name).split(' ')[0], avatar: row.avatar_path ? `/api/media/avatar/${row.id}` : undefined } : { name: 'Your teacher', firstName: 'your teacher' };
}

async function guardBurst(senderId) {
  const recent = await one(
    `SELECT count(*)::int n FROM private_messages WHERE sender_id=$1 AND created_at > now() - interval '10 minutes'`,
    [senderId],
  );
  if ((recent?.n || 0) >= BURST_LIMIT) {
    throw Object.assign(new Error('That is a lot of messages in a few minutes. Give it a little while and try again.'), { status: 429 });
  }
}

/* ---- the student's side ------------------------------------------------ */

/** The whole conversation. Opening it is reading it: the teacher's messages are marked read. */
export async function studentThread(studentId, { markRead = true } = {}) {
  if (markRead) {
    await query(`UPDATE private_messages SET read_at=now() WHERE student_id=$1 AND from_teacher=true AND read_at IS NULL`, [studentId]);
  }
  const rows = await query(THREAD_SQL, [studentId]);
  return { teacher: await leadTeacher(), messages: rows.rows.map(shape) };
}

export async function studentUnread(studentId) {
  const row = await one(`SELECT count(*)::int n FROM private_messages WHERE student_id=$1 AND from_teacher=true AND read_at IS NULL`, [studentId]);
  return row?.n || 0;
}

export async function studentSends(student, body, files = []) {
  needSomething(body, files);
  await guardBurst(student.id);
  const row = await one(
    `INSERT INTO private_messages(student_id,sender_id,from_teacher,body) VALUES ($1,$1,false,$2) RETURNING *`,
    [student.id, String(body || '').trim()],
  );
  return shape({ ...row, sender_name: student.name, files: await attach(row.id, files) });
}

/* ---- the teacher's side ------------------------------------------------ */

/** Everybody who has a conversation, newest first, and every student who could be written to. */
export async function teacherInbox() {
  const conversations = await query(
    `SELECT u.id, u.name, u.email, u.avatar_path, u.active, u.video_student,
            last.body last_body, last.created_at last_at, last.from_teacher last_from_teacher,
            (SELECT count(*)::int FROM private_messages x WHERE x.student_id=u.id AND x.from_teacher=false AND x.read_at IS NULL) unread,
            EXISTS (SELECT 1 FROM private_message_marks k WHERE k.student_id=u.id) marked_unread,
            (SELECT c.programme_name FROM classes c JOIN class_students cs ON cs.class_id=c.id
              WHERE cs.student_id=u.id AND cs.active=true ORDER BY cs.enrolled_at DESC LIMIT 1) class_name,
            (SELECT c.course_type FROM classes c JOIN class_students cs ON cs.class_id=c.id
              WHERE cs.student_id=u.id AND cs.active=true ORDER BY cs.enrolled_at DESC LIMIT 1) course_type
     FROM users u
     JOIN LATERAL (SELECT COALESCE(NULLIF(m.body,''),
                            (SELECT string_agg(CASE WHEN f.kind='voice' THEN 'Voice note' ELSE f.file_name END, ', ') FROM private_message_files f WHERE f.message_id=m.id),
                            '') body, m.created_at, m.from_teacher
                   FROM private_messages m WHERE m.student_id=u.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) last ON true
     ORDER BY last.created_at DESC`,
  );
  const students = await query(
    `SELECT u.id, u.name,
            (SELECT c.programme_name FROM classes c JOIN class_students cs ON cs.class_id=c.id
              WHERE cs.student_id=u.id AND cs.active=true ORDER BY cs.enrolled_at DESC LIMIT 1) class_name,
            (SELECT c.course_type FROM classes c JOIN class_students cs ON cs.class_id=c.id
              WHERE cs.student_id=u.id AND cs.active=true ORDER BY cs.enrolled_at DESC LIMIT 1) course_type
     FROM users u WHERE u.role='student' AND u.active=true ORDER BY u.name`,
  );
  const face = (row) => (row.avatar_path ? `/api/media/avatar/${row.id}` : undefined);
  return {
    // What is waiting: every unread message, and one for a conversation marked unread that has none.
    unread: conversations.rows.reduce((sum, row) => sum + (row.unread || (row.marked_unread ? 1 : 0)), 0),
    conversations: conversations.rows.map((row) => ({
      studentId: row.id, name: row.name, email: row.email, avatar: face(row), className: row.class_name || null, active: row.active,
      courseType: row.course_type || null,
      lastBody: String(row.last_body).slice(0, 200), lastAt: row.last_at, lastFromTeacher: row.last_from_teacher, unread: row.unread,
      // The teacher's own "come back to this". Never sent to a student, and no part of what a student sees.
      markedUnread: row.marked_unread,
      // One of the students being filmed for the video series. Teacher-only, like the mark above.
      videoStudent: Boolean(row.video_student),
    })),
    students: students.rows.map((row) => ({ id: row.id, name: row.name, className: row.class_name || null, courseType: row.course_type || null })),
  };
}

export async function teacherUnread() {
  const row = await one(
    `SELECT (SELECT count(*) FROM private_messages WHERE from_teacher=false AND read_at IS NULL)
          + (SELECT count(*) FROM private_message_marks k
              WHERE NOT EXISTS (SELECT 1 FROM private_messages m WHERE m.student_id=k.student_id AND m.from_teacher=false AND m.read_at IS NULL)) n`,
  );
  return Number(row?.n) || 0;
}

/**
 * Marks a conversation as unread, for the teacher only.
 *
 * Nothing about the messages changes: a student who saw "Seen" under what they
 * wrote still sees it. The conversation goes back to looking unread in the
 * teacher's inbox and counts as waiting until it is opened or answered.
 */
export async function markConversationUnread(studentId, teacherId) {
  const student = await one(`SELECT id, role FROM users WHERE id=$1`, [studentId]);
  if (!student || student.role !== 'student') throw Object.assign(new Error('There is no such student.'), { status: 404 });
  const any = await one(`SELECT 1 ok FROM private_messages WHERE student_id=$1 LIMIT 1`, [studentId]);
  if (!any) throw Object.assign(new Error('There is no conversation with this student yet.'), { status: 409 });
  await query(
    `INSERT INTO private_message_marks(student_id,marked_by) VALUES ($1,$2)
     ON CONFLICT (student_id) DO UPDATE SET marked_unread_at=now(), marked_by=EXCLUDED.marked_by`,
    [studentId, teacherId],
  );
  return { markedUnread: true };
}

/* Opening or answering a conversation is dealing with it, so the mark comes off. */
const clearMark = (studentId, { settled = false } = {}) => query(
  /* When it is only being opened, a mark made in the last moments is left
     alone: the page that is open asks for the conversation every few seconds,
     and one of those requests already on its way must not undo a mark the
     teacher has just made. */
  `DELETE FROM private_message_marks WHERE student_id=$1 ${settled ? '' : "AND marked_unread_at < now() - interval '3 seconds'"}`,
  [studentId],
);

/** One student's conversation, from the teacher's side. Opening it marks the student's messages read. */
export async function teacherThread(studentId, { markRead = true } = {}) {
  const student = await one(
    `SELECT u.id, u.name, u.email, u.avatar_path, u.active, u.role, u.video_student,
            (SELECT c.programme_name FROM classes c JOIN class_students cs ON cs.class_id=c.id
              WHERE cs.student_id=u.id AND cs.active=true ORDER BY cs.enrolled_at DESC LIMIT 1) class_name
     FROM users u WHERE u.id=$1`,
    [studentId],
  );
  if (!student || student.role !== 'student') throw Object.assign(new Error('There is no such student.'), { status: 404 });
  if (markRead) {
    await query(`UPDATE private_messages SET read_at=now() WHERE student_id=$1 AND from_teacher=false AND read_at IS NULL`, [studentId]);
    await clearMark(studentId);
  }
  const rows = await query(THREAD_SQL, [studentId]);
  return {
    student: { id: student.id, name: student.name, email: student.email, avatar: student.avatar_path ? `/api/media/avatar/${student.id}` : undefined, className: student.class_name || null, active: student.active, videoStudent: Boolean(student.video_student) },
    messages: rows.rows.map(shape),
  };
}

/** Put a student among the Video Students, or take them out. Nothing a student can see changes. */
export async function setVideoStudent(studentId, on) {
  const row = await one(`UPDATE users SET video_student=$2 WHERE id=$1 AND role='student' RETURNING video_student`, [studentId, Boolean(on)]);
  if (!row) throw Object.assign(new Error('There is no such student.'), { status: 404 });
  return { videoStudent: row.video_student };
}

export async function teacherSends(teacher, studentId, body, files = [], { burst = true } = {}) {
  needSomething(body, files);
  const student = await one(`SELECT id, role, active FROM users WHERE id=$1`, [studentId]);
  if (!student || student.role !== 'student') throw Object.assign(new Error('There is no such student.'), { status: 404 });
  if (!student.active) throw Object.assign(new Error('This student’s account is switched off, so they would not see a reply.'), { status: 409 });
  // a scheduled batch is many messages at one moment by design, not a burst
  if (burst) await guardBurst(teacher.id);
  const row = await one(
    `INSERT INTO private_messages(student_id,sender_id,from_teacher,body) VALUES ($1,$2,true,$3) RETURNING *`,
    [studentId, teacher.id, String(body || '').trim()],
  );
  const attached = await attach(row.id, files);
  /* Answering is reading: whatever the student wrote before this is seen. */
  await query(`UPDATE private_messages SET read_at=now() WHERE student_id=$1 AND from_teacher=false AND read_at IS NULL`, [studentId]);
  await clearMark(studentId, { settled: true });
  return shape({ ...row, sender_name: teacher.name, files: attached });
}

/* ---- a message to a class, sent later ---------------------------------- */

/** "[First name]" in a message becomes the student's own. */
export const personalise = (body, name) => String(body || '').replace(/\[first name\]/gi, String(name || '').trim().split(/\s+/)[0] || 'there');

/**
 * Who a message to a class goes to: every student enrolled in it whose
 * account is on and who has not withdrawn from the course, less anybody the
 * teacher leaves out by name or id. Names are matched whole, ignoring case
 * and accents, so "Megan Kelly-Buggy" leaves out that one student only.
 */
export async function classRecipients(classId, { exclude = [] } = {}) {
  const rows = await query(
    `SELECT u.id, u.name, u.email FROM class_students cs JOIN users u ON u.id=cs.student_id
      WHERE cs.class_id=$1 AND cs.active AND u.role='student' AND u.active AND u.withdrawn_at IS NULL
      ORDER BY u.name`,
    [classId],
  );
  const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const out = new Set(exclude.map(fold));
  return rows.rows.filter((u) => !out.has(fold(u.name)) && !out.has(fold(u.id)) && !out.has(fold(u.email)));
}

/**
 * Write one message for each student in a class, to be sent at `sendAt`.
 * With `dryRun` nothing is written: the recipients and the first student's
 * copy come back, to be looked over first.
 */
export async function scheduleClassMessage(teacher, { classId, body, sendAt, exclude = [], dryRun = false }) {
  const text = String(body || '').trim();
  if (!text) throw Object.assign(new Error('Write the message first.'), { status: 400 });
  if (text.length > MESSAGE_MAX) throw Object.assign(new Error('That message is too long.'), { status: 400 });
  const when = new Date(sendAt);
  if (Number.isNaN(when.getTime())) throw Object.assign(new Error('Say when it should be sent.'), { status: 400 });
  const klass = await one(`SELECT id, programme_name FROM classes WHERE id=$1`, [classId]);
  if (!klass) throw Object.assign(new Error('There is no such class.'), { status: 404 });
  const students = await classRecipients(classId, { exclude });
  if (!students.length) throw Object.assign(new Error('Nobody in that class would get this message.'), { status: 409 });
  const preview = students.map((s) => ({ id: s.id, name: s.name, body: personalise(text, s.name) }));
  if (dryRun) return { className: klass.programme_name, sendAt: when.toISOString(), recipients: preview, scheduled: false };
  const batch = await one(`SELECT gen_random_uuid() id`);
  for (const s of preview) {
    await query(
      `INSERT INTO private_message_schedule(batch_id,student_id,teacher_id,body,send_at) VALUES ($1,$2,$3,$4,$5)`,
      [batch.id, s.id, teacher.id, s.body, when],
    );
  }
  return { className: klass.programme_name, sendAt: when.toISOString(), recipients: preview, scheduled: true, batchId: batch.id };
}

/** What is written and waiting, newest batch first. */
export async function scheduledMessages() {
  const rows = await query(
    `SELECT s.id, s.batch_id, s.student_id, u.name student_name, s.body, s.send_at, s.sent_at, s.cancelled_at, s.created_at
       FROM private_message_schedule s JOIN users u ON u.id=s.student_id
      WHERE s.sent_at IS NULL AND s.cancelled_at IS NULL ORDER BY s.send_at, u.name`,
  );
  return rows.rows.map((r) => ({ id: r.id, batchId: r.batch_id, studentId: r.student_id, studentName: r.student_name, body: r.body, sendAt: r.send_at, createdAt: r.created_at }));
}

/** Take back a whole batch, or one student's copy, before it goes. */
export async function cancelScheduled({ batchId = null, id = null } = {}) {
  const res = await query(
    `UPDATE private_message_schedule SET cancelled_at=now()
      WHERE sent_at IS NULL AND cancelled_at IS NULL AND (($1::uuid IS NOT NULL AND batch_id=$1) OR ($2::uuid IS NOT NULL AND id=$2))`,
    [batchId, id],
  );
  return { cancelled: res.rowCount || 0 };
}

/**
 * Send what is due. Each copy is claimed first (sent_at set in the same
 * statement that picks it), so two sweeps cannot send the same one twice; a
 * copy that fails is left claimed with no message_id and is written to the log
 * rather than tried over and over.
 */
export async function sendDueMessages({ now = new Date(), send = teacherSends } = {}) {
  const due = await query(
    `UPDATE private_message_schedule SET sent_at=$1
      WHERE id IN (SELECT id FROM private_message_schedule WHERE send_at <= $1 AND sent_at IS NULL AND cancelled_at IS NULL ORDER BY send_at LIMIT 200)
      RETURNING id, student_id, teacher_id, body`,
    [now],
  );
  let sent = 0;
  for (const row of due.rows) {
    try {
      const teacher = await one(`SELECT id, name FROM users WHERE id=$1`, [row.teacher_id]);
      const message = await send(teacher || { id: row.teacher_id, name: 'Teacher' }, row.student_id, row.body, [], { burst: false });
      await query(`UPDATE private_message_schedule SET message_id=$2 WHERE id=$1`, [row.id, message.id]);
      sent += 1;
    } catch (error) {
      console.error('Scheduled private message not sent', row.id, error?.message);
    }
  }
  return { due: due.rows.length, sent };
}

/* ---- telling the other side, by email ---------------------------------- */

/* How long a message waits before anybody is emailed about it.
   ------------------------------------------------------------------
   Long enough that three messages typed one after another are one email, and
   that a message read straight away in the portal is no email at all. Short
   enough that a reply still reaches somebody who has closed the tab. */
export const QUIET_SECONDS = 90;

/**
 * One email per side of a conversation, for everything written since the last
 * one and not yet read. Run every minute.
 *
 * A student's messages go to the lead administrators. The teacher's go to the
 * student. Each email carries the words, because they are the reader's own
 * conversation, and one button back to it. Replying happens in the portal, so
 * the thread stays whole.
 */
export async function announceMessages({ now = new Date() } = {}) {
  const due = await query(
    `SELECT m.*, s.name sender_name, ${FILES_SQL} FROM private_messages m LEFT JOIN users s ON s.id=m.sender_id
     WHERE m.emailed_at IS NULL AND m.read_at IS NULL AND m.created_at < $1::timestamptz - make_interval(secs => $2)
     ORDER BY m.created_at, m.id`,
    [now, QUIET_SECONDS],
  );
  if (!due.rows.length) return { sent: 0 };

  const groups = new Map();
  for (const row of due.rows) {
    const key = `${row.student_id}:${row.from_teacher}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }

  let sent = 0;
  for (const rows of groups.values()) {
    const { student_id: studentId, from_teacher: fromTeacher } = rows[0];
    /* Claimed before sending, in one statement, so a second sweep that starts
       while this one is still talking to the mail server cannot send it again. */
    const claimed = await query(
      `UPDATE private_messages SET emailed_at=now() WHERE id = ANY($1) AND emailed_at IS NULL RETURNING id`,
      [rows.map((row) => row.id)],
    );
    const mine = rows.filter((row) => claimed.rows.some((c) => c.id === row.id));
    if (!mine.length) continue;
    try {
      const student = await one(`SELECT id, name, email, active FROM users WHERE id=$1`, [studentId]);
      if (!student) continue;
      if (fromTeacher) {
        if (!student.active) continue;
        const teacher = await leadTeacher();
        await sendPrivateMessageNotice({ to: student, toTeacher: false, student, fromName: mine.at(-1).sender_name || teacher.name, messages: mine });
        sent += 1;
      } else {
        /* The lead administrators; if nobody is marked as one, every administrator. */
        let teachers = (await query(`SELECT id, name, email FROM users WHERE role='admin' AND active=true AND is_super_admin=true`)).rows;
        if (!teachers.length) teachers = (await query(`SELECT id, name, email FROM users WHERE role='admin' AND active=true`)).rows;
        for (const teacher of teachers) {
          await sendPrivateMessageNotice({ to: teacher, toTeacher: true, student, fromName: student.name, messages: mine });
          sent += 1;
        }
      }
    } catch (error) {
      /* Not put back in the queue. The message itself is safe in the portal,
         and a mail server that is refusing would be asked again every minute. */
      console.error('Private message email failed', studentId, error.message);
    }
  }
  return { sent };
}

export function startMessageNotifier() {
  cron.schedule('* * * * *', async () => {
    // what is due goes out first, so the same sweep's emails say it is there
    await sendDueMessages().catch((error) => console.error('Scheduled private message sweep failed', error));
    await announceMessages().catch((error) => console.error('Private message sweep failed', error));
  }, { noOverlap: true });
}
