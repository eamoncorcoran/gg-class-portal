/* The student's page: who you are, waiting room, exam, finished.
   The server decides which of those the student is in; this page follows it. */

import { $, ROOM, auth, room, listen, icon } from '/oral/common.js';
import { startCall } from '/oral/call.js';
import { makeChat } from '/oral/chat.js';

const views = ['hello', 'waiting', 'exam', 'done', 'left'];
function show(name) {
  for (const v of views) $(`#view-${v}`).hidden = v !== name;
  if (name === 'waiting') startQuestions(); else stopQuestions();
  // the exam fills the whole window, like a call; everything else is a simple page
  document.body.className = name === 'exam' ? 'call-page student' : '';
  $('#live').hidden = name !== 'exam';
}

/* Once a student has pressed Join, a reload brings them straight back in. */
const STORE = `oral:joined:${auth}`;
const remembered = () => { try { return sessionStorage.getItem(STORE) === '1'; } catch { return false; } };
const remember = (on) => { try { on ? sessionStorage.setItem(STORE, '1') : sessionStorage.removeItem(STORE); } catch { /* private window */ } };

let stream = null; // the live connection to the server
let state = null;
let call = null; // the video call, once admitted
let joining = false;
let leaving = false; // the page itself is closing or reloading
addEventListener('pagehide', () => { leaving = true; });

const send = (path, body) => room(path, { method: 'POST', body });

/* ---- camera and microphone check, shown in the waiting room -------- */

const preview = { media: null, audio: null, raf: 0, tried: false };

function setCheck(id, label, ok) {
  const el = $(id);
  el.className = `check ${ok ? 'ok' : 'bad'}`;
  el.innerHTML = `${ok ? icon.check : icon.x}<span>${label} ${ok ? 'working' : 'not working'}</span>`;
}

async function startPreview() {
  if (preview.media || preview.tried) return;
  preview.tried = true; // ask once; a refusal is not asked again on every update
  const video = $('#preview');
  const msg = $('#preview-msg');
  const warn = $('#media-warn');
  try {
    preview.media = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
  } catch {
    // Try the microphone alone: an oral can go ahead without a camera, not without sound.
    try { preview.media = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { preview.media = null; }
  }
  const hasCam = !!preview.media?.getVideoTracks().length;
  const hasMic = !!preview.media?.getAudioTracks().length;
  setCheck('#check-cam', 'Camera', hasCam);
  setCheck('#check-mic', 'Microphone', hasMic);
  $('#meter-wrap').hidden = !hasMic;
  msg.hidden = hasCam;
  msg.textContent = hasCam ? '' : 'Your camera is off or blocked';
  warn.hidden = hasCam && hasMic;
  warn.textContent = hasMic
    ? 'The examiner will hear you but not see you. To fix it, allow the camera for this page in your browser and reload.'
    : 'The examiner will not be able to hear you. Allow the camera and microphone for this page in your browser, then reload.';
  if (hasCam) video.srcObject = preview.media;
  if (hasMic) {
    try {
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(preview.media).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      const bar = $('#meter');
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
        bar.style.width = `${Math.min(100, Math.round((peak / 128) * 260))}%`;
        preview.raf = requestAnimationFrame(tick);
      };
      preview.audio = ctx;
      tick();
    } catch { /* no meter, the call still works */ }
  }
}

function stopPreview() {
  cancelAnimationFrame(preview.raf);
  preview.audio?.close().catch(() => {});
  for (const t of preview.media?.getTracks() || []) t.stop();
  preview.media = null;
  preview.audio = null;
  preview.tried = false;
  $('#preview').srcObject = null;
  $('#meter').style.width = '0';
}

/* ---- something to think about while waiting ------------------------ */

/* Questions an examiner may well ask, shown one at a time with the English
   underneath. They only turn while the waiting room is on screen. */
const QUESTIONS = [
  ['Inis dom fút féin', 'Tell me about yourself'],
  ['Cá bhfuil tú i do chónaí?', 'Where do you live?'],
  ['Cén saghas áiseanna atá ann?', 'What kind of facilities are there?'],
  ['An dtaitníonn do cheantar leat?', 'Do you like your area?'],
  ['Cén post atá agat?', 'What job do you have?'],
  ['Inis dom faoi do ghnáthlá oibre', 'Tell me about your typical working day'],
];
const QUESTION_MS = 7000;
const think = { at: -1, timer: 0 };

function showQuestion(index) {
  think.at = index % QUESTIONS.length;
  const [ga, en] = QUESTIONS[think.at];
  const box = $('#think');
  box.classList.remove('in');
  void box.offsetWidth; // start the fade again
  $('#think-ga').textContent = ga;
  $('#think-en').textContent = `(${en})`;
  box.classList.add('in');
  $('#think-dots').innerHTML = QUESTIONS.map((_, i) => `<i class="${i === think.at ? 'on' : ''}"></i>`).join('');
}

function startQuestions() {
  if (think.timer) return;
  showQuestion(think.at + 1);
  think.timer = setInterval(() => showQuestion(think.at + 1), QUESTION_MS);
}

function stopQuestions() {
  clearInterval(think.timer);
  think.timer = 0;
}

/* ---- the exam ------------------------------------------------------ */

const chat = makeChat({
  panel: $('#chat'),
  me: 'student',
  onSend: (text) => send('chat', { text }).catch(() => {}),
  onToggle: () => drawCall(),
});

function setCtl(id, svg, label, cls = '') {
  const el = $(id);
  el.querySelector('.ic').innerHTML = svg;
  el.querySelector('.lb').textContent = label;
  el.classList.toggle('off', cls === 'off');
  el.classList.toggle('on', cls === 'on');
}

/* The sraith pictiúr the examiner has put up, if any: it takes half of the
   screen and the video moves beside it. Drawn only when it changes, so the
   pictures are not fetched again on every update. */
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

/* Fetched as the student comes into the room, so a sraith appears at once
   when the examiner presses its button. */
let warmed = false;
function warmSraitheanna() {
  if (warmed) return;
  warmed = true;
  for (const sraith of state?.sraitheanna || []) for (const file of sraith.images) new Image().src = `${ROOM}/sraith/${file}?${auth}`;
}

function drawCall() {
  const info = call?.info;
  const exam = state?.exam;
  drawSraith(exam?.sraith || '');
  const who = exam?.examinerName || 'your examiner';
  const inRoom = !!info?.connected;

  const sub = $('#sub');
  sub.hidden = !exam;
  sub.textContent = exam ? `With ${who}` : '';

  let text = '';
  if (!inRoom) text = info?.reconnecting ? '<b>Reconnecting</b>Hold on, your connection dropped for a moment.' : '<b>Bringing you in</b>Your oral is about to start.';
  else if (info.reconnecting) text = '<b>Reconnecting</b>Hold on, your connection dropped for a moment.';
  else if (!info.others) text = exam?.examinerOnline === false
    ? '<b>The examiner lost their connection</b>Stay here. They will be back in a moment.'
    : '<b>You are in the room</b>The examiner will be with you in a moment.';
  else if (!info.remoteCam && !info.remoteSharing) text = `<b>${who}</b>Their camera is off, but they can hear you.`;
  const msg = $('#stage-msg');
  if (msg.dataset.text !== text) { msg.innerHTML = text; msg.dataset.text = text; }
  msg.hidden = !text;
  $('#stage').classList.toggle('alone', inRoom && !info.others && info.cam);
  const tag = $('#stage-tag');
  tag.hidden = !!text;
  tag.textContent = info?.remoteSharing ? `${who} is sharing their screen` : who;

  $('#mic').disabled = !inRoom;
  $('#cam').disabled = !inRoom;
  setCtl('#mic', !info || info.mic ? icon.mic : icon.micOff, !info || info.mic ? 'Mute' : 'Unmute', inRoom && !info.mic ? 'off' : '');
  setCtl('#cam', !info || info.cam ? icon.cam : icon.camOff, !info || info.cam ? 'Stop video' : 'Start video', inRoom && !info.cam ? 'off' : '');
  setCtl('#chat-btn', icon.chat, 'Chat', chat.open ? 'on' : '');
  const badge = $('#chat-badge');
  badge.hidden = !chat.unread;
  badge.textContent = chat.unread;
  $('#hear').hidden = !info?.audioBlocked;
  const warn = $('#call-warn');
  warn.hidden = !info?.mediaError;
  warn.textContent = info?.mediaError ? `${info.mediaError} Allow them for this page in your browser, then reload. You will come straight back into this room.` : '';
}

async function enterExam() {
  if (call || joining) return;
  joining = true;
  stopPreview();
  drawCall();
  try {
    const { url, token } = await room('video');
    call = await startCall({ url, token, remoteEl: $('#remote'), localEl: $('#local'), onChange: drawCall });
  } catch (e) {
    $('#stage-msg').hidden = false;
    $('#stage-msg').innerHTML = '<b>Could not join the room</b>Reload this page to try again.';
    console.error(e);
  } finally {
    joining = false;
  }
  // The exam may have ended, or we may have been sent back, while we were connecting.
  if (state?.me.status !== 'in_exam') leaveExam();
  drawCall();
}

async function leaveExam() {
  const c = call;
  call = null;
  chat.reset();
  await c?.leave().catch(() => {});
}

$('#mic').addEventListener('click', () => call?.setMic(!call.info.mic));
$('#cam').addEventListener('click', () => call?.setCam(!call.info.cam));
$('#chat-btn').addEventListener('click', () => chat.toggle());
$('#hear').addEventListener('click', () => call?.unblockAudio());

/* ---- following the server ------------------------------------------ */

function onState(s) {
  state = s;
  document.title = `${s.title} | Mock oral`;
  $('#title').textContent = s.title;
  $('#preview-tag').textContent = s.me.name;

  if (s.me.status === 'waiting') {
    if (call) leaveExam();
    $('#sub').hidden = true;
    show('waiting');
    startPreview();
  } else if (s.me.status === 'in_exam') {
    show('exam');
    enterExam();
    warmSraitheanna();
    chat.render(s.exam?.chat || [], `Chat with ${s.exam?.examinerName || 'your examiner'}`);
    drawCall();
  } else if (s.me.status === 'done') {
    leaveExam();
    stopPreview();
    drawSraith('');
    $('#sub').hidden = true;
    showDone(s.me.surveyDone);
  } else {
    stopPreview();
    stream?.close();
    showProblem('This booking is no longer there', 'It may have been cancelled or moved. Check your email for your latest booking.');
  }
}

/* Nothing to download here: the feedback is emailed the day after. What is
   here is the exit survey, until it has been answered. */
let surveySent = false;
function showDone(surveyDone) {
  if (surveyDone) surveySent = true;
  $('#survey').hidden = surveySent;
  $('#survey-thanks').hidden = !surveySent;
  show('done');
}

$('#survey').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const error = $('#survey-error');
  const button = $('#survey-go');
  const answers = {
    proud: $('#s-proud').value.trim(),
    learned: $('#s-learned').value.trim(),
    helpful: document.querySelector('input[name="s-helpful"]:checked')?.value || '',
    questions: $('#s-questions').value.trim(),
  };
  error.textContent = '';
  if (!answers.proud && !answers.learned && !answers.helpful && !answers.questions) {
    error.textContent = 'Answer at least one question first.';
    return;
  }
  button.disabled = true;
  button.textContent = 'Sending';
  try {
    await room('survey', { method: 'POST', body: answers });
    showDone(true);
  } catch (e) {
    error.textContent = e.status ? e.message : 'Could not send your answers. Check your internet connection and try again.';
  } finally {
    button.disabled = false;
    button.textContent = 'Send my answers';
  }
});

function showLeft() {
  $('#left-title').textContent = 'You have left the waiting room';
  $('#left-text').textContent = 'If that was a mistake you can go straight back in.';
  $('#rejoin').hidden = false;
  show('left');
}

function showProblem(title, text) {
  $('#left-title').textContent = title;
  $('#left-text').textContent = text;
  $('#rejoin').hidden = true;
  show('left');
}

function connect() {
  stream?.close();
  stream = listen(`${ROOM}/events?${auth}`, onState, (closed) => {
    // A blip mends itself. A closed stream needs a look: closing the page also
    // closes it, and that must not be read as anything else.
    if (!closed || leaving) return;
    setTimeout(() => { if (!leaving) start(true); }, 2000);
  });
}

$('#hello-go').addEventListener('click', async () => {
  remember(true);
  show('waiting');
  // Ask for the camera now, while this click still counts as permission to ask.
  await startPreview();
  connect();
});

$('#leave').addEventListener('click', () => {
  stream?.close();
  stream = null;
  remember(false);
  stopPreview();
  showLeft();
});

$('#rejoin').addEventListener('click', () => { remember(true); connect(); });

/* ---- start ---------------------------------------------------------- */

const day = (date) => new Intl.DateTimeFormat('en-IE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  .format(new Date(`${date}T12:00:00Z`)).replace(',', '');

/* Ask the server where this student stands, and show the page for it. Also
   where a broken live connection comes to find out why it broke. */
async function start(again = false) {
  let hello;
  try {
    hello = await room('hello');
  } catch (e) {
    if (e.status === 404) return showProblem('This link is not working', 'Check that you have the whole link from your email. If you cancelled this booking, the link stopped with it.');
    // The server could not be reached. Keep trying quietly.
    if (again) return setTimeout(() => start(true), 3000);
    return showProblem('Could not connect', 'Check your internet connection and reload this page.');
  }
  $('#title').textContent = hello.label || 'Mock oral';
  document.title = `${hello.label || 'Mock oral'} | Gaeilgeoir Guides`;
  const first = hello.name.split(' ')[0];

  if (hello.gate === 'done') return showDone(hello.surveyDone);
  if (hello.gate === 'open' && (again || remembered())) return connect();

  $('#hello-title').textContent = `Hi ${first}`;
  $('#hello-facts').innerHTML = `<div><span>Date</span><b>${day(hello.date)}</b></div><div><span>Your time</span><b>${hello.start} to ${hello.end}</b></div>`;
  const open = hello.gate === 'open';
  $('#hello-go').hidden = !open;
  $('#hello-note').hidden = !open;
  $('#hello-lead').textContent = open
    ? 'This is where your mock oral happens. Join the waiting room a few minutes before your time, and your examiner will bring you in.'
    : hello.gate === 'early'
      ? 'This is where your mock oral will happen. Come back to this page on the day, a few minutes before your time.'
      : hello.gate === 'past'
        ? 'This mock oral day is over.'
        : 'The room for this mock oral is not open. Check your email for your details.';
  show('hello');
}

start();
