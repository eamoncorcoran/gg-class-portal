/* The hub offline: it opens without a connection, shows the private messages as
   they were, keeps replies written then, and sends them when the connection is back. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

test('the worker keeps the shell, the code and the data the hub needs to open', () => {
  const sw = read('../web/public/sw.js');
  assert.match(sw, /request\.mode === 'navigate'/);
  assert.match(sw, /networkFirst\(request, SHELL\)/);
  for (const path of ['/api/auth/me', '/api/hub/export', '/api/admin/messages/x', '/api/student/messages', '/data.json', '/subjects/irish/data.json', '/assets/index-abc.js']) {
    const kept = /^\/assets\//.test(path) ? /\/\^\\\/assets\\\/\// : null;
    if (kept) assert.match(sw, kept);
  }
  assert.match(sw, /\/\^\\\/api\\\/\(admin\|student\)\\\/messages/);
  assert.match(sw, /\/\^\\\/api\\\/auth\\\/me\$\//);
  assert.match(sw, /\/\^\\\/api\\\/hub\\\/export\$\//);
  // only GETs, and only a good answer is kept
  assert.match(sw, /if \(request\.method !== 'GET'\) return;/);
  assert.match(sw, /if \(fresh\.ok\) cache\.put\(key, fresh\.clone\(\)\);/);
  // a copy served offline says so
  assert.match(sw, /X-Hub-Offline/);
  // signing out clears it
  assert.match(sw, /event\.data\.type === 'clear'/);
});

test('the worker is registered at boot and open to anybody, like the rest of the code', () => {
  assert.match(read('../web/src/main.tsx'), /navigator\.serviceWorker\.register\("\/sw\.js"\)/);
  assert.match(read('../src/wall.js'), /'\/sw\.js',/);
  assert.match(read('../web/src/lib/portal.ts'), /postMessage\(\{ type: "clear" \}\)/);
  assert.match(read('../web/src/lib/portal.ts'), /localStorage\.removeItem\("gg\.outbox"\)/);
});

test('a reply written without a connection is kept and sent when it is back', () => {
  const messages = read('../web/src/lib/messages.ts');
  assert.match(messages, /if \(!isOnline\(\)\) \{\s*queueReply\(path, out\.body\);\s*return null;/);
  assert.match(messages, /if \(!isNetworkFailure\(e\)\) throw e;\s*queueReply\(path, out\.body\);/);
  // files and voice notes are not kept: the thread says so
  assert.match(messages, /a file or a voice note needs a connection/);
  const outbox = read('../web/src/lib/outbox.ts');
  assert.match(outbox, /window\.addEventListener\("online", changed\)/);
  assert.match(outbox, /document\.visibilityState === "visible" && flush\(\)/);
  // a refusal by the hub is kept with its reason; a missing network stops the run and tries later
  assert.match(outbox, /if \(isNetworkFailure\(e\)\) break;/);
  assert.match(outbox, /error: \(e as Error\)\.message/);
});

test('both conversations draw what is waiting and say when it will go', () => {
  for (const file of ['../web/src/pages/teach/messages-section.tsx', '../web/src/pages/student/message-page.tsx']) {
    const src = read(file);
    assert.match(src, /usePending\(/, file);
    assert.match(src, /queuedMessage\(q, (true|false)\)/, file);
    assert.match(src, /when you are back online/, file);
    assert.match(src, /if \(message\) setData/, file);
  }
  const thread = read('../web/src/components/app/message-thread.tsx');
  assert.match(thread, /Will send when you are back online/);
  assert.match(thread, /Not sent: \$\{m\.pendingError\}/);
  // no em dashes in anything a person reads
  for (const file of ['../web/public/sw.js', '../web/src/lib/outbox.ts', '../web/src/lib/messages.ts', '../web/src/pages/teach/messages-section.tsx', '../web/src/pages/student/message-page.tsx']) {
    assert.ok(!/—/.test(read(file)), `${file} has an em dash`);
  }
});
