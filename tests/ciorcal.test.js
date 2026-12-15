import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GAP_SECONDS, dropOut, emptyPlan, formRound, groupOf, phaseAt, place, planFromJson, planToJson, reassign, timeline,
} from '../src/ciorcalgroups.js';

const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const sizes = (plan) => [...plan.groups.values()].map((group) => group.members.length).sort();
const everyoneOnce = (plan, people) => {
  const seen = [...plan.groups.values()].flatMap((group) => group.members).sort();
  assert.deepEqual(seen, [...people].sort());
  for (const id of people) assert.ok(groupOf(plan, id).members.includes(id));
};

test('the evening is laid out from the start time alone', () => {
  const session = {
    startsAt: '2026-12-20T19:00:00Z', intro: { seconds: 120 }, outro: { seconds: 60 },
    rounds: 3, roundSeconds: 480, wrapSeconds: 30,
  };
  const line = timeline(session);
  const t0 = Date.parse(session.startsAt);
  assert.equal(line.startsAt, t0);
  assert.deepEqual(line.steps.map((step) => step.phase),
    ['intro', 'talk', 'wrap', 'gap', 'talk', 'wrap', 'gap', 'talk', 'wrap', 'gap', 'outro']);
  assert.equal(line.endsAt, t0 + (120 + 3 * (480 + 30 + GAP_SECONDS) + 60) * 1000);
  assert.equal(phaseAt(line, t0 - 1).phase, 'lobby');
  assert.equal(phaseAt(line, t0).phase, 'intro');
  assert.deepEqual([phaseAt(line, t0 + 120000).phase, phaseAt(line, t0 + 120000).round], ['talk', 1]);
  assert.equal(phaseAt(line, t0 + (120 + 480) * 1000).phase, 'wrap');
  assert.equal(phaseAt(line, t0 + (120 + 510) * 1000).phase, 'gap');
  assert.equal(phaseAt(line, line.endsAt).phase, 'survey');
});

test('with no videos the first chat starts at the start time', () => {
  const line = timeline({ startsAt: '2026-12-20T19:00:00Z', intro: {}, outro: {}, rounds: 1, roundSeconds: 60, wrapSeconds: 0 });
  assert.deepEqual(line.steps.map((step) => step.phase), ['talk', 'gap']);
});

test('pairs, with one three when the count is odd', () => {
  for (let n = 2; n <= 41; n += 1) {
    const plan = formRound(emptyPlan(), ids(n));
    everyoneOnce(plan, ids(n));
    const expected = n % 2 ? [...Array((n - 3) / 2).fill(2), 3] : Array(n / 2).fill(2);
    assert.deepEqual(sizes(plan), expected, `${n} people`);
  }
});

test('one person alone waits, and the next to arrive joins them', () => {
  const plan = formRound(emptyPlan(), ['a']);
  assert.deepEqual(sizes(plan), [1]);
  place(plan, 'b');
  assert.deepEqual(groupOf(plan, 'a').members, ['a', 'b']);
  place(plan, 'c');
  assert.deepEqual(sizes(plan), [3]);
  // A fourth cannot make a four: the three gives one up.
  const told = place(plan, 'd');
  assert.deepEqual(sizes(plan), [2, 2]);
  assert.deepEqual(told.map((entry) => entry.kind), ['moved']);
});

test('new partners each chat while there are new people to meet', () => {
  const plan = emptyPlan();
  const people = ids(8);
  const pairs = new Set();
  for (let round = 0; round < 4; round += 1) {
    formRound(plan, people);
    for (const group of plan.groups.values()) {
      const key = [...group.members].sort().join('+');
      assert.ok(!pairs.has(key), `round ${round + 1} repeated ${key}`);
      pairs.add(key);
    }
  }
});

test('a partner who drops off: the one left is moved to another group', () => {
  const plan = formRound(emptyPlan(), ids(4));
  const [first] = [...plan.groups.values()];
  const [gone, left] = first.members;
  const told = dropOut(plan, gone);
  assert.deepEqual(told[0], { id: left, kind: 'dropped' });
  assert.deepEqual(sizes(plan), [3]);
  assert.equal(groupOf(plan, gone), null);
});

test('one of a three drops off: the other two carry on untouched', () => {
  const plan = formRound(emptyPlan(), ids(3));
  const before = groupOf(plan, 'p1').id;
  const gone = groupOf(plan, 'p1').members.find((id) => id !== 'p1');
  assert.deepEqual(dropOut(plan, gone), []);
  assert.equal(groupOf(plan, 'p1').id, before);
  assert.deepEqual(sizes(plan), [2]);
});

test('the last two: one drops off and the other waits, then is paired with whoever comes', () => {
  const plan = formRound(emptyPlan(), ids(2));
  dropOut(plan, 'p1');
  assert.deepEqual(sizes(plan), [1]);
  place(plan, 'p1');
  assert.deepEqual(sizes(plan), [2]);
});

test('asking to move: refused when there is nobody else', () => {
  assert.equal(reassign(formRound(emptyPlan(), ids(2)), 'p1').ok, false);
  assert.equal(reassign(formRound(emptyPlan(), ids(3)), 'p1').ok, false);
});

test('asking to move with four people: everybody ends with a new partner, nobody alone', () => {
  const plan = formRound(emptyPlan(), ids(4));
  const partner = groupOf(plan, 'p1').members.find((id) => id !== 'p1');
  const result = reassign(plan, 'p1');
  assert.ok(result.ok);
  everyoneOnce(plan, ids(4));
  assert.deepEqual(sizes(plan), [2, 2]);
  assert.ok(!groupOf(plan, 'p1').members.includes(partner));
  assert.ok(result.tell.some((entry) => entry.id === partner && entry.kind === 'partner_moved'));
});

test('asking to move out of a three: the pair left behind is not disturbed', () => {
  const plan = formRound(emptyPlan(), ids(5));
  const three = [...plan.groups.values()].find((group) => group.members.length === 3);
  const [mover, ...rest] = three.members;
  const result = reassign(plan, mover);
  assert.ok(result.ok);
  assert.deepEqual(groupOf(plan, rest[0]).members, rest);
  assert.deepEqual(result.tell.map((entry) => entry.id), [mover]);
  assert.deepEqual(sizes(plan), [2, 3]);
});

test('asking to move in a big room: nobody is ever left alone and no group passes three', () => {
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const n of [6, 7, 12, 13, 30]) {
    const plan = formRound(emptyPlan(), ids(n), random);
    for (let i = 0; i < 60; i += 1) {
      reassign(plan, `p${1 + Math.floor(random() * n)}`);
      everyoneOnce(plan, ids(n));
      assert.ok(sizes(plan).every((size) => size === 2 || size === 3), `${n} people: ${sizes(plan)}`);
    }
  }
});

test('the groups survive being written down and read back', () => {
  const plan = formRound(emptyPlan(), ids(5));
  const back = planFromJson(JSON.parse(JSON.stringify(planToJson(plan))));
  assert.deepEqual(planToJson(back), planToJson(plan));
  assert.equal(groupOf(back, 'p3').id, groupOf(plan, 'p3').id);
});
