/* Ciorcal cainte: the teacher's dashboard.
   Three screens in one page: the list, setting one up, and watching one. */

import { $, esc, api, clock, copyText, confirmBox } from '/oral/common.js';

const API = '/api/ciorcal/admin';
// Drawn inside the teacher console, the hub's own bar stands in for this page's.
if (new URLSearchParams(location.search).get('embed')) document.documentElement.classList.add('embed');
const GAP_SECONDS = 12; // the pause between chats, as in src/ciorcalgroups.js

const views = ['list', 'edit', 'live'];
function show(name) {
  for (const v of views) $(`#view-${v}`).hidden = v !== name;
  $('#error').textContent = '';
  scrollTo(0, 0);
}
const oops = (error) => { $('#error').textContent = error.message; };

const mmss = (ms) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};
const length = (seconds) => {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return m ? `${m} min${s ? ` ${s} s` : ''}` : `${s} s`;
};
const irish = (ms, options) => new Date(ms).toLocaleString('en-IE', { timeZone: 'Europe/Dublin', ...options }).replace(/\s?([ap])\.?m\.?/i, '$1m');
const dayAndTime = (ms) => irish(ms, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
const timeOnly = (ms) => irish(ms, { hour: 'numeric', minute: '2-digit', hour12: true });

const PHASES = { lobby: 'Waiting room', intro: 'Opening video', talk: 'Chat', wrap: 'Chat', gap: 'Changing partners', outro: 'Closing video', survey: 'Finished' };
const phaseName = (step, rounds) => (step.phase === 'talk' || step.phase === 'wrap' ? `Chat ${step.round} of ${rounds}` : PHASES[step.phase]);

/* ------------------------------------------------------------- the list */

let listing = null;

async function loadList() {
  listing = await api(`${API}/sessions`);
  clock.offset = listing.now - Date.now();
  $('#link').textContent = listing.link;
  const pill = $('#video-pill');
  pill.className = `pill ${listing.videoReady ? 'green' : 'red'}`;
  pill.textContent = listing.videoReady ? 'Video is working' : 'Video is not set up';
  $('#sessions').innerHTML = listing.sessions.length ? listing.sessions.map((s) => {
    const on = s.step.phase !== 'lobby' && s.step.phase !== 'survey';
    const status = on ? `<span class="pill green"><span class="dot on"></span>On now: ${esc(phaseName(s.step, s.rounds))}</span>`
      : s.step.phase === 'lobby' ? '<span class="pill amber">Coming up</span>' : '<span class="pill">Finished</span>';
    return `
      <div class="cc-session" data-id="${s.id}">
        <div class="who">
          <div class="name">${esc(s.title)} ${status}</div>
          <div class="meta">${esc(dayAndTime(s.startsAt))} · ${s.rounds} ${s.rounds === 1 ? 'chat' : 'chats'} of ${esc(length(s.roundSeconds))} · ${s.people} joined${s.surveys ? ` · ${s.surveys} survey ${s.surveys === 1 ? 'answer' : 'answers'}` : ''}</div>
        </div>
        <div class="acts">
          <button class="btn small" data-act="live">${s.step.phase === 'survey' ? 'Results' : 'Watch'}</button>
          ${s.step.phase === 'survey' && s.people ? `<a class="btn small" href="${API}/sessions/${s.id}/summary.pdf" download>Summary PDF</a>` : ''}
          <button class="btn small" data-act="edit">Edit</button>
          <button class="btn small" data-act="test">Test run</button>
          <button class="btn small" data-act="delete">Delete</button>
        </div>
      </div>`;
  }).join('') : '<p class="empty">None yet. Press New ciorcal cainte to set one up.</p>';
}

$('#link-copy').addEventListener('click', (ev) => copyText(listing.link, ev.currentTarget));
$('#new').addEventListener('click', () => openEditor(null));

$('#sessions').addEventListener('click', async (ev) => {
  const button = ev.target.closest('button[data-act]');
  if (!button) return;
  const id = button.closest('[data-id]').dataset.id;
  const session = listing.sessions.find((s) => s.id === id);
  const act = button.dataset.act;
  try {
    if (act === 'live') return openLive(id);
    if (act === 'edit') return openEditor(session);
    if (act === 'test') {
      const yes = await confirmBox({
        title: 'Start a test run?',
        text: 'This makes a copy that starts in two minutes, so you can go through the whole thing yourself. The shared link opens the test until it is over. Delete it afterwards.',
        yes: 'Start in 2 minutes',
      });
      if (!yes) return;
      const made = await api(`${API}/sessions/${id}/copy`, { method: 'POST', body: { minutes: 2 } });
      return openLive(made.id);
    }
    if (act === 'delete') {
      const yes = await confirmBox({
        title: `Delete ${session.title}?`,
        text: session.people ? `${session.people} people joined it. Their survey answers go with it.` : 'It will be gone for good.',
        yes: 'Delete', danger: true,
      });
      if (!yes) return;
      await api(`${API}/sessions/${id}`, { method: 'DELETE' });
      await loadList();
    }
  } catch (error) { oops(error); }
});

/* ------------------------------------------------------- setting one up */

const draft = { id: null, intro: {}, outro: {}, questions: [[]], tab: 0 };

function openEditor(session) {
  draft.id = session?.id || null;
  draft.intro = { ...(session?.introClip || {}) };
  draft.outro = { ...(session?.outroClip || {}) };
  draft.questions = JSON.parse(JSON.stringify(session?.questions?.length ? session.questions : [[]]));
  draft.tab = 0;
  $('#edit-title').textContent = session ? 'Edit ciorcal cainte' : 'New ciorcal cainte';
  $('#f-title').value = session?.title || '';
  $('#f-starts').value = session?.startsLocal || '';
  $('#f-rounds').value = session?.rounds || 3;
  $('#f-minutes').value = session?.roundMinutes || 8;
  $('#f-wrap').value = session?.wrapSeconds ?? 30;
  $('#edit-error').textContent = '';
  paintClip('intro');
  paintClip('outro');
  paintQuestions();
  paintRuns();
  show('edit');
}

const roundsNow = () => Math.min(12, Math.max(1, Math.round(Number($('#f-rounds').value) || 1)));

/* When it will be over, so the evening can be planned at a glance. */
function paintRuns() {
  const rounds = roundsNow();
  const chat = (Number($('#f-minutes').value) || 0) * 60;
  const wrap = Number($('#f-wrap').value) || 0;
  const total = (draft.intro.seconds || 0) + rounds * (chat + wrap + GAP_SECONDS) + (draft.outro.seconds || 0);
  const starts = $('#f-starts').value;
  $('#runs').textContent = `The whole thing runs for about ${length(total)}${starts ? `, starting at ${starts.slice(11)} Irish time` : ''}: `
    + `${draft.intro.seconds ? `opening video ${length(draft.intro.seconds)}, ` : ''}${rounds} ${rounds === 1 ? 'chat' : 'chats'} of ${length(chat)}`
    + `${draft.outro.seconds ? `, closing video ${length(draft.outro.seconds)}` : ''}, then the survey.`;
}
for (const id of ['#f-starts', '#f-rounds', '#f-minutes', '#f-wrap']) {
  $(id).addEventListener('input', () => { paintRuns(); if (id === '#f-rounds') paintQuestions(); });
}

/* ---- the two videos ---- */

function paintClip(which, progress = null) {
  const clip = draft[which];
  const box = $(`#clip-${which}`);
  if (progress !== null) {
    box.innerHTML = `<div class="what">Uploading ${esc(progress.name)} (${Math.round(progress.done * 100)}%)</div><progress max="1" value="${progress.done}"></progress>`;
    return;
  }
  box.innerHTML = clip.src
    ? `<div class="what"><b>${esc(clip.name || 'Video')}</b> · ${esc(length(clip.seconds))}</div>
       <a class="btn small" href="${esc(clip.src)}" target="_blank" rel="noopener">Play</a>
       <button class="btn small" type="button" data-clip="remove">Remove</button>`
    : `<div class="what muted">No video</div>
       <button class="btn small" type="button" data-clip="upload">Upload a video</button>
       <button class="btn small" type="button" data-clip="link">Paste a link</button>`;
}

/* How long a video runs, read by the browser from the file or link itself. */
function secondsOf(src) {
  return new Promise((resolve, reject) => {
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => (Number.isFinite(probe.duration) && probe.duration > 0
      ? resolve(Math.ceil(probe.duration)) : reject(new Error('The length of that video could not be read.')));
    probe.onerror = () => reject(new Error('That could not be read as a video. Use an MP4 file.'));
    probe.src = src;
  });
}

const PIECE = 8 * 1024 * 1024;
async function upload(which, file) {
  const local = URL.createObjectURL(file);
  let seconds;
  try { seconds = await secondsOf(local); } finally { URL.revokeObjectURL(local); }
  paintClip(which, { name: file.name, done: 0 });
  const started = await api(`${API}/video`, { method: 'POST', body: { name: file.name } });
  for (let offset = 0; offset < file.size;) {
    let sent = null;
    // A piece that fails is sent again; the server only adds one that starts where the file stops.
    for (let attempt = 0; attempt < 5 && !sent; attempt += 1) {
      try {
        const res = await fetch(`${API}/video/${started.file}?offset=${offset}`, {
          method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: file.slice(offset, offset + PIECE),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) sent = data;
        else if (res.status < 500) throw Object.assign(new Error(data.error || 'The upload was refused.'), { final: true });
      } catch (error) {
        if (error.final) throw error;
      }
      if (!sent) await new Promise((resolve) => setTimeout(resolve, 2000));
    }
    if (!sent) throw new Error('The upload kept failing. Check your connection and try again.');
    offset = sent.size;
    paintClip(which, { name: file.name, done: Math.min(1, offset / file.size) });
  }
  draft[which] = { src: started.src, seconds, name: file.name };
}

let pickingFor = '';
$('#view-edit').addEventListener('click', async (ev) => {
  const button = ev.target.closest('button[data-clip]');
  if (!button) return;
  const which = button.closest('.cc-clip').id.replace('clip-', '');
  const act = button.dataset.clip;
  $('#edit-error').textContent = '';
  if (act === 'remove') { draft[which] = {}; paintClip(which); paintRuns(); return; }
  if (act === 'upload') { pickingFor = which; $('#file').value = ''; $('#file').click(); return; }
  if (act === 'link') {
    $(`#clip-${which}`).innerHTML = `
      <input class="input" style="flex:1;min-width:220px;height:40px;font-size:14px" placeholder="https://... a link straight to the MP4 file" aria-label="Link to the video file">
      <button class="btn small primary" type="button" data-clip="use">Use this link</button>
      <button class="btn small" type="button" data-clip="back">Cancel</button>`;
    $(`#clip-${which} input`).focus();
    return;
  }
  if (act === 'back') { paintClip(which); return; }
  if (act === 'use') {
    const src = $(`#clip-${which} input`).value.trim();
    if (!src) return;
    button.disabled = true;
    try {
      if (!/^https:\/\//i.test(src)) throw new Error('The link must start with https://');
      const seconds = await secondsOf(src);
      draft[which] = { src, seconds, name: decodeURIComponent(src.split('/').pop().split('?')[0]) || 'Video' };
    } catch (error) { $('#edit-error').textContent = error.message; }
    paintClip(which);
    paintRuns();
  }
});

$('#file').addEventListener('change', async () => {
  const file = $('#file').files[0];
  const which = pickingFor;
  if (!file || !which) return;
  $('#edit-save').disabled = true;
  try {
    await upload(which, file);
  } catch (error) {
    $('#edit-error').textContent = error.message;
  }
  $('#edit-save').disabled = false;
  paintClip(which);
  paintRuns();
});

/* ---- the questions ---- */

function readQuestions() {
  const list = [...document.querySelectorAll('#q-list .cc-qedit')].map((box) => ({
    q: box.querySelector('input[data-f="q"]').value.trim(),
    head: box.querySelector('input[data-f="head"]').value.trim(),
    lines: box.querySelector('textarea').value.split('\n').map((line) => line.trim()).filter(Boolean),
  }));
  if ($('#q-list').dataset.tab !== undefined) draft.questions[Number($('#q-list').dataset.tab)] = list;
}

function paintQuestions() {
  const rounds = roundsNow();
  while (draft.questions.length < rounds) draft.questions.push([]);
  if (draft.tab >= rounds) draft.tab = rounds - 1;
  $('#q-tabs').innerHTML = Array.from({ length: rounds }, (_, i) => `<button type="button" class="${i === draft.tab ? 'on' : ''}" data-tab="${i}">Chat ${i + 1}</button>`).join('');
  const list = draft.questions[draft.tab] || [];
  $('#q-list').dataset.tab = String(draft.tab);
  $('#q-list').innerHTML = list.length ? list.map((entry) => `
    <div class="cc-qedit">
      <input class="input cc-head" data-f="head" maxlength="80" placeholder="Sub heading above this question (optional), e.g. Na bunrudaí" value="${esc(entry.head || '')}">
      <input class="input" data-f="q" maxlength="300" placeholder="The question, e.g. Cad a rinne tú ag an deireadh seachtaine?" value="${esc(entry.q)}">
      <button class="btn small" type="button" data-q="remove" style="height:48px">Remove</button>
      <textarea class="input" rows="3" placeholder="Helper sentences, one per line. e.g. Chuaigh mé go dtí... (I went to...)">${esc((entry.lines || []).join('\n'))}</textarea>
    </div>`).join('') : '<p class="empty">No questions for this chat yet.</p>';
  $('#q-copy').hidden = rounds < 2;
}

$('#q-tabs').addEventListener('click', (ev) => {
  const button = ev.target.closest('button[data-tab]');
  if (!button) return;
  readQuestions();
  draft.tab = Number(button.dataset.tab);
  paintQuestions();
});
$('#q-add').addEventListener('click', () => {
  readQuestions();
  draft.questions[draft.tab].push({ q: '', lines: [] });
  paintQuestions();
  [...document.querySelectorAll('#q-list input')].pop()?.focus();
});
$('#q-list').addEventListener('click', (ev) => {
  const button = ev.target.closest('button[data-q="remove"]');
  if (!button) return;
  readQuestions();
  const index = [...document.querySelectorAll('#q-list .cc-qedit')].indexOf(button.closest('.cc-qedit'));
  draft.questions[draft.tab].splice(index, 1);
  paintQuestions();
});
$('#q-copy').addEventListener('click', (ev) => {
  readQuestions();
  const from = draft.questions[draft.tab];
  draft.questions = draft.questions.map(() => JSON.parse(JSON.stringify(from)));
  const button = ev.currentTarget;
  button.textContent = 'Copied to every chat';
  setTimeout(() => { button.textContent = 'Use these for every chat'; }, 1600);
});

$('#edit-cancel').addEventListener('click', () => { show('list'); loadList().catch(oops); });

$('#view-edit').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  readQuestions();
  const body = {
    title: $('#f-title').value,
    startsLocal: $('#f-starts').value,
    rounds: roundsNow(),
    roundMinutes: Number($('#f-minutes').value),
    wrapSeconds: Number($('#f-wrap').value),
    intro: draft.intro,
    outro: draft.outro,
    questions: draft.questions.slice(0, roundsNow()),
  };
  const button = $('#edit-save');
  button.disabled = true;
  $('#edit-error').textContent = '';
  try {
    if (draft.id) await api(`${API}/sessions/${draft.id}`, { method: 'PUT', body });
    else await api(`${API}/sessions`, { method: 'POST', body });
    show('list');
    await loadList();
  } catch (error) {
    $('#edit-error').textContent = error.message;
    scrollTo(0, 0);
  } finally {
    button.disabled = false;
  }
});

/* ----------------------------------------------------------- watching one */

let stream = null;
let live = null;
let ticker = 0;

function paintLive() {
  if (!live) return;
  const { session } = live;
  const now = clock.now();
  const step = now < session.startsAt ? { phase: 'lobby', to: session.startsAt }
    : session.steps.find((entry) => now < entry.to) || { phase: 'survey' };
  $('#live-title').textContent = session.title;
  $('#live-when').textContent = `${dayAndTime(session.startsAt)} to ${timeOnly(session.endsAt)}, Irish time`;
  $('#st-phase').textContent = phaseName(step, session.rounds);
  $('#st-phase-sub').textContent = step.phase === 'lobby' ? `starts in ${step.to - now > 36 * 3600 * 1000 ? `${Math.round((step.to - now) / 86400000)} days` : mmss(step.to - now)}`
    : step.phase === 'survey' ? 'the survey is open' : step.phase === 'wrap' ? `time is up, moving on in ${mmss(step.to - now)}` : `${mmss(step.to - now)} left`;
  $('#st-here').textContent = live.people.filter((p) => p.online).length;
  $('#st-ready').textContent = live.people.filter((p) => p.online && p.ready).length;
  $('#st-joined').textContent = live.people.length;

  const reports = live.reports || [];
  $('#live-reports-card').hidden = !reports.length;
  $('#live-reports').innerHTML = reports.length ? `
    <tr><th>Reported</th><th>By</th><th>When</th><th>Why</th></tr>
    ${reports.map((r) => `<tr><td><b>${esc(r.about)}</b></td><td>${esc(r.by)}</td><td>${esc(new Date(r.at).toLocaleTimeString('en-IE', { hour: 'numeric', minute: '2-digit', timeZone: 'Europe/Dublin' }))}${r.round ? `, chat ${r.round}` : ''}</td><td>${esc(r.reason)}</td></tr>`).join('')}` : '';

  $('#live-groups-card').hidden = !live.groups.length;
  $('#live-groups').innerHTML = live.groups.map((names, i) => `
    <div class="cc-group"><b>${names.length === 1 ? 'Waiting for a partner' : `Group ${i + 1}`}</b>${names.map(esc).join('<br>')}</div>`).join('');

  $('#live-people').innerHTML = live.people.length ? `
    <tr><th>Name</th><th>Email</th><th>Here</th><th>Camera and mic</th><th>Chats</th></tr>
    ${live.people.map((p) => `<tr>
      <td><b>${esc(p.name)}</b></td><td>${esc(p.email)}</td>
      <td>${p.online ? '<span class="pill green">Here</span>' : '<span class="pill">Not here</span>'}</td>
      <td>${p.online ? (p.ready ? '<span class="pill green">Working</span>' : '<span class="pill red">Not working</span>') : ''}</td>
      <td>${p.chats}</td></tr>`).join('')}` : '<tr><td class="empty">Nobody has joined yet.</td></tr>';

  const answered = live.people.filter((p) => p.survey);
  $('#live-csv').hidden = !answered.length;
  $('#live-survey').innerHTML = answered.length ? `
    <tr><th>Name</th><th>Best part</th><th>Picked up</th><th>Again?</th><th>Could be better</th></tr>
    ${answered.map((p) => `<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.survey.best)}</td><td>${esc(p.survey.learned)}</td><td>${esc(p.survey.again)}</td><td>${esc(p.survey.better)}</td></tr>`).join('')}`
    : '<tr><td class="empty">No answers yet. The survey shows after the closing video.</td></tr>';
}

async function openLive(id) {
  closeLive();
  live = await api(`${API}/sessions/${id}`);
  clock.offset = live.now - Date.now();
  $('#live-csv').href = `${API}/sessions/${id}/survey.csv`;
  $('#live-pdf').href = `${API}/sessions/${id}/summary.pdf`;
  show('live');
  paintLive();
  stream = new EventSource(`${API}/sessions/${id}/events`);
  stream.onmessage = (ev) => {
    live = JSON.parse(ev.data);
    clock.offset = live.now - Date.now();
    paintLive();
  };
  ticker = setInterval(paintLive, 500);
}

function closeLive() {
  stream?.close();
  stream = null;
  clearInterval(ticker);
  live = null;
}

$('#live-back').addEventListener('click', () => { closeLive(); show('list'); loadList().catch(oops); });
$('#live-edit').addEventListener('click', () => {
  const session = live.session;
  closeLive();
  openEditor(session);
});

loadList().catch(oops);
