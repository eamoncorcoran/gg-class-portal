/* The shared link: one page for a whole mock oral day.
   It asks whether you are a student or an examiner, and sends each on to the
   page they would have reached from their own private link. */

import { $, api, esc } from '/oral/common.js';

const JOIN = '/api/mock-oral/public/join';
const views = ['who', 'student', 'examiner', 'rooms', 'closed'];
function show(name) {
  for (const v of views) $(`#view-${v}`).hidden = v !== name;
  $(`#view-${name}`).querySelector('input')?.focus();
}

let info = null;
let code = '';

/* A button that is busy says so and cannot be pressed twice. */
async function busy(button, label, work) {
  const was = button.textContent;
  button.disabled = true;
  button.textContent = label;
  try { return await work(); } finally { button.disabled = false; button.textContent = was; }
}

const problem = (e) => (e.status ? e.message : 'Could not connect. Check your internet connection and try again.');

/* ---- students -------------------------------------------------------- */

$('#pick-student').addEventListener('click', () => show('student'));

$('#student-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const error = $('#student-error');
  const name = $('#student-name').value.trim();
  const email = $('#student-email').value.trim();
  error.textContent = '';
  if (!/\S\s+\S/.test(name)) { error.textContent = 'Enter your full name: first name and surname.'; return; }
  if (!/^\S+@\S+\.\S+$/.test(email)) { error.textContent = 'Check your email address.'; return; }
  try {
    const joined = await busy($('#student-go'), 'Joining', () => api(`${JOIN}/student`, { method: 'POST', body: { name, email } }));
    // The waiting room page goes straight in, as it does after a reload.
    try { sessionStorage.setItem(`oral:joined:b=${encodeURIComponent(joined.token)}`, '1'); } catch { /* private window */ }
    location.assign(joined.link);
  } catch (e) {
    error.textContent = problem(e);
  }
});

/* ---- examiners ------------------------------------------------------- */

function toExaminer() {
  $('#code-error').textContent = info?.examinerCode === false
    ? 'The examiners\' code is not set up yet. Use the link in your invitation email.' : '';
  show('examiner');
}
$('#pick-examiner').addEventListener('click', toExaminer);
$('#closed-examiner').addEventListener('click', toExaminer);

function drawRooms(day) {
  $('#rooms-lead').textContent = day.isToday
    ? `${day.label}, today. Pick the room you are examining in.`
    : day.review
      ? `${day.label}, ${day.when}. Pick the room you examined in to change your feedback sheets. They are emailed to the students at ${day.review}.`
      : `${day.label} is on ${day.when}. You can open your room now to try your camera and microphone.`;
  $('#rooms').innerHTML = day.rooms.map((r) => `
    <button class="btn big" type="button" data-room="${r.number}" ${r.inUse ? 'disabled' : ''}>
      <span>Room ${r.number}${r.name ? `: ${esc(r.name)}` : ''}</span>
      ${r.inUse ? '<span class="pill">Open now</span>' : ''}
    </button>`).join('');
}

async function loadRooms() {
  drawRooms(await api(`${JOIN}/examiner`, { method: 'POST', body: { code } }));
}

$('#code-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const error = $('#code-error');
  error.textContent = '';
  code = $('#code').value.trim();
  if (!code) { error.textContent = 'Enter the examiners\' code.'; return; }
  try {
    await busy($('#code-go'), 'Checking', loadRooms);
    $('#rooms-error').textContent = '';
    show('rooms');
  } catch (e) {
    error.textContent = problem(e);
  }
});

$('#rooms').addEventListener('click', async (ev) => {
  const button = ev.target.closest('[data-room]');
  if (!button || button.disabled) return;
  const error = $('#rooms-error');
  error.textContent = '';
  try {
    const joined = await api(`${JOIN}/examiner/room`, { method: 'POST', body: { code, number: Number(button.dataset.room) } });
    location.assign(joined.link);
  } catch (e) {
    error.textContent = problem(e);
    // Somebody else took it: show the rooms as they are now.
    if (e.status === 409) loadRooms().catch(() => {});
  }
});

/* ---- start ----------------------------------------------------------- */

for (const back of document.querySelectorAll('[data-back]')) back.addEventListener('click', () => start());

async function start() {
  try {
    info = await api(JOIN);
  } catch {
    $('#closed-title').textContent = 'Could not connect';
    $('#closed-text').textContent = 'Check your internet connection and reload this page.';
    $('#closed-examiner').hidden = true;
    return show('closed');
  }
  if (info.today) {
    $('#title').textContent = info.today.label;
    $('#sub').hidden = false;
    $('#sub').textContent = info.today.when;
    document.title = `${info.today.label} | Gaeilgeoir Guides`;
    return show('who');
  }
  $('#closed-title').textContent = 'There are no mock orals today';
  $('#closed-text').textContent = info.review
    ? `Students: your feedback from ${info.review.label} is emailed to you at ${info.review.until}. Examiners: you can change your feedback sheets until then.`
    : info.next
      ? `${info.next.label} is on ${info.next.when}. Come back to this page on the day, a few minutes before your time.`
      : 'Check your email for the date of your mock oral.';
  // Before the day an examiner can open their room to try a camera, and the
  // morning after they can come back to change a sheet.
  $('#closed-examiner').hidden = !info.next && !info.review;
  show('closed');
}

start();
