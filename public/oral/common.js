/* Small things every page uses. */

export const $ = (sel, root = document) => root.querySelector(sel);

export const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Who this page is: a student by the token of their booking (?b=), an examiner
   by the key in their invitation (?k=). The teacher's page has neither and is
   known by being signed in. */
const params = new URLSearchParams(location.search);
export const auth = params.get('b') ? `b=${encodeURIComponent(params.get('b'))}`
  : params.get('k') ? `k=${encodeURIComponent(params.get('k'))}` : '';
export const ROOM = '/api/mock-oral/public/room';

/** Call the server. Throws an Error carrying the server's own message. */
export async function api(path, { method = 'GET', body } = {}) {
  let res;
  let data = {};
  /* While the site restarts, the host in front of it answers 502 with a page
     of its own, for a minute or so at most. That is not an answer from the
     site, so the request is asked again by itself before anybody is told. */
  for (let attempt = 0; ; attempt += 1) {
    res = await fetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    data = {};
    try { data = await res.json(); } catch { /* not json */ }
    const restarting = [502, 503, 504].includes(res.status) && !data.error;
    if (!restarting) break;
    if (attempt >= 5) { data = { error: 'The site is restarting. Wait a minute and try again.' }; break; }
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  if (!res.ok) {
    const err = new Error(data.error || 'Something went wrong. Please try again.');
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

/** A call about this person's own room. */
export const room = (path, options) => api(`${ROOM}/${path}${path.includes('?') ? '&' : '?'}${auth}`, options);

/** Live state from the server. Reconnects by itself. */
export function listen(url, onState, onLost) {
  const es = new EventSource(url);
  es.onmessage = (ev) => {
    const state = JSON.parse(ev.data);
    clock.offset = state.now - Date.now();
    onState(state);
  };
  es.onerror = () => onLost?.(es.readyState === EventSource.CLOSED);
  return es;
}

/** The server's clock, so waiting times agree on every screen. */
export const clock = { offset: 0, now: () => Date.now() + clock.offset };

export function since(ts) {
  const mins = Math.max(0, Math.floor((clock.now() - ts) / 60000));
  if (mins < 1) return 'just now';
  return mins === 1 ? '1 min' : `${mins} min`;
}

export function stopwatch(ts) {
  const total = Math.max(0, Math.floor((clock.now() - ts) / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const initials = (name) =>
  String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('');

export async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  if (button) {
    const was = button.textContent;
    button.textContent = 'Copied';
    setTimeout(() => { button.textContent = was; }, 1400);
  }
}

/** Set an element's HTML only when it has changed, so buttons are not rebuilt under the mouse. */
export function setHtml(el, html) {
  if (el.__html !== html) {
    el.innerHTML = html;
    el.__html = html;
  }
}

const svg = (body) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
export const icon = {
  mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  micOff: svg('<path d="M9 9v2a3 3 0 0 0 5 2.2M15 9.5V6a3 3 0 0 0-5.7-1.3M5 11a7 7 0 0 0 11 5.7M19 11a7 7 0 0 1-.5 2.6M12 18v3M4 4l16 16"/>'),
  cam: svg('<rect x="3" y="6" width="12" height="12" rx="3"/><path d="m15 10.5 6-3.5v10l-6-3.5"/>'),
  camOff: svg('<path d="M15 13.5V15a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V9a3 3 0 0 1 2-2.8M10 6h2a3 3 0 0 1 3 3v1.5l6-3.5v10M4 4l16 16"/>'),
  screen: svg('<rect x="3" y="4" width="18" height="13" rx="2.5"/><path d="M8 21h8M12 17v4M12 13.5v-6m0 0-2.5 2.5M12 7.5l2.5 2.5"/>'),
  chat: svg('<path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.6A8 8 0 1 1 21 12Z"/>'),
  end: svg('<path d="M4 15.5c0-1 .3-2 1.2-2.5 4-2.3 9.6-2.3 13.6 0 .9.5 1.2 1.5 1.2 2.5v.7c0 .7-.6 1.2-1.3 1l-2.5-.6c-.5-.1-.8-.5-.8-1v-1.3a11 11 0 0 0-6.8 0v1.3c0 .5-.3.9-.8 1l-2.5.6c-.7.2-1.3-.3-1.3-1v-.7Z"/>'),
  check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  x: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  alert: svg('<path d="M12 8v5m0 3.5v.1M10.3 3.9 2.6 17.3A2 2 0 0 0 4.3 20.3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>'),
};

/** A plain yes or no question, in the app's own style. Resolves true or false. */
export function confirmBox({ title, text = '', yes = 'Yes', no = 'Cancel', danger = false }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'gate';
    wrap.innerHTML = `
      <div class="card dialog" role="alertdialog" aria-modal="true" aria-label="${esc(title)}">
        <h2>${esc(title)}</h2>
        <p class="muted">${esc(text)}</p>
        <div class="dialog-actions">
          <button class="btn" data-no>${esc(no)}</button>
          <button class="btn ${danger ? 'danger' : 'primary'}" data-yes>${esc(yes)}</button>
        </div>
      </div>`;
    document.body.append(wrap);
    wrap.querySelector('[data-yes]').focus();
    const done = (v) => { wrap.remove(); resolve(v); };
    wrap.addEventListener('click', (ev) => {
      if (ev.target === wrap || ev.target.closest('[data-no]')) done(false);
      else if (ev.target.closest('[data-yes]')) done(true);
    });
    wrap.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') done(false); });
  });
}

/** Tell the person what just happened. `lines` is a list of { text, warn }. */
export function tellBox({ title, lines = [], ok = 'Done' }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'gate';
    wrap.innerHTML = `
      <div class="card dialog" role="alertdialog" aria-modal="true" aria-label="${esc(title)}">
        <h2>${esc(title)}</h2>
        <ul>${lines.map((l) => `<li class="${l.warn ? 'warn' : ''}">${l.warn ? icon.alert : icon.check}<span>${esc(l.text)}</span></li>`).join('')}</ul>
        <div class="dialog-actions"><button class="btn primary" data-yes>${esc(ok)}</button></div>
      </div>`;
    document.body.append(wrap);
    wrap.querySelector('[data-yes]').focus();
    const done = () => { wrap.remove(); resolve(); };
    wrap.addEventListener('click', (ev) => { if (ev.target === wrap || ev.target.closest('[data-yes]')) done(); });
    wrap.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') done(); });
  });
}
