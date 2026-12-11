/* The examiner's page.
   Free: the waiting room is on the right, and they admit whoever they want.
   With a student: the feedback sheet takes its place beside the video.
   After the exam: they finish the sheet and submit it. Nothing is emailed
   then. Every sheet goes to its student at three the next afternoon, and
   until it does the examiner can open it again from Finished and change it,
   on the day or by coming back to this page the morning after. */

import { $, ROOM, auth, room, esc, setHtml, listen, since, stopwatch, initials, icon, confirmBox, tellBox } from '/oral/common.js';
import { startCall } from '/oral/call.js';
import { makeChat } from '/oral/chat.js';
import { makeSheet } from '/oral/sheet.js';

let state = null;
let call = null; // the examiner stays in their room for the whole session
let busy = false; // a button press is on its way to the server
let sheet = null;
let lastStudentId = null;
let review = null; // a sheet handed in earlier, open again to be changed: { id, name, email, marks }
let over = false; // the day itself has passed: no video, only sheets to change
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

const sendsWords = () => {
  const at = new Date(state.sendsAt);
  const day = new Intl.DateTimeFormat('en-IE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Dublin' }).format(at);
  return `3pm on ${day.replace(',', '')}`;
};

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

/* The sraith pictiúr on show, if any: on half of the examiner's stage as it is
   on half of the student's screen. Drawn only when it changes. */
let sraithShown = null;
function drawSraith(key) {
  if (key === sraithShown) return;
  sraithShown = key;
  const sraith = (state?.sraitheanna || []).find((entry) => entry.key === key);
  $('#sraith').hidden = !sraith;
  $('#stage-row').classList.toggle('split', !!sraith);
  if (!sraith) return;
  $('#sraith-title').textContent = sraith.title;
  $('#sraith-grid').innerHTML = sraith.images.map((file, i) => `
    <figure><img src="${ROOM}/sraith/${file}?${auth}" alt="Pictiúr ${i + 1}"><figcaption>${i + 1}</figcaption></figure>`).join('');
}

function drawBar() {
  const info = call?.info;
  const inRoom = !!info?.connected;
  const examining = state?.me.student?.status === 'in_exam';
  const showing = examining ? state.me.student.sraith || '' : '';
  drawSraith(showing);
  // one button for each sraith: press to show it to the student, press again to take it away
  const btns = $('#sraith-btns');
  btns.hidden = !examining;
  const want = (state?.sraitheanna || []).map((sr) => `${sr.key}:${sr.key === showing}:${busy}`).join('|');
  if (btns.dataset.drawn !== want) {
    btns.dataset.drawn = want;
    setHtml(btns, (state?.sraitheanna || []).map((sr) => `
      <button class="ctl wide ${sr.key === showing ? 'on' : ''}" type="button" data-sraith="${esc(sr.key)}" ${busy ? 'disabled' : ''}
        title="${sr.key === showing ? 'Stop showing this sraith' : 'Show this sraith to the student'}">
        <span class="lb">${sr.key === showing ? `Stop showing ${esc(sr.title)}` : esc(sr.title)}</span>
      </button>`).join(''));
  }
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

  // the sidebar: the waiting room when free, the feedback sheet with a student
  // or while a finished sheet is open again
  if (student) review = null; // somebody is in the room: their sheet comes first
  const sheetOpen = !!student || !!review;
  $('#side-waiting').hidden = sheetOpen;
  $('#side-sheet').hidden = !sheetOpen;

  if (!sheetOpen) {
    // once the day is over there is nobody to admit: only the finished sheets
    $('#side-waiting .side-head').hidden = over;
    $('#waiting').hidden = over;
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
      </div>`).join('') || (over ? '' : `<div class="empty">Nobody is waiting.<br>${state.toCome ? `${state.toCome} still to come today. They appear here as they arrive.` : 'Everybody booked for today has been seen.'}</div>`));
    // leave the highlight on a new arrival for a moment before it settles
    for (const w of state.waiting) if (!known.has(w.id)) setTimeout(() => known.add(w.id), 1800);

    // everybody already examined: a sheet can be changed until it is emailed
    const done = state.finished || [];
    $('#finished-box').hidden = !done.length && !over;
    $('#f-count').textContent = done.length;
    $('#f-note').textContent = !done.length
      ? 'You have no finished sheets in this room. If you used a different room, go back and pick that one.'
      : done.every((d) => d.sent)
        ? 'This feedback has been emailed to the students.'
        : `Feedback is emailed to the students at ${sendsWords()}. You can change a sheet until then.`;
    setHtml($('#finished'), done.map((d) => `
      <div class="row">
        <div class="avatar">${esc(initials(d.name))}</div>
        <div class="who">
          <div class="name">${esc(d.name)}</div>
          <div class="meta">${d.total === null ? 'No marks' : `${d.total} / ${state.sheet.total}`}${d.sent ? ' · Emailed' : ''}</div>
        </div>
        ${d.sent
          ? `<a class="btn small" href="${ROOM}/report?${auth}&student=${encodeURIComponent(d.id)}&view=1" target="_blank" rel="noopener">View</a>`
          : `<button class="btn small" data-review="${esc(d.id)}" ${busy ? 'disabled' : ''}>${d.total === null ? 'Add marks' : 'Edit'}</button>`}
      </div>`).join(''));
  } else {
    sheet ||= makeSheet({
      root: $('#side-sheet'),
      sections: state.sheet.sections,
      total: state.sheet.total,
      onSave: autosave,
      onSubmit: (marks) => (review ? revise(marks) : submit(marks)),
      onSkip: () => (review ? closeReview() : skip()),
    });
    if (student) {
      const where = student.email ? `is emailed to ${student.email} at ${sendsWords()}` : 'is saved for the teacher';
      sheet.show(student, {
        canSubmit: marking || over,
        busy,
        hint: marking || over
          ? `The feedback ${where}. You can change it until then.`
          : `Everything saves as you type. End the exam, then submit. ${state.waiting.length ? `${state.waiting.length} waiting.` : ''}`,
      });
    } else {
      sheet.show(review, {
        canSubmit: true,
        busy,
        eyebrow: 'Changing a finished sheet',
        submitLabel: 'Save changes',
        skipLabel: 'Close without saving',
        hint: `Emailed to ${review.email || 'the student'} at ${sendsWords()}.`,
      });
    }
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
  if (over && student) text = `<b>The orals are finished</b>Finish ${esc(first)}'s sheet, then press Submit sheet.`;
  else if (over) text = `<b>The orals are finished</b>You can change your feedback sheets until ${esc(sendsWords())}. Then they are emailed to the students.`;
  else if (!inRoom) text = info?.reconnecting ? '<b>Reconnecting</b>Your connection dropped for a moment.' : '<b>Your room is not open</b>Open it to start admitting students.';
  else if (info.reconnecting) text = '<b>Reconnecting</b>Your connection dropped for a moment.';
  else if (marking) text = `<b>Exam finished</b>Finish ${esc(first)}'s sheet, then press Submit sheet.`;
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

/* While a student is in the room everything typed is kept as it is typed. A
   finished sheet that is open again is only saved by its button, so a half
   made change never reaches the student. */
function autosave(marks) {
  if (!review) send('marks', marks).catch(() => {});
}

async function submit(marks) {
  if (busy) return;
  busy = true;
  draw();
  try {
    const res = await send('submit', marks);
    sheet.clear();
    const total = state.sheet.sections.reduce((n, sec) => n + sec.parts.reduce((m, part) => m + (marks.scores[part.key] || 0), 0), 0);
    tellBox({
      title: 'Sheet submitted',
      lines: [
        { text: `${total} out of ${state.sheet.total}.` },
        { text: `The feedback is emailed to ${res.email || 'the student'} at ${sendsWords()}. Nothing has been sent yet.` },
        { text: 'To change it before then, press Edit beside their name under Finished.' },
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
  const yes = await confirmBox({ title: `Finish without marks for ${name}?`, text: 'No feedback is sent to them unless you add marks later, from Finished.', yes: 'Finish without marks' });
  if (yes && (await act('submit', { skip: true }))) sheet.clear();
}

/* ---- changing a finished sheet ---------------------------------------- */

$('#finished').addEventListener('click', async (ev) => {
  const button = ev.target.closest('[data-review]');
  if (!button || button.disabled || busy) return;
  busy = true;
  error.textContent = '';
  draw();
  try {
    const found = await room(`sheet?student=${encodeURIComponent(button.dataset.review)}`);
    if (found.sent) error.textContent = 'That feedback has already been emailed to the student.';
    else { sheet?.clear(); review = found; }
  } catch (e) {
    error.textContent = e.message;
  } finally {
    busy = false;
    draw();
  }
});

function closeReview() {
  review = null;
  sheet?.clear();
  draw();
}

async function revise(marks) {
  if (busy || !review) return;
  busy = true;
  draw();
  try {
    const res = await send('revise', { bookingId: review.id, ...marks });
    const name = review.name;
    review = null;
    sheet.clear();
    tellBox({
      title: 'Changes saved',
      lines: [
        { text: `${name}: ${res.total} out of ${state.sheet.total}.` },
        { text: `The feedback is emailed at ${sendsWords()}.` },
      ],
      ok: 'Done',
    });
  } catch (e) {
    sheet.showError(e.message);
  } finally {
    busy = false;
    draw();
  }
}

$('#sraith-btns').addEventListener('click', (ev) => {
  const button = ev.target.closest('[data-sraith]');
  if (!button || button.disabled) return;
  const showing = state?.me.student?.sraith || '';
  act('sraith', { key: button.dataset.sraith === showing ? '' : button.dataset.sraith });
});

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

/* The live connection. A blip mends itself. A connection the browser has
   given up on (the server answered with an error while it was restarting) is
   opened again from here, so the page never has to be reloaded by hand. */
function notWorking() {
  gate.hidden = false;
  $('#gate-title').textContent = 'This link is not working';
  $('#gate-lead').textContent = 'Your examiner link is not valid, or the rooms for this day are switched off. Go back to the shared link and pick your room again.';
  $('#gate-form').querySelectorAll('label, button, .small').forEach((el) => { el.hidden = true; });
}

let stream = null;
function follow() {
  stream?.close();
  stream = listen(`${ROOM}/events?${auth}`, (s) => {
    const first = !state;
    state = s;
    setConn(true);
    over = !!s.over;
    if (first) {
      for (const w of s.waiting) known.add(w.id); // only people who arrive from now on are "new"
      if (over) {
        // The day has passed. There is nobody to examine, so no camera is asked for.
        gate.hidden = true;
        document.body.classList.add('over');
      } else {
        $('#gate-name').value = s.me.name || '';
        $('#gate-title').textContent = 'Open your room';
        gate.hidden = false;
        $('#gate-name').focus();
      }
    }
    draw();
  }, async (closed) => {
    setConn(false);
    if (!closed) return;
    // Is it the link, or only the moment? Ask once, plainly.
    const gone = await room('hello').then(() => false, (e) => e.status === 404);
    if (gone) { if (!state) notWorking(); return; }
    setTimeout(follow, 2000);
  });
}
follow();
