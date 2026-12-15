/* Ciorcal cainte: who talks to whom, and when.
   ------------------------------------------------------------------
   Nothing in this file touches the database, the clock or a camera. It is
   the two pieces of reasoning the rest stands on, kept apart so they can be
   tested by themselves:

     the timeline   what part of the evening it is at a given moment
     the groups     pairs (and one three when the count is odd), and what
                    happens when somebody drops off or asks to move */

/* The pause between chats: long enough to read "1 of 3 chats complete" and
   for every call to close before the next one opens. */
export const GAP_SECONDS = 12;
export const GROUP_MAX = 3;

/**
 * The evening as a list of steps, each { phase, round, from, to } in
 * milliseconds. Phases, in order:
 *   intro   the opening video
 *   talk    a chat
 *   wrap    the chat's time is up: a short countdown, still in the call
 *   gap     "starting next chat", nobody is in a call
 *   outro   the closing video
 */
export function timeline(session) {
  const steps = [];
  let at = new Date(session.startsAt).getTime();
  const add = (phase, seconds, round = 0) => {
    if (seconds <= 0) return;
    steps.push({ phase, round, from: at, to: at + seconds * 1000 });
    at += seconds * 1000;
  };
  add('intro', Number(session.intro?.seconds) || 0);
  for (let round = 1; round <= session.rounds; round += 1) {
    add('talk', session.roundSeconds, round);
    add('wrap', session.wrapSeconds, round);
    add('gap', GAP_SECONDS, round);
  }
  add('outro', Number(session.outro?.seconds) || 0);
  return { startsAt: steps[0]?.from ?? at, endsAt: at, steps };
}

/** What is happening at `now`: 'lobby' before the start, 'survey' after the end, else the step. */
export function phaseAt(line, now) {
  if (now < line.startsAt) return { phase: 'lobby', round: 0, from: null, to: line.startsAt };
  for (const step of line.steps) if (now < step.to) return step;
  return { phase: 'survey', round: 0, from: line.endsAt, to: null };
}

/* ---------------------------------------------------------------- groups */

let counter = 0;
const newId = () => `${Date.now().toString(36)}${(counter += 1).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** An empty room plan. `met` remembers every pair that has shared a chat. */
export function emptyPlan() {
  return { groups: new Map(), where: new Map(), met: new Map() };
}

const metCount = (plan, a, b) => (plan.met.get(a)?.has(b) ? 1 : 0);
const metWith = (plan, id, members) => members.reduce((sum, other) => sum + metCount(plan, id, other), 0);

function remember(plan, a, b) {
  if (a === b) return;
  if (!plan.met.has(a)) plan.met.set(a, new Set());
  if (!plan.met.has(b)) plan.met.set(b, new Set());
  plan.met.get(a).add(b);
  plan.met.get(b).add(a);
}

function makeGroup(plan, members) {
  const group = { id: newId(), members: [...members] };
  plan.groups.set(group.id, group);
  for (const id of members) plan.where.set(id, group.id);
  for (const a of members) for (const b of members) remember(plan, a, b);
  return group;
}

function addTo(plan, group, id) {
  group.members.push(id);
  plan.where.set(id, group.id);
  for (const other of group.members) remember(plan, id, other);
}

/* Take somebody out of their group. A group left empty is closed. */
function takeOut(plan, id) {
  const group = plan.groups.get(plan.where.get(id));
  plan.where.delete(id);
  if (!group) return { group: null, rest: [] };
  group.members = group.members.filter((member) => member !== id);
  if (!group.members.length) plan.groups.delete(group.id);
  return { group, rest: [...group.members] };
}

export const groupOf = (plan, id) => plan.groups.get(plan.where.get(id)) || null;

function shuffled(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * A new chat: everybody in `ids` into pairs, with one three when the count
 * is odd. People who have not yet met are put together first. One person
 * alone waits in a group of their own until somebody arrives.
 */
export function formRound(plan, ids, random = Math.random) {
  plan.groups.clear();
  plan.where.clear();
  /* One pass is greedy and can paint itself into a corner by the fourth or
     fifth chat, so a few dozen orders are tried and the one with the fewest
     repeated partners is kept. */
  let best = null;
  for (let attempt = 0; attempt < 60 && (!best || best.repeats > 0); attempt += 1) {
    const tried = arrange(plan, shuffled(ids, random));
    if (!best || tried.repeats < best.repeats) best = tried;
  }
  for (const members of best.groups) makeGroup(plan, members);
  return plan;
}

function arrange(plan, order) {
  const waiting = [...order];
  const groups = [];
  let repeats = 0;
  while (waiting.length >= 2) {
    const first = waiting.shift();
    // An odd one left over joins a pair rather than sitting alone.
    if (waiting.length === 2) {
      const [a, b] = waiting.splice(0, 2);
      repeats += metCount(plan, first, a) + metCount(plan, first, b) + metCount(plan, a, b);
      groups.push([first, a, b]);
      break;
    }
    let pick = 0;
    for (let i = 1; i < waiting.length; i += 1) {
      if (metCount(plan, first, waiting[i]) < metCount(plan, first, waiting[pick])) pick = i;
    }
    repeats += metCount(plan, first, waiting[pick]);
    groups.push([first, waiting.splice(pick, 1)[0]]);
  }
  if (waiting.length) groups.push([waiting[0]]);
  return { groups, repeats };
}

/**
 * Find somebody a place in the chat that is under way. In order:
 *   1. another person who is on their own                  -> a pair
 *   2. a pair                                              -> a three
 *   3. a three gives up its newest member                  -> a pair
 *   4. nobody else is here                                 -> wait alone
 * `avoid` are people not to be put back with (the group just left).
 * Returns what happened to other people: [{ id, kind, name }] to tell them.
 */
export function place(plan, id, avoid = []) {
  takeOut(plan, id);
  const others = [...plan.groups.values()];
  const clear = (group) => !group.members.some((member) => avoid.includes(member));
  const fewestMet = (a, b) => metWith(plan, id, a.members) - metWith(plan, id, b.members);

  const alone = others.filter((group) => group.members.length === 1 && clear(group)).sort(fewestMet)[0];
  if (alone) { addTo(plan, alone, id); return []; }

  const pair = others.filter((group) => group.members.length === 2 && clear(group)).sort(fewestMet)[0];
  if (pair) { addTo(plan, pair, id); return []; }

  for (const three of others.filter((group) => group.members.length >= GROUP_MAX)) {
    const movable = [...three.members].reverse().find((member) => !avoid.includes(member));
    if (!movable) continue;
    takeOut(plan, movable);
    makeGroup(plan, [id, movable]);
    return [{ id: movable, kind: 'moved' }];
  }

  makeGroup(plan, [id]);
  return [];
}

/**
 * Somebody has gone (closed the page, lost their connection). A three carries
 * on as a pair. The other half of a pair is found a new place.
 * Returns the people to tell: [{ id, kind }].
 */
export function dropOut(plan, id) {
  const { rest } = takeOut(plan, id);
  if (rest.length !== 1) return [];
  const left = rest[0];
  const moved = place(plan, left, []);
  return [{ id: left, kind: 'dropped' }, ...moved];
}

/**
 * Somebody asks for a new group. Refused when there is nobody outside their
 * own group to go to. Otherwise they are placed away from the people they
 * were with, and a partner left on their own is placed too.
 */
export function reassign(plan, id) {
  const current = groupOf(plan, id);
  if (!current) return { ok: false, tell: [] };
  const elsewhere = [...plan.where.keys()].some((other) => !current.members.includes(other));
  if (!elsewhere) return { ok: false, tell: [] };
  const { rest } = takeOut(plan, id);
  const tell = [{ id, kind: 'asked' }, ...place(plan, id, rest)];
  if (rest.length === 1) {
    tell.push({ id: rest[0], kind: 'partner_moved' }, ...place(plan, rest[0], [id]));
  }
  return { ok: true, tell };
}

/** For keeping in the database, and reading back after a restart. */
export function planToJson(plan) {
  return {
    groups: [...plan.groups.values()].map((group) => ({ id: group.id, members: group.members })),
    met: Object.fromEntries([...plan.met].map(([id, set]) => [id, [...set]])),
  };
}

export function planFromJson(json) {
  const plan = emptyPlan();
  for (const [id, list] of Object.entries(json?.met || {})) plan.met.set(id, new Set(list));
  for (const group of json?.groups || []) {
    if (!Array.isArray(group.members) || !group.members.length) continue;
    plan.groups.set(group.id, { id: group.id, members: [...group.members] });
    for (const id of group.members) plan.where.set(id, group.id);
  }
  return plan;
}
