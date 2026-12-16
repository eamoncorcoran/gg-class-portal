import fs from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import fsSync from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { config } from './src/config.js';
import { pool, one } from './src/db.js';
import { loadSession } from './src/session.js';
import { sameOrigin, errorHandler } from './src/middleware.js';
import authRoutes from './src/routes/auth.js';
import adminRoutes from './src/routes/admin.js';
import studentRoutes from './src/routes/student.js';
import settingsRoutes from './src/routes/settings.js';
import mediaRoutes, { resolveStored } from './src/routes/media.js';
import { warmAvatarThumbs } from './src/avatars.js';
import liveRoutes from './src/routes/live.js';
import { loadAccess } from './src/live/room.js';
import { getSpeechConfig } from './src/settings.js';
import { attachSpeechRelay } from './src/live/speech.js';
import calendarRoutes from './src/routes/calendar.js';
import zoomHookRoutes from './src/routes/zoomhook.js';
import { ensureAllWeeks } from './src/weeks.js';
import { startReminderScheduler, runReminderCycle } from './src/reminders.js';
import { startBackupScheduler } from './src/backup.js';
import { startZoomScheduler } from './src/zoomscheduler.js';
import { releaseInterruptedImports } from './src/zoomimport.js';
import { resumeMoves } from './src/lessonmoves.js';
import { resumeVideoImports, warmPending } from './src/courseimport.js';
import { refreshZoomApi } from './src/zoom.js';
import { refreshBunny } from './src/bunny.js';
import sraithRoutes from './src/routes/sraith.js';
import mockOralRoutes from './src/routes/mockoral.js';
import oralRoomRoutes from './src/routes/oralrooms.js';
import ciorcalRoutes from './src/routes/ciorcal.js';
import { warmSraithAudio } from './src/sraith.js';
import { startBoardNotifier } from './src/boardsweep.js';
import { fillZoomLinks } from './src/zoomlinks.js';
import { startMessageNotifier } from './src/messages.js';
import { returnWaitingHomework } from './src/pqhomework.js';
import hubRoutes from './src/routes/hub.js';
import { pastQuestionsProxy, pqPass } from './src/pqproxy.js';
import { wall, noIndex, ROBOTS_TXT } from './src/wall.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
/* Outbound connections: Node tries each address a host resolves to for half
   a second before moving on, and on a slow or VPN'd connection every attempt
   runs out before the handshake finishes, so fetch() reports a connect
   timeout while curl gets through. Three seconds per address is plenty and
   costs nothing when the network is quick. This is what made abair.ie look
   down when it was not. */
net.setDefaultAutoSelectFamilyAttemptTimeout(3000);

const app = express();

if (config.isProduction) {
  app.set('trust proxy', 1);
  /* Who is really asking.
     ------------------------------------------------------------------
     The host puts two proxies in front of this server, so the address one hop
     back is one of the host's own, drawn from a small pool. Every limit that
     counts by address was therefore counting the whole school as a handful of
     visitors, and a busy five minutes for everybody could shut out anybody.
     The outer proxy names the real visitor in a header of its own, which it
     overwrites on every request, so it cannot be forged from outside. */
  let told = false;
  app.use((req, _res, next) => {
    const real = String(req.headers['cf-connecting-ip'] || req.headers['true-client-ip'] || '').trim();
    if (!told) {
      told = true;
      const hops = String(req.headers['x-forwarded-for'] || '').split(',').filter((part) => part.trim()).length;
      console.log(`Visitor address: ${net.isIP(real) ? 'named by the proxy' : 'NOT named by the proxy, counting by the last hop'} (${hops} forwarded hops)`);
    }
    if (net.isIP(real)) Object.defineProperty(req, 'ip', { value: real, configurable: true, enumerable: true });
    next();
  });
}
await fs.mkdir(config.uploadDir, { recursive: true });
await fs.mkdir(config.privateUploadDir, { recursive: true });

app.disable('x-powered-by');
/* Not for search engines: said on every response, before anything else can answer. */
app.use(noIndex);
app.get('/robots.txt', (_req, res) => res.type('text/plain').send(ROBOTS_TXT));
/* Where the mock oral video connects: the LiveKit project named in the
   environment. LiveKit Cloud answers on the project's own address and hands the
   call to a regional one beside it, so both are named. */
function livekitHosts() {
  if (!config.livekit.url) return [];
  const { host } = new URL(config.livekit.url);
  const secure = config.livekit.url.startsWith('wss');
  const own = secure ? [`wss://${host}`, `https://${host}`] : [`ws://${host}`, `http://${host}`];
  return host.endsWith('.livekit.cloud') ? [...own, 'wss://*.livekit.cloud', 'https://*.livekit.cloud'] : own;
}

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      /* The chat widget on the Private message screen, and nothing else from
         outside. A third-party script can read whatever is on the page it runs
         on, which is why it is loaded on that one screen — the only screen in
         the portal that shows no student work, no feedback and no names but the
         reader's own. The session cookie is httpOnly, so it is out of reach of
         any script regardless. */
      /* The widget pulls in more than its own domain: Cloudflare Turnstile,
         which is the check the contact form renders behind, and GoHighLevel's
         session service. Without Turnstile the panel opens empty, which looks
         like the widget being broken rather than being blocked. */
      scriptSrc: ["'self'", 'https://*.leadconnectorhq.com', 'https://challenges.cloudflare.com'],
      /* The chat widget writes its own styles inline and pulls a font from
         bunny.net. Allowing inline styles is a genuine loosening — it is the one
         directive this widget costs us — but script injection, which is the
         attack that matters, stays blocked by scriptSrc above. */
      // The React hub loads its three faces from Google Fonts.
      styleSrc: ["'self'", "'unsafe-inline'", 'https://*.leadconnectorhq.com', 'https://fonts.bunny.net', 'https://fonts.googleapis.com'],
      // The interface sets a handful of computed style attributes (progress bar
      // widths, embed sizing). Without this they are silently dropped and the
      // affected controls render collapsed or uncoloured. Stylesheets and
      // <style> blocks stay restricted to same-origin by styleSrc above.
      styleSrcAttr: ["'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      fontSrc: ["'self'", 'data:', 'https://fonts.bunny.net', 'https://fonts.gstatic.com', 'https://*.leadconnectorhq.com'],
      // Bunny's upload endpoint: videos on the board go there straight from the
      // browser, signed by this server for one video at a time.
      connectSrc: ["'self'", 'https://*.leadconnectorhq.com', 'wss://*.leadconnectorhq.com',
        'https://*.msgsndr.com', 'https://video.bunnycdn.com', ...livekitHosts()],
      // Video players only. nocookie for YouTube so a class board is not
      // setting advertising cookies on students.
      frameSrc: ["'self'", 'https://www.loom.com', 'https://loom.com',
        'https://www.youtube-nocookie.com', 'https://www.youtube.com',
        'https://iframe.mediadelivery.net',
        'https://*.leadconnectorhq.com', 'https://challenges.cloudflare.com'],
      mediaSrc: ["'self'", 'blob:', 'https:'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      /* Nobody may frame the portal, except the hosts named in FRAME_ANCESTORS: the
         gg-hub shell on this machine frames the hub's own screens inside its own. */
      frameAncestors: process.env.FRAME_ANCESTORS ? process.env.FRAME_ANCESTORS.split(/\s+/).filter(Boolean) : ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));
/* A ceiling on crude abuse, and nothing more than that.
   ------------------------------------------------------------------
   Signing in and resetting a password are limited separately and far more
   tightly, in src/routes/auth.js, and those are the limits that matter for
   security. This one only exists to stop the API being hammered, so it is set
   where a real class cannot reach it.

   Per IP, which is the thing to be careful about here: a school shares one
   address, so a limit is not per person but per staffroom. A single screen of
   this app makes several requests, and a board full of posts asks for one
   photograph per author on top, so twenty people arriving at once is a few
   hundred requests in a minute quite legitimately. At 240 that was reachable by
   ordinary use, and being refused for using the app normally is worse than the
   abuse this guards against.

   It answers in JSON, like every other refusal here. Plain text left the client
   — which reads `error` out of a JSON body — with nothing to show but "Something
   went wrong", so the one message that needs to say "wait a moment and try
   again" was the one message that could not. */
/* The live classroom pages (the room, the console, the studio, the practice
   player) load Zoom's Meeting SDK from Zoom's CDN and talk to Zoom's media
   servers, and they carry their own inline scripts. They get their own policy,
   scoped to /live/, instead of loosening the portal's. The practice player is
   framed by the course page, so it may be framed by this site and nobody else. */
/* The grammar notes (web/public/grammar-notes) are drawn under a lesson's player
   in a frame of this site's own, so they may be framed by this site and nobody
   else. Their own files only: no inline script, no outside address. */
app.use('/grammar-notes', (req, res, next) => {
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self'",
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; '));
  res.removeHeader('X-Frame-Options');
  next();
});
app.use('/live', (req, res, next) => {
  /* "/live" itself (and "/live/") is the hub's own Live classroom page, not one of these; it keeps
     the hub's policy. Only the files in public/live get Zoom's. */
  if (req.path === '/' || req.path === '') return next();
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https://source.zoom.us",
    "style-src 'self' 'unsafe-inline' https://fonts.bunny.net https://source.zoom.us",
    "font-src 'self' data: https://fonts.bunny.net",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: data:",
    /* zoom.us itself as well as *.zoom.us: a wildcard does not match the bare
       domain, and the SDK's very first call is to https://zoom.us/api/v1/wc/info.
       With only the wildcard that call is blocked and every join dies with a
       bare "connection error" before the signature is even looked at. */
    "connect-src 'self' ws: wss: https://zoom.us wss://zoom.us https://*.zoom.us wss://*.zoom.us https://source.zoom.us",
    "worker-src 'self' blob:",
    "frame-src 'self' https://zoom.us https://*.zoom.us",
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; '));
  res.removeHeader('X-Frame-Options');
  /* room.html is the one page that actually renders the Zoom video: the
     Meeting SDK decodes it through WebAssembly, and that decoder needs
     SharedArrayBuffer, which a browser only hands out on a "cross-origin
     isolated" page. Without these two headers the join still succeeds, the
     controls still work, but the video tile itself is just black behind
     whatever is drawn over it — which reads as "the class is live but I see
     nothing", exactly the shape of this bug. Scoped to room.html alone,
     because the other three pages carry no Zoom video and isolating them too
     would only add a way for some other cross-origin resource to break. */
  // req.originalUrl, not req.path: this middleware is mounted at '/live', and
  // Express rewrites req.path to be relative to the mount point inside it
  // (the same way a Router strips its own prefix) — a check against the full
  // '/live/room.html' string here would silently never match.
  if (req.originalUrl.split('?')[0] === '/live/room.html') {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  }
  next();
});

/* The past-questions service, passed straight through. Ahead of the rate limit
   (a page of a paper is dozens of question crops, and a staffroom shares one
   address), ahead of the body parsers (the request body streams up as it is),
   and ahead of the hub's own /api routes, since four of its paths are /api/*
   and would otherwise be answered 404 here. Without PQ_SERVICE_URL every one of
   those paths is a 503 that says so. */
/* The wall goes up here, ahead of everything that hands out content: the
   past questions, the uploads, the API and the static files. It needs the
   cookie and nothing else, so the cookie parser moves up with it; neither of
   them reads the request body, which the proxy below still gets as a stream. */
app.use(cookieParser());
app.use(wall);
app.get('/api/pq-pass/:pass', pqPass);
app.use(pastQuestionsProxy());

app.use(rateLimit({
  windowMs: 60 * 1000,
  // A whole class can sit behind one school address, each loading pages at once.
  limit: 1500,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === '/api/health',
  message: { error: 'Too many requests in a short time. Wait a moment and try again.' },
}));
/* Ahead of the JSON parser: verifying Zoom's signature needs the bytes they
   actually sent, and a re-serialised object is not those bytes. */
app.use('/api/zoom/webhook', zoomHookRoutes);
// A recorded practice attempt is a few megabytes of audio in a JSON body.
app.use('/api/live/analyze', express.json({ limit: '6mb' }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: false, limit: '2mb' }));
app.use(loadSession);
app.use('/uploads', express.static(config.uploadDir, {
  fallthrough: false,
  maxAge: config.isProduction ? '7d' : 0,
  setHeaders(res, filePath) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const extension = path.extname(filePath).toLowerCase();
    const inline = new Set(['.png','.jpg','.jpeg','.webp','.gif','.pdf']).has(extension);
    res.setHeader('Content-Disposition', inline ? 'inline' : 'attachment');
  },
}));
app.use(sameOrigin);

const appVersion = JSON.parse(await fs.readFile(path.join(__dirname, 'package.json'), 'utf8')).version;

app.get('/api/health', async (_req, res) => {
  try {
    await one('SELECT 1 ok');
    res.json({ ok: true, database: true, version: appVersion });
  } catch {
    res.status(503).json({ ok: false, database: false });
  }
});
app.post('/api/admin/reminders/run', async (req, res, next) => {
  try {
    if (!req.user || req.user.role !== 'admin') return res.status(403).json({ error: 'Administrator access required.' });
    await runReminderCycle();
    res.json({ ok: true });
  } catch (error) { next(error); }
});

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/settings', settingsRoutes);
// Everything the React hub's Home, Courses, Community and Live screens read, in one JSON.
app.use('/api/hub', hubRoutes);
app.use('/api/media', mediaRoutes);
// The live classroom: the room, the questions, the studio's lessons, the mic.
app.use('/api/live', liveRoutes);
// The Sraith Pictiúr revision section, for the Irish for Primary Teaching class.
app.use('/api/sraith', sraithRoutes);
// The rooms the orals are held in. First, because its addresses sit inside the booking router's.
app.use('/api/mock-oral', oralRoomRoutes);
app.use('/api/mock-oral', mockOralRoutes);
// Ciorcal cainte: the conversation circle that runs itself.
app.use('/api/ciorcal', ciorcalRoutes);
// Calendar apps subscribe with no cookies, so this one authenticates by URL token.
app.use('/calendar', calendarRoutes);

// An unmatched /api path must not fall through to the app shell, otherwise the
// browser receives HTML where it expects JSON and reports a parsing error.
app.use('/api/{*splat}', (_req, res) => res.status(404).json({ error: 'Not found.' }));

const publicDir = path.join(__dirname, 'public');
/* Assets are cached hard, and the page that names them is not.
   ------------------------------------------------------------------
   These were both cached for an hour, and index.html asked for a bare /app.js.
   So for an hour after every deploy people kept running the previous
   JavaScript: a fix would go out, the person who asked for it would look, and
   nothing would have changed. Worse, a browser could hold new HTML against old
   JavaScript, which is a combination nobody has ever tested.

   The version goes in the query string, so a deploy changes the address and the
   browser has no cached copy to reach for. That makes the long cache on the
   assets safe rather than dangerous — the only thing that must always be fresh
   is the small page that names them. */
const ASSET_VERSION = process.env.npm_package_version || String(Date.now());

/* The new hub: a React app built into web/dist by the Dockerfile.
   ------------------------------------------------------------------
   It is served when the build is there and NEW_UI is not "0". The old
   interface stays at /legacy either way, so anybody who needs it back is one
   address away, and NEW_UI=0 puts it back at the root for everybody without a
   rebuild. The React build names its assets by content hash (/assets/x-HASH.js),
   so they are cached for a year and only index.html, which names them, must
   stay fresh. */
const webDist = path.join(__dirname, 'web', 'dist');
const NEW_UI = process.env.NEW_UI !== '0' && fsSync.existsSync(path.join(webDist, 'index.html'));
console.log(NEW_UI ? 'Serving the React hub from web/dist (old interface at /legacy)' : 'Serving the old interface at the root');

if (NEW_UI) {
  app.use(express.static(webDist, {
    index: false,
    maxAge: config.isProduction ? '1h' : 0,
    setHeaders(res, filePath) {
      if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
      else if (filePath.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    },
  }));
}

app.use(express.static(publicDir, {
  maxAge: config.isProduction ? '1h' : 0,
  // The page itself is served below, not from here.
  index: false,
  // No "/live" -> "/live/" redirect: "/live" is a page of the hub, the folder is only its files.
  redirect: false,
  setHeaders(res, filePath) {
    // Every page, not only the shell: the live room is a page in its own
    // right, framed by the portal, and a student who loaded it before a fix
    // went out kept the old one for an hour. no-cache still uses the ETag,
    // so an unchanged page costs a 304 and nothing more.
    if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
    // The mock oral rooms are a few small files that import each other by name,
    // so none of them can carry a version. An examiner must never be on last week's.
    if (filePath.includes(`${path.sep}oral${path.sep}`) || filePath.includes(`${path.sep}ciorcal${path.sep}`)) res.setHeader('Cache-Control', 'no-cache');
  },
}));

const pageHtml = (file) => fsSync.readFileSync(path.join(publicDir, file), 'utf8')
  .replace(/(["'])(\/(?:mock-oral\.js|app\.js|styles\.css))\1/g, `$1$2?v=${ASSET_VERSION}$1`);
const indexHtml = () => pageHtml('index.html');
const reactHtml = () => fsSync.readFileSync(path.join(webDist, 'index.html'), 'utf8');

/* Read once in production, where the file cannot change under a running
   container, and every time in development so an edit shows up on reload. */
let cachedIndex = null;
let cachedReact = null;
function sendShell(res, react) {
  let html;
  if (react) {
    if (!cachedReact || !config.isProduction) cachedReact = reactHtml();
    html = cachedReact;
  } else {
    if (!cachedIndex || !config.isProduction) cachedIndex = indexHtml();
    html = cachedIndex;
  }
  res.setHeader('Cache-Control', 'no-cache');
  res.type('html').send(html);
}

/* Links in email, which the React app must keep answering.
   ------------------------------------------------------------------
   src/email.js is unchanged by the move to the new interface, so the addresses
   it hands out are the old interface's, all query strings on the root:

     /?go=tracker                  the homework tracker (reminder emails)
     /?go=calendar                 the class calendar (date-change emails)
     /?go=assignment&id=<uuid>     one assignment (new-homework emails)
     /?reset=<token>               the password-reset form (forgot-password email)
     /?go=mockoral                 redirected below to /mock-oral
     /mock-oral?b=<token>          a student's own booking, public page (confirmation email)

   The React app reads `go`, `id` and `reset` off the root URL, opens the
   screen, and takes them out of the address bar. The one-off /mock-oral case is
   handled by the server, below. */

/* The mock oral booking page. It is a page of its own, outside the portal, so
   a student can book from a link without signing in to anything.

   The React hub has a signed-in student page at the same address, so who gets
   which is decided here: a request carrying ?b= (the manage link from a
   confirmation email) or arriving with no valid session gets the public booking
   page; a signed-in person gets the hub, whose own page knows what to do. */
let cachedBooking = null;
app.get('/mock-oral', (req, res, next) => {
  if (NEW_UI && req.user && !('b' in req.query)) return next();
  if (!cachedBooking || !config.isProduction) cachedBooking = pageHtml('mock-oral.html');
  res.setHeader('Cache-Control', 'no-cache');
  res.type('html').send(cachedBooking);
});

/* The mock oral rooms: three pages of their own, like the booking page.
     /mock-oral/room?b=<token>       a student's waiting room and oral
     /mock-oral/examiner?k=<key>     an examiner's room
     /mock-oral/rooms/<day>          the teacher's view of the day, signed in
   The first two carry their own key and need no sign-in. */
const oralPage = (file) => (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  // The keys are in the address, so the address goes nowhere else.
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.type('html').send(fsSync.readFileSync(path.join(publicDir, 'oral', file), 'utf8'));
};
/*   /mock-oral/join                 the shared link: a student or an examiner, sent on to one of the two above */
app.get('/mock-oral/join', oralPage('join.html'));
app.get('/mock-oral/room', oralPage('room.html'));
app.get('/mock-oral/examiner', oralPage('examiner.html'));
app.get('/mock-oral/rooms/:dayId', (req, res, next) => {
  if (req.user?.role !== 'admin') return res.redirect(302, '/');
  return oralPage('rooms.html')(req, res, next);
});
/* Ciorcal cainte: the conversation circle. Two pages of their own.
     /ciorcal            the one link for everybody: name and email, then the whole evening
     /ciorcal/manage     the teacher's dashboard, signed in */
const ciorcalPage = (file) => (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.type('html').send(fsSync.readFileSync(path.join(publicDir, 'ciorcal', file), 'utf8'));
};
app.get('/ciorcal', ciorcalPage('room.html'));
app.get('/ciorcal/manage', (req, res, next) => {
  if (req.user?.role !== 'admin') return res.redirect(302, '/');
  /* The dashboard is drawn inside the teacher console, in a frame of this
     site's own, so it may be framed by this site and nobody else. */
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data:",
    "media-src 'self' blob: https:",
    "connect-src 'self'",
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; '));
  res.removeHeader('X-Frame-Options');
  return ciorcalPage('manage.html')(req, res, next);
});
/* LiveKit's browser library, straight from the package the server already has. */
app.get('/oral/livekit-client.js', (_req, res) => {
  res.setHeader('Cache-Control', config.isProduction ? 'public, max-age=86400' : 'no-cache');
  res.type('js').sendFile(path.join(__dirname, 'node_modules', 'livekit-client', 'dist', 'livekit-client.umd.js'));
});

/* The old interface, kept at /legacy for as long as the new one is settling
   in. Its assets are absolute paths (/app.js, /styles.css, /icons/...), so the
   same shell works from here unchanged. */
app.get(['/legacy', '/legacy/{*splat}'], (_req, res) => sendShell(res, false));

app.get('/{*splat}', (req, res) => {
  // The link first given out for mock orals went through the portal's sign-in.
  if (req.query.go === 'mockoral') return res.redirect(302, '/mock-oral');
  /* A file that is not there is not a page: /live/x.html, /icons/x.svg or a
     stale /assets/x-HASH.js that reached this far should say 404, not hand
     back the shell as if it were the thing asked for. */
  if (NEW_UI && /\.[a-z0-9]{1,8}$/i.test(req.path)) return res.status(404).json({ error: 'Not found.' });
  return sendShell(res, NEW_UI);
});

app.use(errorHandler);

async function start() {
  await pool.query('SELECT 1');
  await ensureAllWeeks();
  startReminderScheduler();
  startBackupScheduler();
  // Before the Zoom sweep starts, since it moves recordings to Bunny when it is set.
  await refreshBunny();
  // Before the sweep starts: an upload the last restart cut off is handed back to it.
  await releaseInterruptedImports()
    .then((count) => { if (count) console.log(`Released ${count} recording import(s) cut off by a restart`); })
    .catch((error) => console.error('Could not release interrupted recording imports', error?.message));
  await refreshZoomApi();
  startZoomScheduler();
  // Once Zoom and Bunny are both read: lesson recordings being moved off their Zoom links carry on.
  resumeMoves()
    .then((state) => { if (state.interrupted || state.pending) console.log(`Lesson video moves: ${state.interrupted} cut off by the restart, ${state.pending} carrying on`); })
    .catch((error) => console.error('Could not resume lesson video moves', error?.message));
  // Videos of an imported course (Hibernia) still being copied into the library carry on.
  resumeVideoImports()
    .then((pending) => { if (pending) console.log(`Course video imports: ${pending} carrying on`); })
    .catch((error) => console.error('Could not resume course video imports', error?.message));
  // Imported videos not yet on the delivery network are fetched onto it, three minutes after boot.
  setTimeout(() => { warmPending().catch((error) => console.error('Warming imported videos failed', error?.message)); }, 3 * 60 * 1000).unref?.();
  // Lessons copied to Bunny before their Zoom link was kept are given it, two minutes after boot and then daily.
  const sweepZoomLinks = () => fillZoomLinks()
    .then((r) => { if (r.filled) console.log(`Zoom links filled in on ${r.filled} lesson(s)`); })
    .catch((error) => console.error('Zoom link sweep failed', error?.message));
  setTimeout(sweepZoomLinks, 2 * 60 * 1000).unref?.();
  setInterval(sweepZoomLinks, 24 * 60 * 60 * 1000).unref?.();
  // Every Sraith sentence spoken once and kept on disk, a minute after boot.
  setTimeout(() => { warmSraithAudio().catch((error) => console.error('Sraith audio warm-up failed', error?.message)); }, 60 * 1000).unref?.();
  // Small copies of the profile pictures already on disk, two minutes after boot.
  setTimeout(() => {
    warmAvatarThumbs({ resolve: resolveStored })
      .then((made) => { if (made) console.log(`Made ${made} small profile picture${made === 1 ? '' : 's'}`); })
      .catch((error) => console.error('Profile picture warm-up failed', error?.message));
  }, 2 * 60 * 1000).unref?.();
  // Scheduled board posts become visible by the clock passing rather than by
  // anything running, so without this nothing would notice they had appeared.
  startBoardNotifier();
  // Private messages: whoever was written to is emailed, a minute or two later, unless they have read it by then.
  startMessageNotifier();
  /* Past question homework that was handed in and is still waiting (from before
     it was marked on the spot, or because the marker could not be reached at
     the time) is marked against the scheme and returned: a minute after
     start-up, then every quarter of an hour. */
  const sweepHomework = () => returnWaitingHomework()
    .then((done) => { if (done.returned) console.log(`Marked and returned ${done.returned} past question homework`); })
    .catch((error) => console.error('Past question homework sweep failed', error?.message));
  setTimeout(sweepHomework, 60 * 1000).unref?.();
  setInterval(sweepHomework, 15 * 60 * 1000).unref?.();
  await loadAccess();
  await getSpeechConfig();
  const server = app.listen(config.port, () => {
    console.log(`Gaeilgeoir Guides Student Support running at ${config.appUrl}`);
  });
  /* The live room holds thousands of idle event streams open and takes video
     uploads that run for minutes. Node's defaults would hang up on both. */
  server.keepAliveTimeout = 75000;
  server.headersTimeout = 80000;
  server.requestTimeout = 0;
  attachSpeechRelay(server);
}

start().catch((error) => {
  console.error('Application startup failed', error);
  process.exit(1);
});

export default app;
