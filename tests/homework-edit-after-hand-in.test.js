/* Homework handed in can still be changed until the teacher starts on it. The
   changes wait apart from the answers until it is handed in again. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const student = read('../src/routes/student.js');
const NO_LONGER_EDITABLE_LINE = (src) => (src.match(/const NO_LONGER_EDITABLE = '([^']*)'/) || [])[1] || '';

test('the rule: in, and the teacher has not started', () => {
  assert.match(student, /const STARTED_CORRECTING = new Set\(\['teacher_edited', 'returned'\]\);/);
  assert.match(student, /row\.status === 'submitted' && !STARTED_CORRECTING\.has\(row\.feedback_state\)/);
  // the student is told, because the state it depends on is hidden from them
  assert.match(student, /editable: homeworkEditable\(row\)/);
});

test('changes to handed-in work wait in edited_answers until handed in again', () => {
  assert.match(student, /if \(existing && existing\.status !== 'draft'\) \{\s*if \(!homeworkEditable\(existing\)\) return res\.status\(409\)\.json\(\{ error: NO_LONGER_EDITABLE \}\);/);
  assert.match(student, /UPDATE homework_submissions SET edited_answers=\$3::jsonb,current_question=\$4,updated_at=now\(\)/);
  // handing in again: the changes become the answers, the first hand-in keeps its time
  assert.match(student, /if \(again && !homeworkEditable\(already\)\) return res\.status\(409\)/);
  assert.match(student, /edited_answers=NULL,/);
  assert.match(student, /submitted_at=CASE WHEN homework_submissions\.status='draft' THEN now\(\) ELSE COALESCE\(homework_submissions\.submitted_at, now\(\)\) END/);
  assert.match(student, /resubmissions=homework_submissions\.resubmissions \+ CASE WHEN homework_submissions\.status='draft' THEN 0 ELSE 1 END/);
  assert.match(student, /again \? 'homework\.resubmitted' : 'homework\.submitted'/);
  const migration = read('../migrations/070_homework_edit_after_hand_in.sql');
  for (const column of ['edited_answers jsonb', 'resubmitted_at timestamptz', 'resubmissions integer NOT NULL DEFAULT 0']) assert.match(migration, new RegExp(column));
});

test('the student gets back in from the tracker, and the form says it is a change', () => {
  const tracker = read('../web/src/pages/student/tracker-page.tsx');
  assert.match(tracker, /onEdit=\{sub\.editable && !assignmentClosed\(assignment, now\) \? \(\) => setOpen\(\{ \.\.\.open, edit: true \}\) : undefined\}/);
  const dialog = read('../web/src/pages/student/feedback-views.tsx');
  assert.match(dialog, /Edit My Answers/);
  const form = read('../web/src/pages/student/homework-form.tsx');
  assert.match(form, /Array\.isArray\(d\.submission\?\.edited_answers\) \? d\.submission\.edited_answers/);
  assert.match(form, /editing \? "Hand in Again" : "Submit Homework"/);
  assert.match(form, /Your teacher has started correcting this\./);
});

test('the teacher sees that it was changed after the hand-in', () => {
  const drawer = read('../web/src/pages/teach/review-drawer.tsx');
  assert.match(drawer, /Changed after hand-in/);
  assert.match(drawer, /fmtDate\(row\.resubmitted_at, \{ time: true \}\)/);
  // no em dashes in anything a person reads (student.js has older comments with them, so only the new parts are checked there)
  for (const file of ['../web/src/pages/student/homework-form.tsx', '../web/src/pages/student/feedback-views.tsx', '../migrations/070_homework_edit_after_hand_in.sql']) {
    assert.ok(!/—/.test(read(file)), `${file} has an em dash`);
  }
  const changed = drawer.slice(drawer.indexOf('Changed after hand-in') - 400, drawer.indexOf('Changed after hand-in') + 400);
  for (const text of [NO_LONGER_EDITABLE_LINE(student), changed]) assert.ok(!/—/.test(text));
});
