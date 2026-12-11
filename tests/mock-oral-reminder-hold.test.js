/* The mock oral reminder emails can be held by hand for a while. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

test('a hold stops the run before anything is claimed', () => {
  const src = read('../src/mockoral.js');
  assert.match(src, /const hold = await getSetting\('mockOralReminderHold', \{\}\);\s*if \(hold\?\.until && new Date\(hold\.until\)\.getTime\(\) > now\.getTime\(\)\) return 0;/);
  const routes = read('../src/routes/mockoral.js');
  assert.match(routes, /router\.get\('\/admin\/reminders', requireAdmin/);
  assert.match(routes, /router\.put\('\/admin\/reminders', requireAdmin/);
  assert.match(routes, /hours: z\.coerce\.number\(\)\.min\(0\)\.max\(168\)/);
  assert.match(routes, /setSetting\('mockOralReminderHold', until \? \{ until, reason: parsed\.data\.reason \} : \{\}, req\.user\.id\)/);
});
