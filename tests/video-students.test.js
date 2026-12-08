/* Video Students: a teacher-only mark on a student and a filter in Private messages. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

test('the mark lives on the user and reaches the teacher only', () => {
  assert.match(read('../migrations/071_video_students.sql'), /ADD COLUMN IF NOT EXISTS video_student boolean NOT NULL DEFAULT false/);
  const messages = read('../src/messages.js');
  assert.match(messages, /videoStudent: Boolean\(row\.video_student\)/);
  assert.match(messages, /export async function setVideoStudent\(studentId, on\)/);
  assert.match(messages, /UPDATE users SET video_student=\$2 WHERE id=\$1 AND role='student'/);
  assert.match(read('../src/routes/admin.js'), /router\.post\('\/messages\/:studentId\/video-student'/);
  // the student's own routes and session never carry it
  assert.ok(!/video_student|videoStudent/.test(read('../src/routes/student.js')));
  assert.ok(!/video_student/.test(read('../src/session.js')));
});

test('the filter and the button in Private messages', () => {
  const ui = read('../web/src/pages/teach/messages-section.tsx');
  assert.match(ui, /\{ id: "video", label: videoCount \? `Video Students \(\$\{videoCount\}\)` : "Video Students" \}/);
  assert.match(ui, /show === "video" \? everything\.filter\(\(c\) => c\.videoStudent\)/);
  assert.match(ui, /\{s\.videoStudent \? "Video student" : "Add to Video Students"\}/);
  assert.match(ui, /\/api\/admin\/messages\/\$\{studentId\}\/video-student/);
  assert.ok(!/—/.test(ui), 'em dash in the messages screen');
});
