import 'dotenv/config';
import path from 'node:path';

function bool(value, fallback = false) {
  if (value == null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

function integer(value, fallback) {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const config = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: integer(process.env.PORT, 3000),
  appUrl: (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, ''),
  databaseUrl: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/gaeilgeoir_support',
  databaseSsl: bool(process.env.DATABASE_SSL, false),
  sessionCookieName: process.env.SESSION_COOKIE_NAME || 'gg_session',
  sessionDays: integer(process.env.SESSION_DAYS, 90),
  encryptionKey: process.env.APP_ENCRYPTION_KEY || '',
  /* Two providers, two jobs. Claude writes the feedback drafts because the voice
     they are written in was measured and is held in draftprompts.js; OpenAI stays
     for dictation and transcription, which has no Anthropic equivalent. */
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
  anthropicModel: process.env.ANTHROPIC_MODEL || 'claude-opus-5',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiModel: process.env.OPENAI_MODEL || 'gpt-5.6',
  /* Bunny Stream holds the class recordings. The library key uploads; the token
     key signs playback URLs so a forwarded embed link is useless. */
  bunny: {
    libraryId: process.env.BUNNY_LIBRARY_ID || '',
    apiKey: process.env.BUNNY_API_KEY || '',
    tokenKey: process.env.BUNNY_TOKEN_KEY || '',
    // How long a playback link stays good. Longer than any class recording, so
    // nobody is cut off two thirds of the way through.
    tokenHours: integer(process.env.BUNNY_TOKEN_HOURS, 6),
  },
  /* A Zoom Server-to-Server OAuth app. Read-only: it lists recordings and
     downloads them, and never deletes anything. */
  zoom: {
    accountId: process.env.ZOOM_ACCOUNT_ID || '',
    clientId: process.env.ZOOM_CLIENT_ID || '',
    clientSecret: process.env.ZOOM_CLIENT_SECRET || '',
    webhookSecret: process.env.ZOOM_WEBHOOK_SECRET || '',
  },
  /* LiveKit carries the video for mock oral rooms: each examiner's room is a
     LiveKit room, and this server hands out the short-lived passes into it.
     Unset, rooms cannot be switched on and nothing else changes. */
  livekit: {
    url: (process.env.LIVEKIT_URL || '').replace(/\/$/, ''),
    apiKey: process.env.LIVEKIT_API_KEY || '',
    apiSecret: process.env.LIVEKIT_API_SECRET || '',
  },
  /* The code examiners type on the shared mock oral link to reach their rooms.
     It is a setting, never in the code: this repository is public. Unset,
     examiners can only come in by the private link in their invitation. */
  mockOralExaminerCode: (process.env.MOCK_ORAL_EXAMINER_CODE || '').trim(),
  uploadDir: path.resolve(process.env.UPLOAD_DIR || './uploads'),
  /* Student work and teacher voice notes never go in uploadDir, because that
     directory is served publicly for assignment resources. They live here and
     are only ever reached through the authenticated media routes. */
  privateUploadDir: path.resolve(process.env.PRIVATE_UPLOAD_DIR || './uploads-private'),
  maxUploadMb: integer(process.env.MAX_UPLOAD_MB, 20),
  emailProvider: process.env.EMAIL_PROVIDER || 'console',
  emailFromName: process.env.EMAIL_FROM_NAME || 'Gaeilgeoir Guides',
  emailFromAddress: process.env.EMAIL_FROM_ADDRESS || 'support@gaeilgeoirguides.com',
  emailReplyTo: process.env.EMAIL_REPLY_TO || process.env.EMAIL_FROM_ADDRESS || 'support@gaeilgeoirguides.com',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: integer(process.env.SMTP_PORT, 587),
    secure: bool(process.env.SMTP_SECURE, false),
    user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASSWORD || '',
  },
  ghlEmailWebhookUrl: process.env.GHL_EMAIL_WEBHOOK_URL || '',
  reminderCron: process.env.REMINDER_CRON || '*/5 * * * *',
  /* Only scheduled posts wait on this — one written and published now is emailed
     by the route that made it — so five minutes late is five minutes on a post
     that was set to appear at a particular time anyway. */
  boardEmailCron: process.env.BOARD_EMAIL_CRON || '*/5 * * * *',
  /* A backstop on the whole day's sending, not a policy. Set well above a normal
     day, so reaching it means something has gone wrong rather than busy. Zero
     switches it off. */
  emailDailyCap: Number(process.env.EMAIL_DAILY_CAP ?? 150),
  /* On by default in production: a backup nobody remembered to switch on is the
     one you find out about the night you need it. */
  backupEnabled: bool(process.env.BACKUP_ENABLED, (process.env.NODE_ENV || 'development') === 'production'),
  backupCron: process.env.BACKUP_CRON || '15 3 * * *',
  backupDir: path.resolve(process.env.BACKUP_DIR || './backups'),
  /* Where the nightly backup is copied to, off the machine it came from. Any
     S3-compatible storage; empty means local-only, which is the old behaviour. */
  /* Where the nightly backup is emailed, for a deployment with no object
     storage. Off the machine, using an inbox that already exists. */
  backupEmailTo: process.env.BACKUP_EMAIL_TO || '',
  /* Where a withdrawal notice goes. Falls back to the reply-to address, which is
     already the inbox students' replies land in, so this works without being
     set at all. */
  withdrawalNoticeTo: process.env.WITHDRAWAL_NOTICE_TO || '',
  offsite: {
    endpoint: process.env.BACKUP_S3_ENDPOINT || '',
    bucket: process.env.BACKUP_S3_BUCKET || '',
    keyId: process.env.BACKUP_S3_KEY_ID || '',
    secret: process.env.BACKUP_S3_SECRET || '',
    region: process.env.BACKUP_S3_REGION || 'auto',
    prefix: process.env.BACKUP_S3_PREFIX || '',
  },
  backupKeepDays: integer(process.env.BACKUP_KEEP_DAYS, 14),
  defaultTimezone: process.env.DEFAULT_TIMEZONE || 'Europe/Dublin',
  isProduction: (process.env.NODE_ENV || 'development') === 'production',
});
