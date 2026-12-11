/* The teacher's view of a mock oral day held in the portal: switching rooms
   on, the examiners and their links, and everything that is happening. */

import { $, api, esc, setHtml, listen, since, stopwatch, initials, copyText, confirmBox } from '/oral/common.js';

const dayId = location.pathname.split('/').filter(Boolean)[2] || '';
const BASE = `/api/mock-oral/admin/rooms/${dayId}`;
const error = $('#error');
let state = null;
let busy = false;

const day = (date) => new Intl.DateTimeFormat('en-IE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  .format(new Date(`${date}T12:00:00Z`)).replace(',', '');

/* One thing at a time, with the server's own words if it says no. What comes
   back, where it is the state of the day, is drawn straight away. */
async function act(fn) {
  if (busy) return null;
  busy = true;
  error.textContent = '';
  try {
    const result = await fn();
    if (result?.role === 'admin') state = result;
    return result;
  } catch (e) {
    error.textContent = e.message;
    return null;
  } finally {
    busy = false;
    draw();
  }
}

function roomStatus(r) {
  if (r.student?.status === 'marking') return `<span class="pill amber"><span class="dot busy"></span>Marking ${esc(r.student.name)}</span>`;
  if (r.student) return `<span class="pill amber"><span class="dot busy"></span>With ${esc(r.student.name)} · ${stopwatch(r.student.admittedAt)}</span>`;
  if (r.online) return '<span class="pill green"><span class="dot on"></span>Ready</span>';
  return '<span class="pill"><span class="dot"></span>Not here yet</span>';
}

const editing = () => document.activeElement?.closest?.('#examiners .input');

const sendsWords = () => `4pm on ${new Intl.DateTimeFormat('en-IE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Dublin' }).format(new Date(state.sendsAt)).replace(',', '')}`;

function draw() {
  if (!state) return;
  document.title = `${state.title} rooms | Gaeilgeoir Guides`;
  $('#title').textContent = `${state.title}: rooms`;
  $('#sub').textContent = day(state.date);

  $('#on-title').textContent = state.roomsOn ? 'Rooms are on for this day' : "Hold this day's orals in the portal";
  $('#on-text').textContent = state.roomsOn
    ? 'Students join from their own link and wait in the waiting room. Examiners bring them in and fill in their feedback sheet. Every sheet is emailed to its student at 4pm on the Monday after, by itself.'
    : 'Students join from their own link, wait in a waiting room, and each examiner brings them in. No Zoom links needed.';
  const button = $('#on-btn');
  button.textContent = state.roomsOn ? 'Switch rooms off' : 'Switch rooms on';
  button.className = state.roomsOn ? 'btn' : 'btn primary';
  button.disabled = busy || (!state.roomsOn && !state.videoReady);
  $('#video-note').hidden = state.videoReady;
  $('#when-on').hidden = !state.roomsOn;
  if (!state.roomsOn) return;

  $('#ex-count').textContent = state.rooms.length;
  // Not redrawn while a name or an email is being typed into it.
  if (!editing()) {
    setHtml($('#examiners'), state.rooms.map((r) => `
      <div class="ex-row" data-number="${r.number}">
        <div class="avatar">${r.number}</div>
        <input class="input" data-name value="${esc(r.name)}" placeholder="Examiner ${r.number}'s name" maxlength="80" aria-label="Name of examiner ${r.number}">
        <input class="input" data-email type="email" value="${esc(r.email)}" placeholder="Email address" maxlength="200" aria-label="Email of examiner ${r.number}">
        <button class="btn small" data-save>Save</button>
        <div class="tools">
          ${roomStatus(r)}
          <span class="muted small">${r.examined} examined${r.invitedAt ? ` · invited ${since(r.invitedAt)} ago` : ''}</span>
          <span class="spacer"></span>
          <button class="btn small" data-copy="${esc(r.link)}">Copy link</button>
          <button class="btn small" data-invite ${r.email ? '' : 'disabled title="Add their email first"'}>${r.invitedAt ? 'Send again' : 'Send invite'}</button>
        </div>
      </div>`).join(''));
  }
  const withEmail = state.rooms.filter((r) => r.email).length;
  $('#invite-all').disabled = busy || !withEmail;

  $('#w-count').textContent = state.waiting.length;
  setHtml($('#waiting'), state.waiting.map((w) => `
    <div class="row ${w.online ? '' : 'lost'}">
      <div class="avatar">${esc(initials(w.name))}</div>
      <div class="who">
        <div class="name">${esc(w.name)}</div>
        <div class="meta">${esc(w.start)} · Examiner ${w.bookedWith} · ${w.online ? `here ${since(w.arrivedAt)}` : 'connection lost'}</div>
      </div>
    </div>`).join('') || '<div class="empty">Nobody is waiting.</div>');

  $('#n-count').textContent = state.notArrived.length;
  setHtml($('#not-arrived'), state.notArrived.map((n) => `
    <div class="row lost">
      <div class="avatar">${esc(initials(n.name))}</div>
      <div class="who"><div class="name">${esc(n.name)}</div><div class="meta">${esc(n.start)} · Examiner ${n.bookedWith}</div></div>
    </div>`).join('') || '<div class="empty">Everybody still to be seen is here.</div>');

  $('#d-count').textContent = state.done.length;
  // the exit survey: how many answered, and what they said about it being helpful
  const answered = state.done.filter((d) => d.survey);
  const sum = $('#survey-sum');
  sum.hidden = !answered.length;
  if (answered.length) {
    const yes = answered.filter((d) => d.survey.helpful === 'yes').length;
    const no = answered.filter((d) => d.survey.helpful === 'no').length;
    setHtml(sum, `Exit survey: ${answered.length} of ${state.done.length} answered. Helpful: ${yes} yes, ${no} no. <a href="${BASE}/survey.csv" download>Download the answers</a>`);
  }
  setHtml($('#done'), state.done.map((d) => {
    const marked = d.total !== null;
    const mail = !marked ? '' : d.emailed ? ' · Emailed' : d.stuck ? ` · <b class="warn">${esc(d.stuck)}</b>` : ` · Emails itself at ${sendsWords()}`;
    return `
    <div class="row">
      <div class="avatar">${esc(initials(d.name))}</div>
      <div class="who">
        <div class="name">${esc(d.name)}</div>
        <div class="meta">${esc(d.examiner)}${d.minutes ? ` · ${d.minutes} min` : ''}${mail}</div>
        ${d.survey ? `<details class="survey-a"><summary>Exit survey${d.survey.questions ? ' · has a question' : ''}</summary>
          ${[['Proud of', d.survey.proud], ['Learned', d.survey.learned], ['Helpful', d.survey.helpful === 'yes' ? 'Yes' : d.survey.helpful === 'no' ? 'No' : ''], ['Questions', d.survey.questions]]
    .filter(([, v]) => v).map(([k, v]) => `<div><b>${k}:</b> ${esc(v)}</div>`).join('')}</details>` : ''}
      </div>
      ${marked ? `<span class="pill green">${d.total} / ${state.sheet.total}</span>
      <a class="btn small" href="${BASE}/report/${d.id}" download>PDF</a>
      <button class="btn small" data-resend="${d.id}">${d.emailed ? 'Email again' : 'Email now'}</button>` : '<span class="pill">No marks</span>'}
    </div>`;
  }).join('') || '<div class="empty">Nobody has finished yet.</div>');
}

$('#on-btn').addEventListener('click', async () => {
  const on = !state.roomsOn;
  if (!on) {
    const yes = await confirmBox({ title: 'Switch rooms off?', text: 'Student and examiner links stop working until you switch rooms on again. Marks already submitted are kept.', yes: 'Switch off', danger: true });
    if (!yes) return;
  }
  act(() => api(`${BASE}/on`, { method: 'POST', body: { on } }));
});

const saveRow = (row) => api(`${BASE}/examiners/${row.dataset.number}`, {
  method: 'PUT',
  body: { name: row.querySelector('[data-name]').value.trim(), email: row.querySelector('[data-email]').value.trim() },
});

$('#examiners').addEventListener('click', async (ev) => {
  const row = ev.target.closest('.ex-row');
  if (!row) return;
  const copy = ev.target.closest('[data-copy]');
  if (copy) return copyText(copy.dataset.copy, copy);
  if (ev.target.closest('[data-save]')) {
    const button = ev.target.closest('[data-save]');
    document.activeElement?.blur();
    if (await act(() => saveRow(row))) { button.textContent = 'Saved'; setTimeout(() => { button.textContent = 'Save'; }, 1400); }
  }
  if (ev.target.closest('[data-invite]')) {
    const number = Number(row.dataset.number);
    const result = await act(() => api(`${BASE}/invite`, { method: 'POST', body: { number } }));
    if (result) $('#invite-note').textContent = result.sent ? `Invitation sent to examiner ${number}.` : 'That invitation could not be sent.';
  }
});

// Pressing Enter in a name or an email saves that examiner.
$('#examiners').addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' || !ev.target.closest('.input')) return;
  ev.preventDefault();
  const row = ev.target.closest('.ex-row');
  ev.target.blur();
  act(() => saveRow(row));
});

$('#invite-all').addEventListener('click', async () => {
  const result = await act(() => api(`${BASE}/invite`, { method: 'POST', body: {} }));
  if (!result) return;
  const parts = [`${result.sent} sent`];
  if (result.withoutEmail) parts.push(`${result.withoutEmail} with no email yet`);
  if (result.failed) parts.push(`${result.failed} could not be sent`);
  $('#invite-note').textContent = `${parts.join(', ')}.`;
});

$('#email-students').addEventListener('click', async () => {
  const yes = await confirmBox({ title: 'Email every student their link?', text: 'Everyone booked on this day is sent their time, their examiner and their own link to join.', yes: 'Send emails' });
  if (!yes) return;
  const result = await act(() => api(`/api/mock-oral/admin/days/${dayId}/email-details`, { method: 'POST', body: {} }));
  if (result) $('#students-note').textContent = `${result.emailed} of ${result.students} sent.`;
});

$('#walk-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const name = $('#walk-name').value.trim();
  const email = $('#walk-email').value.trim();
  const result = await act(() => api(`${BASE}/walk-in`, { method: 'POST', body: { name, email } }));
  if (!result) return;
  state = result;
  $('#walk-name').value = '';
  $('#walk-email').value = '';
  $('#walk-link').textContent = result.added.link;
  $('#walk-result').hidden = false;
  $('#walk-note').hidden = false;
  $('#walk-note').textContent = `${result.added.name} is added for ${result.added.start} with Examiner ${result.added.examiner}. Send them this link, or open it on their device.`;
  draw();
});
$('#walk-copy').addEventListener('click', (ev) => copyText($('#walk-link').textContent, ev.currentTarget));

$('#done').addEventListener('click', async (ev) => {
  const button = ev.target.closest('[data-resend]');
  if (!button) return;
  const result = await act(() => api(`${BASE}/report/${button.dataset.resend}/email`, { method: 'POST', body: {} }));
  if (result && !result.emailed) error.textContent = 'That report could not be emailed. Check the student has an email address.';
});

$('#join-link').textContent = `${location.origin}/mock-oral/join`;
$('#join-copy').addEventListener('click', (ev) => copyText($('#join-link').textContent, ev.currentTarget));

/* Asked once when the page opens: is the video service answering? */
api('/api/mock-oral/admin/rooms/video-check').then((check) => {
  const pill = $('#video-check');
  pill.hidden = false;
  pill.className = `pill ${check.ok ? 'green' : 'red'}`;
  pill.textContent = check.ok ? 'Video is working' : 'Video is not working';
  if (!check.ok) error.textContent = `The video service is not answering: ${check.error}`;
}).catch(() => {});

try {
  state = await api(BASE);
  draw();
  // Opened again by itself if the browser gives up on it (the server restarting).
  let stream = null;
  const follow = () => {
    stream?.close();
    stream = listen(`${BASE}/events`, (s) => { state = s; draw(); }, (closed) => { if (closed) setTimeout(follow, 3000); });
  };
  follow();
  setInterval(draw, 1000); // keeps the timers moving
} catch (e) {
  error.textContent = e.status === 401 || e.status === 403 ? 'Sign in to the portal as an administrator to see this page.' : e.message;
}
