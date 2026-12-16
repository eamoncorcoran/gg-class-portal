import test from 'node:test';
import assert from 'node:assert/strict';
import { timeline } from '../src/ciorcalgroups.js';
import { deviceName, summarise, summaryPdf } from '../src/ciorcalreport.js';

/* An evening at 19:00: a 60 s video, then two chats of 5 minutes with a 30 s countdown. */
const startsAt = new Date('2027-01-14T19:00:00Z').getTime();
const base = { title: 'Ciorcal tástála', startsAt, rounds: 2, roundSeconds: 300, wrapSeconds: 30, intro: { seconds: 60 }, outro: null };
const session = { ...base, line: timeline(base) };
const chat1 = startsAt + 60 * 1000;
const chat2 = chat1 + (300 + 30 + 12) * 1000;
const at = (ms) => new Date(ms).toISOString();
const people = ['Aoife', 'Brian', 'Ciara', 'Dónal', 'Eimear'].map((name, i) => ({
  id: `p${i + 1}`, name, email: `${name}@example.test`, joined_at: at(startsAt - 60000), survey: i === 0 ? { best: 'Ag caint', again: 'yes' } : null,
}));
people[4].joined_at = at(chat1 + 120 * 1000); // Eimear comes two minutes into chat 1

const log = [
  // chat 1: Aoife+Brian, Ciara+Dónal; Eimear joins the first pair at two minutes; Dónal drops at four
  { at: at(chat1), round: 1, kind: 'groups', person_id: null, data: { groups: [['p1', 'p2'], ['p3', 'p4']] } },
  { at: at(chat1 + 120000), round: 1, kind: 'groups', person_id: null, data: { groups: [['p1', 'p2', 'p5'], ['p3', 'p4']] } },
  { at: at(chat1 + 240000), round: 1, kind: 'dropped', person_id: 'p4', data: {} },
  { at: at(chat1 + 240000), round: 1, kind: 'groups', person_id: null, data: { groups: [['p1', 'p2', 'p5', 'p3'].slice(0, 3), ['p3']] } },
  { at: at(chat1 + 330000), round: 1, kind: 'groups', person_id: null, data: { groups: [] } },
  // chat 2: Aoife+Ciara for the whole of it, and nothing written at its end (a restart): it stops at the countdown's end
  { at: at(chat2), round: 2, kind: 'groups', person_id: null, data: { groups: [['p1', 'p3'], ['p2', 'p5']] } },
  // trouble
  { at: at(startsAt - 30000), round: 0, kind: 'media', person_id: 'p3', data: { camera: false, microphone: true, why: 'NotAllowedError', device: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1' } },
  { at: at(startsAt + 30000), round: 0, kind: 'media_fixed', person_id: 'p3', data: {} },
  { at: at(chat2 + 60000), round: 2, kind: 'call_lost', person_id: 'p2', data: {} },
  { at: at(chat2 + 90000), round: 2, kind: 'call_lost', person_id: 'p2', data: {} },
  { at: at(chat2 + 100000), round: 2, kind: 'asked_to_move', person_id: 'p5', data: {} },
];

test('talking time is the time spent in a group of two or more', () => {
  const s = summarise(session, people, log);
  const by = Object.fromEntries(s.persons.map((p) => [p.name, p]));
  assert.equal(by.Aoife.talkMs, 330000 + 330000);
  assert.equal(by.Eimear.talkMs, 210000 + 330000, 'from when she was put in a group');
  assert.equal(by['Dónal'].talkMs, 240000, 'until the drop');
  assert.equal(by.Ciara.talkMs, 240000 + 330000, 'alone after her partner dropped, then all of chat 2');
  assert.equal(by.Aoife.chats, 2);
  assert.equal(by['Dónal'].chats, 1);
});

test('a chat with no closing note stops at the end of its countdown, not later', () => {
  const s = summarise(session, people, log);
  assert.equal(s.rounds[1].groups.find((g) => g.names.includes('Aoife')).ms, 330000);
});

test('the matches of each chat are listed with who was in them', () => {
  const s = summarise(session, people, log);
  assert.deepEqual(s.rounds[0].groups.map((g) => g.names.join('+')).sort(), ['Aoife+Brian', 'Aoife+Brian+Eimear', 'Ciara+Dónal'].sort());
  assert.deepEqual(s.persons.find((p) => p.name === 'Aoife').partners.filter((p) => p.round === 2).map((p) => p.name), ['Ciara']);
});

test('technical issues say who, what, and whether it was fixed', () => {
  const s = summarise(session, people, log);
  const hard = s.issues.filter((i) => !i.soft);
  const ciara = hard.find((i) => i.name === 'Ciara');
  assert.match(ciara.text, /^Camera not working \(blocked in the browser\); fixed after 1 min; iPhone, Safari$/);
  assert.match(hard.find((i) => i.name === 'Dónal').text, /Connection dropped during chat 1/);
  assert.equal(hard.find((i) => i.name === 'Brian').times, 2, 'the same trouble twice is one line');
  assert.equal(s.totals.withIssues, 3);
  assert.ok(s.issues.some((i) => i.soft && i.name === 'Eimear' && /Joined late/.test(i.text)));
  assert.equal(s.persons.find((p) => p.name === 'Eimear').askedToMove, 1);
});

test('somebody who never talked is noted, and an empty evening still adds up', () => {
  const lonely = summarise(session, [...people, { id: 'p9', name: 'Zara', email: 'z@example.test', joined_at: at(startsAt - 1000), survey: null }], log);
  assert.ok(lonely.issues.some((i) => i.name === 'Zara' && /never in a chat/.test(i.text)));
  const empty = summarise(session, [], []);
  assert.equal(empty.totals.joined, 0);
  assert.equal(empty.totals.averageMs, 0);
});

test('the device is named plainly', () => {
  assert.equal(deviceName('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0 Safari/537.36'), 'Windows, Chrome');
  assert.equal(deviceName('Mozilla/5.0 (iPhone) AppleWebKit Instagram 331.0'), 'iPhone, inside Instagram');
});

test('the summary is laid out as a PDF', async () => {
  const pdf = await summaryPdf(summarise(session, people, log));
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.ok(pdf.length > 3000);
  const blank = await summaryPdf(summarise(session, [], []));
  assert.equal(blank.subarray(0, 5).toString(), '%PDF-');
});
