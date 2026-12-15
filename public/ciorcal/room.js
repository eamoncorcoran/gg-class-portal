/* Ciorcal cainte, the page everybody uses.
   The evening is a timetable the server hands over once (session.steps), and
   this page follows it by the server's clock: waiting room, opening video,
   the chats, closing video, survey. Who is in your chat comes live from the
   server; everything else is the clock. */

import { $, esc, api, clock, icon, confirmBox } from '/oral/common.js';
import { startCall } from '/ciorcal/call.js';

const API = '/api/ciorcal/public';
const STORE = 'ciorcal:token';
const params = new URLSearchParams(location.search);
const stored = () => { try { return localStorage.getItem(STORE) || ''; } catch { return ''; } };
const keep = (value) => { try { value ? localStorage.setItem(STORE, value) : localStorage.removeItem(STORE); } catch { /* private window */ } };
let token = params.get('p') || stored();

const mine = (path, options) => api(`${API}/room/${path}?p=${encodeURIComponent(token)}`, options);
const post = (path, body = {}) => mine(path, { method: 'POST', body });

const views = ['none', 'join', 'lobby', 'video', 'gate', 'chat', 'gap', 'survey', 'over'];
let shown = '';
function show(name) {
  if (shown === name) return;
  shown = name;
  for (const v of views) $(`#view-${v}`).hidden = v !== name;
  // The videos and the chats fill the window; everything else is a simple page.
  document.body.className = ['video', 'chat', 'gap'].includes(name) ? 'call-page' : '';
  if (name === 'lobby') startPhrases(); else stopPhrases();
}

const mmss = (ms) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(s).padStart(2, '0')}`;
};

let state = null; // the latest from the server
let over = false;

/* ---- what part of the evening it is -------------------------------- */

function stepNow() {
  const { session } = state;
  const now = clock.now();
  if (now < session.startsAt) return { phase: 'lobby', round: 0, to: session.startsAt };
  for (const step of session.steps) if (now < step.to) return step;
  return { phase: 'survey', round: 0, from: session.endsAt };
}

/* ---- phrases for the waiting room ---------------------------------- */

const PHRASES = [
  ['Dia duit', 'Hello'],
  ['Conas atá tú?', 'How are you?'],
  ['Tá mé go maith, go raibh maith agat', 'I am well, thank you'],
  ['Cad is ainm duit?', 'What is your name?'],
  ['Cá bhfuil tú i do chónaí?', 'Where do you live?'],
  ['Tá mé i mo chónaí i nGaillimh', 'I live in Galway'],
  ['Agus tú féin?', 'And yourself?'],
  ['Ní thuigim', 'I do not understand'],
  ['Abair é sin arís, le do thoil', 'Say that again, please'],
  ['Go deas bualadh leat', 'Nice to meet you'],
  ['Slán go fóill', 'Bye for now'],
];
const PHRASE_MS = 6000;
const think = { at: -1, timer: 0 };

function showPhrase(index) {
  think.at = index % PHRASES.length;
  const [ga, en] = PHRASES[think.at];
  const box = $('#think');
  box.classList.remove('in');
  void box.offsetWidth; // start the fade again
  $('#think-ga').textContent = ga;
  $('#think-en').textContent = `(${en})`;
  box.classList.add('in');
  $('#think-dots').innerHTML = PHRASES.map((_, i) => `<i class="${i === think.at ? 'on' : ''}"></i>`).join('');
}
function startPhrases() {
  if (think.timer) return;
  showPhrase(think.at + 1);
  think.timer = setInterval(() => showPhrase(think.at + 1), PHRASE_MS);
}
function stopPhrases() {
  clearInterval(think.timer);
  think.timer = 0;
}

/* ---- camera and microphone ----------------------------------------- */

/* Both must be working before anybody is put into a chat. The check runs in
   the waiting room and the server is told the answer; it is the server that
   keeps a person without them out of the pairs. */
const media = { stream: null, audio: null, raf: 0, ok: false, cam: false, mic: false, busy: false, tried: false, checked: false };

function setCheck(id, label, ok) {
  const el = $(id);
  el.className = `check ${ok ? 'ok' : 'bad'}`;
  el.innerHTML = `${ok ? icon.check : icon.x}<span>${label} ${ok ? 'working' : 'not working'}</span>`;
}

function paintMedia() {
  for (const prefix of ['#check', '#gate']) {
    setCheck(`${prefix}-cam`, 'Camera', media.cam);
    setCheck(`${prefix}-mic`, 'Microphone', media.mic);
  }
  $('#preview-msg').hidden = media.cam;
  $('#preview-msg').textContent = media.cam ? '' : 'Your camera is off or blocked';
  $('#meter-wrap').hidden = !media.mic || !media.stream;
  $('#media-warn').hidden = media.ok;
  $('#media-retry').hidden = media.ok;
  $('#media-ok').hidden = !media.ok;
}

let toldReady = null;
function tellReady(force = false) {
  // Not before the first check has an answer: "not working" would cost somebody mid-chat their partner on a reload.
  if (!token || !media.checked || (!force && toldReady === media.ok)) return;
  toldReady = media.ok;
  post('ready', { ok: media.ok }).catch(() => { toldReady = null; });
}

function setMedia(cam, mic) {
  media.cam = cam;
  media.mic = mic;
  media.ok = cam && mic;
  paintMedia();
  tellReady();
}

function stopPreview() {
  cancelAnimationFrame(media.raf);
  media.audio?.close().catch(() => {});
  for (const track of media.stream?.getTracks() || []) { track.onended = null; track.stop(); }
  media.stream = null;
  media.audio = null;
  $('#preview').srcObject = null;
  $('#meter').style.width = '0';
}

async function checkMedia() {
  if (media.busy) return;
  media.busy = true;
  media.tried = true;
  stopPreview();
  let stream = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
  } catch {
    // One of the two may still work, and the page can then say which is missing.
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch {
      try { stream = await navigator.mediaDevices.getUserMedia({ video: true }); } catch { stream = null; }
    }
  }
  media.stream = stream;
  const live = (tracks) => tracks.some((track) => track.readyState === 'live');
  const cam = !!stream && live(stream.getVideoTracks());
  const mic = !!stream && live(stream.getAudioTracks());
  if (stream) {
    // A camera unplugged, or permission taken back, while waiting.
    for (const track of stream.getTracks()) {
      track.onended = () => setMedia(live(stream.getVideoTracks()), live(stream.getAudioTracks()));
    }
    if (cam) $('#preview').srcObject = stream;
    if (mic) {
      try {
        const ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const data = new Uint8Array(analyser.fftSize);
        const bar = $('#meter');
        const tick = () => {
          analyser.getByteTimeDomainData(data);
          let peak = 0;
          for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
          bar.style.width = `${Math.min(100, Math.round((peak / 128) * 260))}%`;
          media.raf = requestAnimationFrame(tick);
        };
        media.audio = ctx;
        tick();
      } catch { /* no meter, the check still stands */ }
    }
  }
  media.busy = false;
  media.checked = true;
  setMedia(cam, mic);
}
$('#media-retry').addEventListener('click', checkMedia);
$('#gate-retry').addEventListener('click', checkMedia);

/* ---- the videos ----------------------------------------------------- */

/* Everybody sees the same moment of the video: where it is playing is worked
   out from when it started, so somebody who comes in late joins it part way
   through, as they would a live broadcast. */
const clip = { el: $('#clip'), src: '', blocked: false };

function loadClip(src) {
  if (clip.src === src) return;
  clip.src = src;
  clip.el.src = src;
  clip.el.load();
}

function syncClip(step, video) {
  loadClip(video.src);
  const el = clip.el;
  const at = (clock.now() - step.from) / 1000;
  if (el.readyState >= 1 && Number.isFinite(el.duration) && at >= el.duration - 0.2) {
    // It ran shorter than the time set for it.
    el.pause();
    $('#clip-wait').hidden = false;
    $('#clip-wait').textContent = `Next part in ${mmss(step.to - clock.now())}`;
    return;
  }
  $('#clip-wait').hidden = true;
  if (el.readyState >= 1 && Math.abs(el.currentTime - at) > 1.5) el.currentTime = Math.max(0, at);
  if (el.paused && !clip.starting) {
    clip.starting = true;
    el.muted = clip.blocked;
    el.play().catch(async () => {
      // The browser wants a tap before it plays sound: start silent and ask for one.
      clip.blocked = true;
      el.muted = true;
      await el.play().catch(() => {});
    }).finally(() => {
      clip.starting = false;
      $('#clip-sound').hidden = !clip.blocked;
    });
  }
}

function stopClip() {
  if (!clip.el.paused) clip.el.pause();
}

$('#clip-sound').addEventListener('click', () => {
  clip.blocked = false;
  clip.el.muted = false;
  clip.el.play().catch(() => {});
  $('#clip-sound').hidden = true;
});
clip.el.addEventListener('error', () => {
  $('#clip-wait').hidden = false;
  $('#clip-wait').textContent = 'The video could not be played. Stay on this page, the next part starts by itself.';
});

/* ---- a chat --------------------------------------------------------- */

let call = null;
let callGroup = null; // the group the call is with, or being joined
let callBusy = false;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const wantedGroup = () => (shown === 'chat' && media.ok && state?.group ? state.group.id : null);

function onCall(info) {
  const mic = $('#mic');
  mic.classList.toggle('off', !info.mic);
  mic.querySelector('.ic').innerHTML = info.mic ? icon.mic : icon.micOff;
  mic.querySelector('.lb').textContent = info.mic ? 'Mute' : 'Unmute';
  $('#hear').hidden = !info.audioBlocked;
  if (info.mediaError && media.ok) {
    // The camera or microphone would not start for the call itself: back to the check.
    setMedia(false, false);
  }
}

async function syncCall() {
  if (callBusy) return;
  callBusy = true;
  try {
    while (wantedGroup() !== callGroup) {
      if (call) { const old = call; call = null; await old.leave(); }
      const want = wantedGroup();
      callGroup = want;
      if (!want) break;
      try {
        stopPreview(); // the call takes the camera from here
        const pass = await mine('video');
        if (pass.group !== wantedGroup()) { callGroup = null; continue; }
        call = await startCall({ url: pass.url, token: pass.token, tilesEl: $('#tiles'), localEl: $('#local'), onChange: onCall });
      } catch {
        callGroup = null;
        await sleep(1500);
      }
    }
  } finally {
    callBusy = false;
  }
}

$('#mic').addEventListener('click', () => call?.setMic(!call.info.mic));
$('#hear').addEventListener('click', () => call?.unblockAudio());
$('#mic').querySelector('.ic').innerHTML = icon.mic;

const NOTES = {
  dropped: ['Your partner dropped off', 'You are being reassigned to a new group.'],
  partner_moved: ['Your partner has moved group', 'You are being reassigned to a new group.'],
  moved: ['You are being moved', 'We are putting you in a new group.'],
  asked: ['Moving you to a new group', 'One moment.'],
};
const NOTE_MS = 5000;

const chevron = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
let questionsFor = '';
function paintQuestions(round) {
  const list = state.session.questions?.[round - 1] || [];
  const key = `${round}:${JSON.stringify(list)}`;
  if (questionsFor === key) return;
  questionsFor = key;
  $('#questions').innerHTML = list.length
    ? list.map((entry, i) => `
      <div class="cc-q ${entry.lines?.length ? '' : 'plain'}">
        <button type="button" data-q="${i}" aria-expanded="false">${entry.lines?.length ? chevron : '<span style="width:20px;flex:none"></span>'}<span lang="ga">${esc(entry.q)}</span></button>
        ${entry.lines?.length ? `<ul>${entry.lines.map((line) => `<li lang="ga">${esc(line)}</li>`).join('')}</ul>` : ''}
      </div>`).join('')
    : '<p class="empty">Talk about anything you like. Start with how your week has been.</p>';
}
$('#questions').addEventListener('click', (ev) => {
  const button = ev.target.closest('button[data-q]');
  const box = button?.parentElement;
  if (!box || box.classList.contains('plain')) return;
  const open = box.classList.toggle('open');
  button.setAttribute('aria-expanded', String(open));
});

let lastMembers = null;
let toastUntil = 0;
function paintChat(step) {
  const now = clock.now();
  paintQuestions(step.round);

  const talking = step.phase === 'talk';
  $('#clock-label').textContent = `Chat ${step.round} of ${state.session.rounds}`;
  $('#clock-time').textContent = talking ? mmss(step.to - now) : '0:00';
  $('#clock').classList.toggle('low', talking && step.to - now <= 60000);
  $('#wrap').hidden = talking;
  if (!talking) $('#wrap-time').textContent = String(Math.max(0, Math.ceil((step.to - now) / 1000)));

  const group = state.group;
  const others = group ? group.members.filter((member) => !member.me) : [];
  const notice = state.notice && now - state.notice.at < NOTE_MS ? NOTES[state.notice.kind] : null;
  const note = $('#note');
  if (!media.ok) {
    note.hidden = false;
    $('#note-title').textContent = 'Checking your camera and microphone';
    $('#note-text').textContent = 'One moment.';
  } else if (notice) {
    note.hidden = false;
    $('#note-title').textContent = notice[0];
    $('#note-text').textContent = notice[1];
  } else if (!others.length) {
    note.hidden = false;
    $('#note-title').textContent = talking ? 'Finding you a partner' : 'The next chat starts shortly';
    $('#note-text').textContent = talking ? 'Stay on this page. You will be put with somebody as soon as they are free.' : 'You will be put with a partner when it starts.';
  } else {
    note.hidden = true;
  }

  // Somebody joining or leaving a group that carries on.
  const names = others.map((member) => member.name);
  if (lastMembers && group && lastMembers.id === group.id) {
    const came = names.find((name) => !lastMembers.names.includes(name));
    const went = lastMembers.names.find((name) => !names.includes(name));
    if (came || went) {
      $('#toast').textContent = came ? `${came} has joined your chat` : `${went} has left the chat`;
      toastUntil = Date.now() + 4000;
    }
  }
  lastMembers = group ? { id: group.id, names } : null;
  $('#toast').hidden = Date.now() > toastUntil || !note.hidden;

  $('#move').disabled = !talking || !group;
}

$('#move').addEventListener('click', async () => {
  $('#move-error').textContent = '';
  const yes = await confirmBox({
    title: 'Move to a new group?',
    text: 'You will leave this chat and be put with somebody else.',
    yes: 'Move me',
    no: 'Stay here',
  });
  if (!yes) return;
  try { await post('move'); } catch (error) { $('#move-error').textContent = error.message; }
});

/* ---- between chats -------------------------------------------------- */

function paintGap(step) {
  const { rounds } = state.session;
  const last = step.round >= rounds;
  $('#gap-title').textContent = last ? 'All chats complete' : 'Starting next chat';
  $('#gap-steps').innerHTML = Array.from({ length: rounds }, (_, i) => `<i class="${i < step.round ? 'on' : ''}"></i>`).join('');
  $('#gap-tally').textContent = `${step.round} of ${rounds} ${rounds === 1 ? 'chat' : 'chats'} complete`;
  $('#gap-text').textContent = last ? 'Maith thú! One last thing coming up.' : 'You are being put with a new partner.';
}

/* ---- the survey ------------------------------------------------------ */

let surveySent = false;
$('#survey').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const button = $('#survey-go');
  $('#survey-error').textContent = '';
  button.disabled = true;
  try {
    await post('survey', {
      best: $('#s-best').value,
      learned: $('#s-learned').value,
      again: document.querySelector('input[name="s-again"]:checked')?.value || '',
      better: $('#s-better').value,
    });
    surveySent = true;
    paint();
  } catch (error) {
    $('#survey-error').textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

/* ---- the whole page, a few times a second --------------------------- */

function paint() {
  if (!state) return;
  if (over) { show('over'); return; }
  const { session } = state;
  const step = stepNow();
  $('#title').textContent = session.title;
  $('#here').hidden = !state.here || step.phase === 'intro' || step.phase === 'outro';
  $('#here-n').textContent = `${state.here} here`;

  if (step.phase === 'lobby') {
    show('lobby');
    $('#lobby-count').textContent = mmss(step.to - clock.now());
    // Have the opening video ready before it is due.
    if (session.intro && step.to - clock.now() < 90000) loadClip(session.intro.src);
  } else if (step.phase === 'intro' || step.phase === 'outro') {
    show('video');
    syncClip(step, session[step.phase]);
  } else if (step.phase === 'talk' || step.phase === 'wrap') {
    stopClip();
    if (!media.ok && media.checked) {
      show('gate');
    } else {
      if (!media.tried) checkMedia();
      show('chat');
      paintChat(step);
    }
  } else if (step.phase === 'gap') {
    stopClip();
    show('gap');
    paintGap(step);
    // Have the closing video ready as the last chat ends.
    if (session.outro && step.round >= session.rounds) loadClip(session.outro.src);
  } else {
    stopClip();
    stopPreview();
    show('survey');
    const done = surveySent || state.me?.surveyDone;
    $('#survey').hidden = done;
    $('#survey-thanks').hidden = !done;
    if (clock.now() > session.endsAt + 3 * 3600 * 1000) over = true;
  }
  syncCall();
}

/* ---- the live connection --------------------------------------------- */

function listen() {
  const es = new EventSource(`${API}/room/events?p=${encodeURIComponent(token)}`);
  // After any reconnection the server is told again, in case it was the server that restarted.
  es.onopen = () => tellReady(true);
  es.onmessage = (ev) => {
    state = JSON.parse(ev.data);
    clock.offset = state.now - Date.now();
    paint();
  };
}

async function begin() {
  let first;
  try {
    first = await mine('hello');
  } catch (error) {
    if (error.status === 404) { keep(''); token = ''; return welcome(); }
    throw error;
  }
  /* A link kept from an earlier evening: if there is a newer ciorcal cainte
     to come to, that is the one this address is for now. */
  if (first.over || !params.get('p')) {
    const info = await api(`${API}/next`).catch(() => null);
    if (info?.session && info.session.id !== first.session.id) {
      keep('');
      token = '';
      history.replaceState(null, '', '/ciorcal');
      return welcome();
    }
  }
  keep(token);
  history.replaceState(null, '', `/ciorcal?p=${encodeURIComponent(token)}`);
  state = first;
  over = Boolean(first.over);
  clock.offset = first.now - Date.now();
  paint();
  if (over) return;
  listen();
  setInterval(paint, 250);
  const phase = stepNow().phase;
  if (phase !== 'survey') checkMedia();
}

/* ---- coming in -------------------------------------------------------- */

async function welcome() {
  const info = await api(`${API}/next`);
  if (!info.session) { show('none'); return; }
  $('#join-title').textContent = info.session.title;
  $('#title').textContent = info.session.title;
  const starts = new Date(info.session.startsAt);
  const when = starts.toLocaleString('en-IE', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Europe/Dublin' }).replace(/\s?([ap])\.?m\.?/i, '$1m');
  $('#join-when').textContent = info.now >= info.session.startsAt ? 'It has started. Come straight in.' : `${when}, Irish time.`;
  show('join');
}

$('#join-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const button = $('#join-go');
  $('#join-error').textContent = '';
  button.disabled = true;
  try {
    const joined = await api(`${API}/join`, { method: 'POST', body: { name: $('#join-name').value, email: $('#join-email').value } });
    token = joined.token;
    await begin();
  } catch (error) {
    $('#join-error').textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

(token ? begin() : welcome()).catch(() => {
  show('none');
  $('#view-none h1').textContent = 'Something went wrong';
  $('#view-none .lead').textContent = 'Reload the page to try again.';
});
