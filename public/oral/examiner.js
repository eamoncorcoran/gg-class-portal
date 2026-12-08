/* The examiner's page.
   Free: the waiting room is on the right, and they admit whoever they want.
   With a student: the marking sheet takes its place beside the video.
   After the exam: they finish the marks and submit, which downloads the PDF
   report and emails it to the student. */

import { $, ROOM, auth, room, esc, setHtml, listen, since, stopwatch, initials, icon, confirmBox, tellBox } from '/oral/common.js';
import { startCall } from '/oral/call.js';
import { makeChat } from '/oral/chat.js';
import { makeSheet } from '/oral/sheet.js';

let state = null;
let call = null; // the examiner stays in their room for the whole session
let busy = false; // a button press is on its way to the server
let sheet = null;
let lastStudentId = null;
const known = new Set(); // students already seen in the waiting room, so new ones can be highlighted
const error = $('#error');

const send = (path, body) => room(path, { method: 'POST', body });

async function act(path, body) {
  if (busy) return false;
  busy = true;
  error.textContent = '';
  draw();
  try {
    await send(path, body);
    return true;
  } catch (e) {
    error.textContent = e.message;
    sheet?.showError(e.message);
    return false;
  } finally {
    busy = false;
    draw();
  }
}

const chat = makeChat({
  panel: $('#chat'),
  me: 'examiner',
  onSend: (text) => send('chat', { text }).catch(() => {}),
  onToggle: () => drawBar(),
});

/* ---- drawing -------------------------------------------------------- */

function setCtl(id, svg, label, cls = '') {
  const el = $(id);
  el.querySelector('.ic').innerHTML = svg;
  el.querySelector('.lb').textContent = label;
  el.classList.toggle('off', cls === 'off');
  el.classList.toggle('on', cls === 'on');
}

function drawBar() {
  const info = call?.info;
  const inRoom = !!info?.connected;
  const examining = state?.me.student?.status === 'in_exam';
  $('#mic').disabled = !inRoom;
  $('#cam').disabled = !inRoom;
  setCtl('#mic', !info || info.mic ? icon.mic : icon.micOff, !info || info.mic ? 'Mute' : 'Unmute', inRoom && !info.mic ? 'off' : '');
  setCtl('#cam', !info || info.cam ? icon.cam : icon.camOff, !info || info.cam ? 'Stop video' : 'Start video', inRoom && !info.cam ? 'off' : '');
  setCtl('#share', icon.screen, info?.sharing ? 'Stop sharing' : 'Share screen', info?.sharing ? 'on' : '');
  setCtl('#chat-btn', icon.chat, 'Chat', chat.open ? 'on' : '');
  $('#end').querySelector('.ic').innerHTML = icon.end;
  for (const id of ['#share', '#chat-btn', '#end', '#return', '#bar-gap']) $(id).hidden = !examining;
  $('#end').disabled = busy;
  $('#return').disabled = busy;
  $('#hear').hidden = !info?.audioBlocked || !examining;
  const badge = $('#chat-badge');
  badge.hidden = !chat.unread || !examining;
  badge.textContent = chat.unread;
  $('#share-banner').hidden = !info?.sharing;
}

function draw() {
  if (!state) return;
  const me = state.me;
  const info = call?.info;
  const inRoom = !!info?.connected;
  const student = me.student;
  const examining = student?.status === 'in_exam';
  const marking = student?.status === 'marking';
  const first = student?.name.split(' ')[0];
  const waitingOnline = state.waiting.filter((w) => w.online).length;

  document.title = `${waitingOnline ? `(${waitingOnline}) ` : ''}Examiner ${me.number} | ${state.title}`;
  $('#title').textContent = state.title;
  $('#sub').textContent = me.name ? `${me.name} · Examiner ${me.number}` : `Examiner ${me.number}`;

  // the other examiners, as small chips in the top bar
  setHtml($('#chips'), state.rooms.map((r) => {
    const what = r.student ? `with ${r.student.name}` : r.online ? 'free' : 'not here yet';
    return `<span class="chip" title="${esc(`${r.name || `Examiner ${r.number}`}: ${what}`)}"><span class="dot ${r.student ? 'busy' : r.online ? 'on' : ''}"></span>${r.number}</span>`;
  }).join(''));

  // the sidebar: the waiting room when free, the marking sheet with a student
  $('#side-waiting').hidden = !!student;
  $('#side-sheet').hidden = !student;

  if (!student) {
    $('#w-count').textContent = state.waiting.length;
    const why = !inRoom ? 'Open your room first' : '';
    setHtml($('#waiting'), state.waiting.map((w) => `
      <div class="row ${w.online ? '' : 'lost'} ${known.has(w.id) ? '' : 'new'}">
        <div class="avatar">${esc(initials(w.name))}</div>
        <div class="who">
          <div class="name">${esc(w.name)}</div>
          <div class="meta">${esc(w.start)} · ${w.mine ? '<b class="mine">Booked with you</b>' : `Examiner ${w.bookedWith}`} · ${w.online ? `here ${since(w.arrivedAt)}` : 'connection lost'}</div>
        </div>
        <button class="btn primary small" data-admit="${esc(w.id)}" ${why || !w.online || busy ? 'disabled' : ''} ${why ? `title="${why}"` : ''}>Admit</button>
      </div>`).join('') || `<div class="empty">Nobody is waiting.<br>${state.toCome ? `${state.toCome} still to come today. They appear here as they arrive.` : 'Everybody booked for today has been seen.'}</div>`);
    // leave the highlight on a new arrival for a moment before it settles
    for (const w of state.waiting) if (!known.has(w.id)) setTimeout(() => known.add(w.id), 1800);
  } else {
    sheet ||= makeSheet({
      root: $('#side-sheet'),
      sections: state.sheet.sections,
      total: state.sheet.total,
      onSave: (marks) => send('marks', marks).catch(() => {}),
      onSubmit: submit,
      onSkip: skip,
    });
    const where = student.email ? `and is emailed to ${student.email}` : 'and is saved for the teacher';
    sheet.show(student, {
      canSubmit: marking,
      busy,
      hint: marking
        ? `The report downloads to this device ${where}.`
        : `Marks save as you type. End the exam, then submit. ${state.waiting.length ? `${state.waiting.length} waiting.` : ''}`,
    });
  }

  // a new student means a fresh chat; the end of an exam stops any screen share
  if ((examining ? student.id : null) !== lastStudentId) {
    lastStudentId = examining ? student.id : null;
    chat.reset();
    if (!examining && info?.sharing) call.setShare(false);
  }
  if (examining) chat.render(student.chat, `Chat with ${first}`);

  // the stage
  const alone = inRoom && !info.others;
  $('#stage').classList.toggle('alone', alone && info.cam);
  const timer = $('#timer');
  timer.hidden = !examining;
  if (examining) timer.textContent = stopwatch(student.admittedAt);

  let text = '';
  if (!inRoom) text = info?.reconnecting ? '<b>Reconnecting</b>Your connection dropped for a moment.' : '<b>Your room is not open</b>Open it to start admitting students.';
  else if (info.reconnecting) text = '<b>Reconnecting</b>Your connection dropped for a moment.';
  else if (marking) text = `<b>Exam finished</b>Finish ${esc(first)}'s marks, then press Submit marks.`;
  else if (!student) text = state.waiting.length
    ? '<b>Your room is open</b>Press Admit beside a student to bring them in.'
    : '<b>Your room is open</b>Students will appear in the waiting room as they join.';
  else if (!info.others) text = student.online
    ? `<b>Bringing ${esc(first)} in</b>They will appear here in a moment.`
    : `<b>${esc(first)} lost their connection</b>They will come back into this room by themselves.`;
  else if (!info.remoteCam && !info.remoteSharing) text = `<b>${esc(student.name)}</b>Their camera is off.`;
  const msg = $('#stage-msg');
  setHtml(msg, text);
  msg.hidden = !text;
  const tag = $('#stage-tag');
  tag.hidden = !!text || !examining;
  tag.textContent = student?.name || '';

  const warn = $('#call-warn');
  warn.hidden = !info?.mediaError;
  warn.textContent = info?.mediaError ? `${info.mediaError} Allow the camera and microphone for this page in your browser, then reload.` : '';

  drawBar();
}

/* ---- actions --------------------------------------------------------- */

$('#waiting').addEventListener('click', (ev) => {
  const button = ev.target.closest('[data-admit]');
  if (button && !button.disabled) act('admit', { bookingId: button.dataset.admit });
});

$('#end').addEventListener('click', async () => {
  const name = state.me.student?.name;
  const yes = await confirmBox({ title: `End the exam with ${name}?`, text: 'They leave your room. You can then finish their marks and submit them.', yes: 'End exam', danger: true });
  if (yes) act('end');
});

$('#return').addEventListener('click', async () => {
  const name = state.me.student?.name;
  const yes = await confirmBox({ title: `Send ${name} back to the waiting room?`, text: 'Any examiner can then admit them. Marks you have typed for them are cleared.', yes: 'Send back' });
  if (yes) act('return');
});

function download(studentId) {
  const a = document.createElement('a');
  a.href = `${ROOM}/report?${auth}&student=${encodeURIComponent(studentId)}`;
  a.download = '';
  document.body.append(a);
  a.click();
  a.remove();
}

async function submit(marks) {
  if (busy) return;
  busy = true;
  draw();
  try {
    const res = await send('submit', marks);
    sheet.clear();
    download(res.bookingId);
    const total = state.sheet.sections.reduce((n, s) => n + (marks.scores[s.key] || 0), 0);
    tellBox({
      title: 'Marks submitted',
      lines: [
        { text: `${total} out of ${state.sheet.total}. The PDF report has downloaded to this device.` },
        res.emailed
          ? { text: `The report was emailed to ${res.email}.` }
          : { text: 'The report was not emailed. It is saved, and the teacher can send it again.', warn: true },
      ],
      ok: 'Back to the waiting room',
    });
  } catch (e) {
    sheet.showError(e.message);
  } finally {
    busy = false;
    draw();
  }
}

async function skip() {
  const name = state.me.student?.name;
  const yes = await confirmBox({ title: `Finish without marks for ${name}?`, text: 'No report is made and nothing is emailed.', yes: 'Finish without marks' });
  if (yes && (await act('submit', { skip: true }))) sheet.clear();
}

$('#mic').addEventListener('click', () => call?.setMic(!call.info.mic));
$('#cam').addEventListener('click', () => call?.setCam(!call.info.cam));
$('#share').addEventListener('click', () => call?.setShare(!call.info.sharing));
$('#chat-btn').addEventListener('click', () => chat.toggle());
$('#hear').addEventListener('click', () => call?.unblockAudio());

/* ---- opening the room ------------------------------------------------ */

const gate = $('#gate');

$('#gate-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const gateError = $('#gate-error');
  const button = $('#gate-go');
  const name = $('#gate-name').value.trim();
  gateError.textContent = '';
  if (name.length < 2) { gateError.textContent = 'Please type your name.'; return; }
  button.disabled = true;
  button.textContent = 'Opening your room';
  try {
    await send('name', { name });
    const { url, token } = await room('video');
    call = await startCall({ url, token, remoteEl: $('#remote'), localEl: $('#local'), onChange: draw });
    gate.hidden = true;
    draw();
  } catch (e) {
    console.error(e);
    gateError.textContent = e.status ? e.message : 'Could not open your room. Check your internet connection and try again.';
  } finally {
    button.disabled = false;
    button.textContent = 'Open my room';
  }
});

/* ---- following the server -------------------------------------------- */

const conn = $('#conn');
function setConn(ok) {
  conn.className = `pill ${ok ? 'green' : 'red'}`;
  conn.innerHTML = ok ? '<span class="dot on"></span>Live' : '<span class="dot"></span>Reconnecting';
}

listen(`${ROOM}/events?${auth}`, (s) => {
  const first = !state;
  state = s;
  setConn(true);
  if (first) {
    for (const w of s.waiting) known.add(w.id); // only people who arrive from now on are "new"
    $('#gate-name').value = s.me.name || '';
    $('#gate-title').textContent = 'Open your room';
    gate.hidden = false;
    $('#gate-name').focus();
  }
  draw();
}, (closed) => {
  setConn(false);
  if (closed && !state) {
    gate.hidden = false;
    $('#gate-title').textContent = 'This link is not working';
    $('#gate-lead').textContent = 'Your examiner link is not valid, or the rooms for this day are switched off. Ask for it to be sent again.';
    $('#gate-form').querySelectorAll('label, button, .small').forEach((el) => { el.hidden = true; });
  }
});

setInterval(draw, 1000); // keeps the timer and the waiting times moving
