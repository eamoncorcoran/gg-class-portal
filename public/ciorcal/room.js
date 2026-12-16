/* Ciorcal cainte, the page everybody uses.
   The evening is a timetable the server hands over once (session.steps), and
   this page follows it by the server's clock: waiting room, opening video,
   the chats, closing video, survey. Who is in your chat comes live from the
   server; everything else is the clock.

   It depends on nothing but call.js beside it, and is written to behave the
   same on an iPhone, an Android phone, Safari, Firefox and Chrome. Where
   those differ (sound that needs a tap, a phone that sleeps, a camera blocked
   by an app's built-in browser) the difference is handled here and said in
   plain words on the page. */

import { startCall } from '/ciorcal/call.js';

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const svg = (body) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const icon = {
  mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  micOff: svg('<path d="M9 9v2a3 3 0 0 0 5 2.2M15 9.5V6a3 3 0 0 0-5.7-1.3M5 11a7 7 0 0 0 11 5.7M19 11a7 7 0 0 1-.5 2.6M12 18v3M4 4l16 16"/>'),
  cam: svg('<rect x="3" y="6" width="12" height="12" rx="3"/><path d="m15 10.5 6-3.5v10l-6-3.5"/>'),
  camoff: svg('<path d="M15 13.5V15a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V9a3 3 0 0 1 2-2.8M10 6h2a3 3 0 0 1 3 3v1.5l6-3.5v10M4 4l16 16"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  list: svg('<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>'),
  flag: svg('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
  swap: svg('<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>'),
  check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  chev: svg('<path d="m6 9 6 6 6-6"/>'),
};
for (const el of document.querySelectorAll('[data-ic]')) el.innerHTML = icon[el.dataset.ic] || '';

/* ---- talking to the server ------------------------------------------- */

const API = '/api/ciorcal/public';
const clock = { offset: 0, now: () => Date.now() + clock.offset };

/* While the site restarts, the host in front of it answers 502 for a minute
   or so, and a phone changing network fails a request outright. Neither is an
   answer from the site, so the request is asked again before anybody is told. */
async function api(path, { method = 'GET', body } = {}) {
  let res = null;
  let data = {};
  for (let attempt = 0; ; attempt += 1) {
    try {
      res = await fetch(path, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        cache: 'no-store',
      });
      data = await res.json().catch(() => ({}));
    } catch {
      res = null;
    }
    const again = !res || ([502, 503, 504].includes(res.status) && !data.error);
    if (!again) break;
    if (attempt >= 5) {
      const error = new Error(res ? 'The site is restarting. Wait a minute and try again.' : 'You seem to be offline. Check your connection and try again.');
      error.status = res?.status || 0;
      throw error;
    }
    await sleep(2500);
  }
  if (!res.ok) {
    const error = new Error(data.error || 'Something went wrong. Please try again.');
    error.status = res.status;
    throw error;
  }
  return data;
}

const store = {
  get(key) { try { return localStorage.getItem(key) || ''; } catch { return ''; } },
  set(key, value) { try { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } catch { /* private window */ } },
};
const TOKEN = 'ciorcal:token';
const params = new URLSearchParams(location.search);
let token = params.get('p') || store.get(TOKEN);

const mine = (path, options) => api(`${API}/room/${path}?p=${encodeURIComponent(token)}`, options);
const post = (path, body = {}) => mine(path, { method: 'POST', body });

/* ---- which screen is showing ----------------------------------------- */

const views = ['none', 'join', 'lobby', 'video', 'gate', 'chat', 'gap', 'survey', 'over'];
let shown = '';
function show(name) {
  if (shown === name) return;
  shown = name;
  for (const v of views) $(`#view-${v}`).hidden = v !== name;
  // The videos, the chats and the change of partners fill the window; everything else is a page that scrolls.
  const full = ['video', 'chat', 'gap'].includes(name);
  document.body.className = full ? 'full' : '';
  if (name === 'lobby') startPhrases(); else stopPhrases();
  if (name !== 'chat') closeSheet();
  if (!full) window.scrollTo(0, 0);
}

/** Set an element's text or HTML only when it has changed, so nothing is rebuilt under a finger. */
function text(sel, value) {
  const el = typeof sel === 'string' ? $(sel) : sel;
  if (el.__t !== value) { el.textContent = value; el.__t = value; }
}
function html(sel, value) {
  const el = typeof sel === 'string' ? $(sel) : sel;
  if (el.__h !== value) { el.innerHTML = value; el.__h = value; }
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

function stepNow() {
  const { session } = state;
  const now = clock.now();
  if (now < session.startsAt) return { phase: 'lobby', round: 0, to: session.startsAt };
  for (const step of session.steps) if (now < step.to) return step;
  return { phase: 'survey', round: 0, from: session.endsAt };
}

/* ---- the kind of device ---------------------------------------------- */

const ua = navigator.userAgent || '';
const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /Android/i.test(ua);
/* The browsers built into other apps. Several of them cannot use a camera at all. */
const inApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly|Snapchat|LinkedInApp|Twitter|GSA\/|MicroMessenger/i.test(ua);
const canCapture = Boolean(navigator.mediaDevices?.getUserMedia);

if (inApp || !canCapture) {
  $('#inapp').hidden = false;
  text('#inapp-which', isIOS ? 'Safari' : isAndroid ? 'Chrome' : 'Safari, Chrome or Firefox');
}
$('#inapp-copy').addEventListener('click', async () => {
  const button = $('#inapp-copy');
  const link = `${location.origin}/ciorcal${token ? `?p=${encodeURIComponent(token)}` : ''}`;
  try {
    await navigator.clipboard.writeText(link);
  } catch {
    const box = document.createElement('textarea');
    box.value = link;
    document.body.append(box);
    box.select();
    try { document.execCommand('copy'); } catch { /* nothing more to try */ }
    box.remove();
  }
  button.textContent = 'Copied';
  setTimeout(() => { button.textContent = 'Copy link'; }, 1600);
});

/* A phone that goes dark closes its connections, and to a partner that is a
   drop-off. The screen is kept awake from shortly before the start to the end. */
let wake = null;
let waking = false;
async function stayAwake(on) {
  if (waking || !navigator.wakeLock) return;
  waking = true;
  try {
    if (on && !wake && document.visibilityState === 'visible') {
      const lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { if (wake === lock) wake = null; });
      wake = lock;
    } else if (!on && wake) {
      const lock = wake;
      wake = null;
      await lock.release();
    }
  } catch { /* the browser said no: a battery saver, usually */ }
  waking = false;
}

/* ---- phrases for the waiting room ------------------------------------ */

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

/* ---- camera and microphone ------------------------------------------- */

/* Both must be working before anybody is put into a chat. The check runs in
   the waiting room and the server is told the answer; it is the server that
   keeps a person without them out of the pairs. */
const media = { stream: null, audio: null, raf: 0, ok: false, cam: false, mic: false, busy: false, tried: false, checked: false, why: '' };

function setCheck(id, label, ok) {
  html(id, `${ok ? icon.check : icon.x}<span>${label}</span>`);
  $(id).className = `check ${media.checked ? (ok ? 'ok' : 'bad') : ''}`;
}

/* Why it is not working, and what to do about it, on this device. */
function mediaAdvice() {
  const what = !media.cam && !media.mic ? 'camera and microphone' : !media.cam ? 'camera' : 'microphone';
  const both = !media.cam && !media.mic;
  if (!canCapture || inApp) {
    return [`This browser cannot use your ${what}`,
      `Open this page in ${isIOS ? 'Safari' : isAndroid ? 'Chrome' : 'Safari, Chrome or Firefox'} itself, not inside another app. Use Copy link at the top of the page.`];
  }
  if (media.why === 'NotFoundError' || media.why === 'OverconstrainedError') {
    return [`No ${what} found`, `This device does not seem to have ${both ? 'them' : 'one'}. Plug ${both ? 'them' : 'it'} in and press Try again, or use a phone or laptop that has both.`];
  }
  if (media.why === 'NotReadableError' || media.why === 'AbortError') {
    return [`Your ${what} ${both ? 'are' : 'is'} being used by something else`, 'Close Zoom, Teams, FaceTime or any other app or tab that is using it, then press Try again.'];
  }
  const where = isIOS
    ? 'Tap the button at the left of the address bar, choose Website Settings, and set Camera and Microphone to Allow.'
    : isAndroid
      ? 'Tap the icon at the left of the address bar, open Permissions, and allow Camera and Microphone.'
      : 'Click the icon at the left of the address bar and allow Camera and Microphone for this page.';
  return [`Your ${what} ${both ? 'are' : 'is'} blocked`, `${where} Then press Try again.`];
}

function paintMedia() {
  for (const prefix of ['#check', '#gate']) {
    setCheck(`${prefix}-cam`, 'Camera', media.cam);
    setCheck(`${prefix}-mic`, 'Microphone', media.mic);
  }
  $('#preview-msg').hidden = media.cam;
  text('#preview-msg', media.checked ? 'Your camera is off or blocked' : 'Checking your camera');
  $('#meter-wrap').hidden = !media.mic || !media.stream;
  $('#media-warn').hidden = media.ok || !media.checked;
  $('#media-ok').hidden = !media.ok;
  $('#view-lobby').classList.toggle('fix', media.checked && !media.ok);
  if (media.checked && !media.ok) {
    const [why, fix] = mediaAdvice();
    text('#media-why', why);
    text('#media-fix', `You need both to join the chats. ${fix}`);
    text('#gate-why', why);
    text('#gate-fix', `The chats have started, but you cannot join one until your camera and microphone are both working. ${fix}`);
  }
}

/* Things that went wrong on this page, for the teacher's summary afterwards. Never waited on. */
const trouble = (kind, detail = '') => { if (token) post('trouble', { kind, detail: String(detail).slice(0, 200) }).catch(() => {}); };

let toldReady = null;
function tellReady(force = false) {
  // Not before the first check has an answer: "not working" would cost somebody mid-chat their partner on a reload.
  if (!token || !media.checked || (!force && toldReady === media.ok)) return;
  toldReady = media.ok;
  post('ready', { ok: media.ok, camera: media.cam, microphone: media.mic, why: media.why, device: ua.slice(0, 160) }).catch(() => { toldReady = null; });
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
  try { media.audio?.close?.()?.catch?.(() => {}); } catch { /* already closed */ }
  for (const track of media.stream?.getTracks() || []) { track.onended = null; track.stop(); }
  media.stream = null;
  media.audio = null;
  $('#preview').srcObject = null;
  $('#meter').style.width = '0';
}

let leaving = false; // the page is being closed or reloaded
addEventListener('pagehide', () => { leaving = true; });
addEventListener('beforeunload', () => { leaving = true; });
addEventListener('pageshow', () => { leaving = false; });

async function capture(constraints) {
  try {
    return { stream: await navigator.mediaDevices.getUserMedia(constraints), why: '' };
  } catch (error) {
    return { stream: null, why: error?.name || 'Error' };
  }
}

async function checkMedia() {
  if (media.busy) return;
  media.busy = true;
  media.tried = true;
  stopPreview();
  let stream = null;
  media.why = '';
  if (canCapture) {
    const video = { facingMode: 'user' };
    const both = await capture({ video, audio: true });
    stream = both.stream;
    if (!stream) {
      // One of the two may still work, and the page can then say which is missing and why.
      const sound = await capture({ audio: true });
      const picture = await capture({ video });
      const tracks = [...(sound.stream?.getTracks() || []), ...(picture.stream?.getTracks() || [])];
      if (tracks.length) stream = new MediaStream(tracks);
      media.why = picture.why || sound.why || both.why;
    }
  }
  media.stream = stream;
  const live = (tracks) => tracks.some((track) => track.readyState === 'live');
  const cam = !!stream && live(stream.getVideoTracks());
  const mic = !!stream && live(stream.getAudioTracks());
  if (stream) {
    // A camera unplugged, or permission taken back, while waiting.
    // A closing page ends its tracks too, and must not report that as a broken camera: hence the pause.
    for (const track of stream.getTracks()) {
      track.onended = () => setTimeout(() => {
        if (media.stream === stream && !leaving) setMedia(live(stream.getVideoTracks()), live(stream.getAudioTracks()));
      }, 1200);
    }
    if (cam) {
      const preview = $('#preview');
      preview.srcObject = stream;
      preview.play?.()?.catch?.(() => {});
    }
    if (mic) {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        const ctx = new Ctx();
        ctx.resume?.()?.catch?.(() => {});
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

/* ---- the videos -------------------------------------------------------- */

/* Everybody sees the same moment of the video: where it is playing is worked
   out from when it started, so somebody who comes in late joins it part way
   through, as they would a live broadcast.

   Sound: a browser plays sound by itself only on a page the person has
   touched (or, in Safari and Firefox, one that is using the camera). Where it
   refuses, the video plays silently with one big button to turn the sound on. */
const clip = { el: $('#clip'), src: '', silent: false, stuck: false, starting: false, failed: false };

function loadClip(src) {
  if (clip.src === src) return;
  clip.src = src;
  clip.failed = false;
  clip.el.src = src;
  clip.el.load();
}

function syncClip(step, video) {
  loadClip(video.src);
  const el = clip.el;
  const now = clock.now();
  const at = (now - step.from) / 1000;
  $('#clip-next').hidden = false;
  text('#clip-next', `${step.phase === 'intro' ? 'Chats start' : 'Survey'} in ${mmss(step.to - now)}`);

  if (clip.failed) return;
  if (el.readyState >= 1 && Number.isFinite(el.duration) && at >= el.duration - 0.25) {
    // It ran shorter than the time set for it.
    if (!el.paused) el.pause();
    $('#clip-wait').hidden = false;
    text('#clip-wait', step.phase === 'intro' ? 'The chats are about to start. Stay on this page.' : 'Nearly there. Stay on this page.');
    $('#clip-sound').hidden = true;
    return;
  }
  $('#clip-wait').hidden = true;
  if (el.readyState >= 1 && Math.abs(el.currentTime - at) > 1.5 && !el.seeking) {
    try { el.currentTime = Math.max(0, at); } catch { /* not seekable yet */ }
  }
  if (el.paused && !clip.starting && !clip.stuck) {
    clip.starting = true;
    el.muted = clip.silent;
    Promise.resolve(el.play()).catch(async () => {
      // No sound without a tap: start silent and ask for one.
      clip.silent = true;
      el.muted = true;
      try { await el.play(); } catch { clip.stuck = true; } // not even silently (a phone saving power)
    }).finally(() => {
      clip.starting = false;
      paintClipButton();
    });
  }
}

function paintClipButton() {
  const button = $('#clip-sound');
  button.hidden = !(clip.silent || clip.stuck) || clip.failed;
  text(button, clip.stuck ? 'Tap to play the video' : 'Tap to turn the sound on');
}

function stopClip() {
  if (!clip.el.paused) clip.el.pause();
  $('#clip-next').hidden = true;
}

$('#clip-sound').addEventListener('click', () => {
  clip.silent = false;
  clip.stuck = false;
  clip.el.muted = false;
  Promise.resolve(clip.el.play()).catch(() => {});
  paintClipButton();
});
clip.el.addEventListener('error', () => {
  if (!clip.src) return;
  clip.failed = true;
  trouble('video_failed', clip.el.error?.message || `code ${clip.el.error?.code || ''}`);
  $('#clip-wait').hidden = false;
  text('#clip-wait', 'The video could not be played here. Stay on this page: the next part starts by itself.');
  $('#clip-sound').hidden = true;
  // Once more in a while, in case it was the connection.
  const src = clip.src;
  setTimeout(() => { if (clip.src === src && clip.failed) clip.src = ''; }, 8000);
});

/* ---- a chat ------------------------------------------------------------- */

let call = null;
let callGroup = null; // the group the call is with, or being joined
let callBusy = false;
let callFails = 0;
let elsewhere = false; // this person has the chat open somewhere else as well

const wantedGroup = () => (shown === 'chat' && media.ok && !elsewhere && state?.group ? state.group.id : null);

function onCall(info) {
  const mic = $('#mic');
  mic.classList.toggle('off', !info.mic);
  mic.setAttribute('aria-pressed', String(!info.mic));
  html(mic.querySelector('.ic'), info.mic ? icon.mic : icon.micOff);
  text(mic.querySelector('.lb'), info.mic ? 'Mute' : 'Unmute');
  $('#hear').hidden = !info.audioBlocked;
  if (info.mediaError && media.ok) {
    // The camera or microphone would not start for the call itself: back to the check.
    media.why = 'NotReadableError';
    setMedia(false, false);
  }
  if (info.elsewhere && !elsewhere) { elsewhere = true; trouble('elsewhere'); }
  // The call went without us ending it (the network dropped for too long): join it again.
  if (info.lost && callGroup) { callGroup = null; trouble('call_lost'); setTimeout(syncCall, 800); }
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
      } catch (error) {
        if (call) { await call.leave().catch(() => {}); call = null; }
        if (callFails < 3) { callFails += 1; trouble('call_failed', error?.message || ''); }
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
html($('#mic').querySelector('.ic'), icon.mic);

/* The questions: a panel beside the video on a wide screen, a sheet that slides up on a phone. */
function openSheet() {
  $('#view-chat').classList.add('sheet');
  $('#scrim').hidden = false;
  $('#sheet-open').setAttribute('aria-expanded', 'true');
}
function closeSheet() {
  $('#view-chat').classList.remove('sheet');
  $('#scrim').hidden = true;
  $('#sheet-open').setAttribute('aria-expanded', 'false');
}
$('#sheet-open').addEventListener('click', openSheet);
$('#sheet-close').addEventListener('click', closeSheet);
$('#scrim').addEventListener('click', closeSheet);
addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closeSheet(); });

const NOTES = {
  dropped: ['Your partner dropped off', 'You are being reassigned to a new group.'],
  partner_moved: ['Your partner has moved group', 'You are being reassigned to a new group.'],
  moved: ['You are being moved', 'We are putting you in a new group.'],
  asked: ['Moving you to a new group', 'One moment.'],
};
const NOTE_MS = 5000;

function paintQuestions(round) {
  const list = state.session.questions?.[round - 1] || [];
  html('#questions', list.length
    ? list.map((entry, i) => {
      const more = entry.lines?.length;
      return `${entry.head ? `<h3 class="q-head">${esc(entry.head)}</h3>` : ''}
      <div class="q ${more ? '' : 'plain'}">
        <button type="button" data-q="${i}" ${more ? 'aria-expanded="false"' : 'tabindex="-1"'}>
          <span class="num">${i + 1}</span><span class="txt" lang="ga">${esc(entry.q)}</span>${more ? `<span class="chev">${icon.chev}</span>` : ''}
        </button>
        ${more ? `<div class="more"><ul>${entry.lines.map((line) => `<li lang="ga">${esc(line)}</li>`).join('')}</ul></div>` : ''}
      </div>`;
    }).join('')
    : '<p class="qs-empty">Talk about anything you like. Start with how your week has been.</p>');
}
$('#questions').addEventListener('click', (ev) => {
  const button = ev.target.closest('button[data-q]');
  const box = button?.parentElement;
  if (!box || box.classList.contains('plain')) return;
  const open = box.classList.toggle('open');
  button.setAttribute('aria-expanded', String(open));
  // On a short screen the sentences can open below the fold of the list: bring them into view.
  if (open) setTimeout(() => { try { box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch { box.scrollIntoView(false); } }, 300);
});

let lastMembers = null;
let toastUntil = 0;
function sayToast(words) { text('#toast', words); toastUntil = Date.now() + 4000; $('#toast').hidden = false; }
const ARC = 69.12; // the clock ring's length

function paintChat(step) {
  const now = clock.now();
  paintQuestions(step.round);

  const talking = step.phase === 'talk';
  const left = Math.max(0, step.to - now);
  text('#clock-label', `Chat ${step.round} of ${state.session.rounds}`);
  text('#clock-time', talking ? mmss(left) : '0:00');
  $('#clock').classList.toggle('low', !talking || left <= 60000);
  $('#clock-arc').style.strokeDashoffset = String(talking ? ARC * (1 - left / (step.to - step.from)) : ARC);
  $('#wrap').hidden = talking;
  if (!talking) text('#wrap-time', String(Math.max(0, Math.ceil(left / 1000))));

  const group = state.group;
  const others = group ? group.members.filter((member) => !member.me) : [];
  const notice = state.notice && now - state.notice.at < NOTE_MS ? NOTES[state.notice.kind] : null;
  let note = null;
  if (elsewhere) note = ['This chat is open somewhere else', 'You have this page open in another tab or on another device. Use that one, or close it and reload this page.'];
  else if (!media.ok) note = ['Checking your camera and microphone', 'One moment.'];
  else if (notice) note = notice;
  else if (!others.length) {
    note = talking
      ? ['Finding you a partner', 'Stay on this page. You will be put with somebody as soon as they are free.']
      : ['The next chat starts shortly', 'You will be put with a partner when it starts.'];
  } else if (call?.info.reconnecting) note = ['Reconnecting', 'Your connection dropped for a moment. Hold on.'];
  $('#note').hidden = !note;
  if (note) { text('#note-title', note[0]); text('#note-text', note[1]); }

  // Somebody joining or leaving a group that carries on.
  const names = others.map((member) => member.name);
  if (lastMembers && group && lastMembers.id === group.id) {
    const came = names.find((name) => !lastMembers.names.includes(name));
    const went = lastMembers.names.find((name) => !names.includes(name));
    if (came || went) {
      text('#toast', came ? `${came} has joined your chat` : `${went} has left the chat`);
      toastUntil = Date.now() + 4000;
    }
  }
  lastMembers = group ? { id: group.id, names } : null;
  $('#toast').hidden = Date.now() > toastUntil || Boolean(note);

  $('#move').disabled = !talking || !group;
  $('#report').hidden = !group || group.members.length < 2;
}

/** A plain yes or no question. Resolves true or false. */
function confirmBox({ title, body = '', yes = 'Yes', no = 'Cancel' }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'gate';
    wrap.innerHTML = `
      <div class="dialog" role="alertdialog" aria-modal="true" aria-label="${esc(title)}">
        <h2>${esc(title)}</h2>
        <p>${esc(body)}</p>
        <div class="dialog-actions">
          <button class="btn" type="button" data-no>${esc(no)}</button>
          <button class="btn primary" type="button" data-yes>${esc(yes)}</button>
        </div>
      </div>`;
    document.body.append(wrap);
    wrap.querySelector('[data-yes]').focus({ preventScroll: true });
    const onKey = (ev) => { if (ev.key === 'Escape') done(false); };
    function done(value) { wrap.remove(); removeEventListener('keydown', onKey); resolve(value); }
    addEventListener('keydown', onKey);
    wrap.addEventListener('click', (ev) => {
      if (ev.target === wrap || ev.target.closest('[data-no]')) done(false);
      else if (ev.target.closest('[data-yes]')) done(true);
    });
  });
}

$('#move').addEventListener('click', async () => {
  text('#move-error', '');
  const yes = await confirmBox({
    title: 'Move to a new group?',
    body: 'You will leave this chat and be put with somebody else.',
    yes: 'Move me',
    no: 'Stay here',
  });
  if (!yes) return;
  closeSheet();
  try { await post('move'); } catch (error) { text('#move-error', error.message); openSheet(); }
});

/* Reporting somebody in the chat: who (when there are two others), and a line saying why.
   It goes to the teacher only; the person reported is told nothing. */
function reportBox(others) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'gate';
    wrap.innerHTML = `
      <form class="dialog" role="dialog" aria-modal="true" aria-label="Report someone" novalidate>
        <h2>${others.length === 1 ? `Report ${esc(others[0].name)}?` : 'Report someone'}</h2>
        <p>This goes to your teacher only. The other person is not told.</p>
        ${others.length > 1 ? `<div class="choice-row report-who">${others.map((o, i) => `<label><input type="radio" name="about" value="${esc(o.id)}"${i ? '' : ' checked'}><span>${esc(o.name)}</span></label>`).join('')}</div>` : ''}
        <label class="report-why"><span>What happened?</span>
          <textarea class="input" id="report-reason" rows="3" maxlength="500" placeholder="A few words is enough"></textarea></label>
        <p class="error" id="report-error" role="alert"></p>
        <div class="dialog-actions">
          <button class="btn" type="button" data-no>Cancel</button>
          <button class="btn danger" type="submit">Send report</button>
        </div>
      </form>`;
    document.body.append(wrap);
    const box = wrap.querySelector('#report-reason');
    box.focus({ preventScroll: true });
    box.addEventListener('input', () => { wrap.querySelector('#report-error').textContent = ''; });
    const onKey = (ev) => { if (ev.key === 'Escape') done(null); };
    function done(value) { wrap.remove(); removeEventListener('keydown', onKey); resolve(value); }
    addEventListener('keydown', onKey);
    wrap.addEventListener('click', (ev) => { if (ev.target === wrap || ev.target.closest('[data-no]')) done(null); });
    wrap.querySelector('form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const reason = box.value.trim();
      const about = others.length === 1 ? others[0].id : wrap.querySelector('input[name="about"]:checked')?.value;
      const error = wrap.querySelector('#report-error');
      if (reason.length < 3) { error.textContent = 'Say in a few words what happened.'; box.focus(); return; }
      const send = wrap.querySelector('[type="submit"]');
      send.disabled = true;
      try { await post('report', { about, reason }); done(true); } catch (err) { error.textContent = err.message; send.disabled = false; }
    });
  });
}

$('#report').addEventListener('click', async () => {
  const others = (state?.group?.members || []).filter((m) => !m.me);
  if (!others.length) return;
  const sent = await reportBox(others);
  if (!sent) return;
  closeSheet();
  sayToast('Report sent to your teacher');
});

/* ---- between chats ------------------------------------------------------ */

function paintGap(step) {
  const { rounds } = state.session;
  const last = step.round >= rounds;
  text('#gap-title', last ? 'All chats complete' : 'Starting next chat');
  html('#gap-steps', Array.from({ length: rounds }, (_, i) => `<i class="${i < step.round ? 'on' : ''}${i === step.round - 1 ? ' new' : ''}"></i>`).join(''));
  text('#gap-tally', `${step.round} of ${rounds} ${rounds === 1 ? 'chat' : 'chats'} complete`);
  text('#gap-text', last ? 'Maith thú! One last thing coming up.' : 'You are being put with a new partner.');
}

/* ---- the survey ---------------------------------------------------------- */

let surveySent = false;
$('#survey').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const button = $('#survey-go');
  text('#survey-error', '');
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
    window.scrollTo(0, 0);
  } catch (error) {
    text('#survey-error', error.message);
  } finally {
    button.disabled = false;
  }
});

/* ---- the line of the evening, under the top bar -------------------------- */

function paintRail(step) {
  const { session } = state;
  const rail = $('#rail');
  // One bar for each chat, and nothing for the videos: empty to begin with, filling as each chat is had.
  const parts = [];
  for (const entry of session.steps) {
    if (entry.phase !== 'talk' && entry.phase !== 'wrap' && entry.phase !== 'gap') continue;
    const last = parts[parts.length - 1];
    if (last?.round === entry.round) { if (entry.phase !== 'gap') last.to = entry.to; } else parts.push({ round: entry.round, from: entry.from, to: entry.to });
  }
  const key = parts.map((part) => `${part.from}-${part.to}`).join();
  if (rail.__key !== key) {
    rail.__key = key;
    rail.innerHTML = parts.map(() => '<i><b></b></i>').join('');
  }
  const now = clock.now();
  [...rail.children].forEach((el, i) => {
    const part = parts[i];
    const done = now >= part.to;
    el.classList.toggle('done', done);
    el.firstChild.style.width = done ? '' : `${Math.max(0, Math.min(100, ((now - part.from) / (part.to - part.from)) * 100))}%`;
  });
  rail.hidden = step.phase === 'survey' || step.phase === 'lobby' || !parts.length;

  const label = { intro: 'Opening video', outro: 'Closing video', gap: `Chat ${step.round} of ${session.rounds}` }[step.phase] || '';
  $('#now').hidden = !label;
  text('#now', label);
}

/* ---- the whole page, a few times a second -------------------------------- */

function paint() {
  if (!state) return;
  if (over) { show('over'); $('#rail').hidden = true; $('#now').hidden = true; return; }
  const { session } = state;
  const step = stepNow();
  const now = clock.now();
  text('#title', session.title);
  if (document.title !== session.title) document.title = session.title;
  paintRail(step);
  // Awake from half an hour before the start until the survey.
  stayAwake(step.phase !== 'survey' && session.startsAt - now < 30 * 60 * 1000);

  if (step.phase === 'lobby') {
    show('lobby');
    const left = step.to - now;
    text('#lobby-count', left > 36 * 3600 * 1000 ? `${Math.round(left / 86400000)} days` : mmss(left));
    // Have the opening video ready before it is due.
    if (session.intro && left < 90000) loadClip(session.intro.src);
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
    if (now > session.endsAt + 3 * 3600 * 1000) over = true;
  }
  syncCall();
}

/* ---- the live connection --------------------------------------------------- */

/* One connection, kept open. It restores itself after a blip; what it cannot
   notice by itself is a connection that has gone quiet for good, which is how
   a phone comes back from sleep. The server sends a beat every ten seconds,
   and a connection with no beat for twenty-five is thrown away and made again. */
let es = null;
let heard = 0;
let reconnecting = false;

function listen() {
  es?.close();
  heard = Date.now();
  es = new EventSource(`${API}/room/events?p=${encodeURIComponent(token)}`);
  // After any reconnection the server is told again, in case it was the server that restarted.
  es.onopen = () => { heard = Date.now(); tellReady(true); };
  es.onmessage = (ev) => {
    heard = Date.now();
    state = JSON.parse(ev.data);
    clock.offset = state.now - Date.now();
    paint();
  };
  es.addEventListener('beat', () => { heard = Date.now(); });
}

async function reconnect() {
  if (reconnecting || over) return;
  reconnecting = true;
  try {
    const fresh = await mine('hello');
    state = fresh;
    clock.offset = fresh.now - Date.now();
    listen();
    paint();
  } catch (error) {
    // The ciorcal itself was taken away while the page was open.
    if (error.status === 404) { store.set(TOKEN, ''); location.replace('/ciorcal'); }
  } finally {
    reconnecting = false;
  }
}

function watchConnection() {
  const quiet = Date.now() - heard;
  const dead = !es || es.readyState === 2 || quiet > 25000;
  $('#net').hidden = !(navigator.onLine === false || quiet > 25000);
  if (dead) reconnect();
}
addEventListener('online', () => reconnect());
addEventListener('offline', watchConnection);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !state || over) return;
  paint();
  if (Date.now() - heard > 12000) reconnect();
});
// A page brought back from the browser's memory (the back button on a phone) has no connection at all.
addEventListener('pageshow', (ev) => { if (ev.persisted && state && !over) reconnect(); });

async function begin() {
  let first;
  try {
    first = await mine('hello');
  } catch (error) {
    if (error.status === 404) { store.set(TOKEN, ''); token = ''; history.replaceState(null, '', '/ciorcal'); return welcome(); }
    throw error;
  }
  /* A link kept from an earlier evening: if there is a newer ciorcal cainte
     to come to, that is the one this address is for now. */
  if (first.over || !params.get('p')) {
    const info = await api(`${API}/next`).catch(() => null);
    if (info?.session && info.session.id !== first.session.id) {
      store.set(TOKEN, '');
      token = '';
      history.replaceState(null, '', '/ciorcal');
      return welcome();
    }
  }
  store.set(TOKEN, token);
  history.replaceState(null, '', `/ciorcal?p=${encodeURIComponent(token)}`);
  state = first;
  over = Boolean(first.over);
  clock.offset = first.now - Date.now();
  paint();
  if (over) return undefined;
  listen();
  setInterval(paint, 250);
  setInterval(watchConnection, 5000);
  if (stepNow().phase !== 'survey') checkMedia();
  return undefined;
}

/* ---- coming in -------------------------------------------------------------- */

const ME = 'ciorcal:me';
async function welcome() {
  const info = await api(`${API}/next`);
  if (!info.session) { show('none'); return; }
  const { session } = info;
  text('#join-title', session.title);
  text('#title', session.title);
  document.title = session.title;
  const starts = new Date(session.startsAt);
  const options = { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Europe/Dublin' };
  let when = '';
  try { when = starts.toLocaleString('en-IE', options).replace(/\s?([ap])\.?m\.?/i, '$1m'); } catch { when = starts.toLocaleString(); }
  text('#join-when', info.now >= session.startsAt ? 'It has started. Come straight in.' : `${when}, Irish time`);
  const minutes = Math.max(1, Math.round((session.endsAt - session.startsAt) / 60000));
  text('#join-length', `It takes about ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}${session.rounds ? `, with ${session.rounds} short ${session.rounds === 1 ? 'chat' : 'chats'}` : ''}. Everything starts by itself: just stay on the page.`);
  try {
    const me = JSON.parse(store.get(ME) || '{}');
    if (me.name) $('#join-name').value = me.name;
    if (me.email) $('#join-email').value = me.email;
  } catch { /* nothing kept */ }
  show('join');
}

$('#join-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const button = $('#join-go');
  const name = $('#join-name').value.trim();
  const email = $('#join-email').value.trim();
  text('#join-error', '');
  if (name.length < 2) { text('#join-error', 'Enter your name.'); $('#join-name').focus(); return; }
  if (!/^\S+@\S+\.\S+$/.test(email)) { text('#join-error', 'Check your email address.'); $('#join-email').focus(); return; }
  button.disabled = true;
  text(button, 'Joining');
  try {
    const joined = await api(`${API}/join`, { method: 'POST', body: { name, email } });
    store.set(ME, JSON.stringify({ name, email }));
    token = joined.token;
    document.activeElement?.blur?.(); // put the phone's keyboard away
    await begin();
  } catch (error) {
    text('#join-error', error.message);
  } finally {
    button.disabled = false;
    text(button, 'Join the waiting room');
  }
});

(token ? begin() : welcome()).catch((error) => {
  show('none');
  text('#view-none h1', 'Something went wrong');
  text('#view-none .lead', `${error?.status === 0 ? 'You seem to be offline. ' : ''}Reload the page to try again.`);
});
