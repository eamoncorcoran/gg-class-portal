/* Ciorcal cainte: the summary of one evening.
 *
 * Everything here is worked out afterwards from what was written down as the
 * evening went (ciorcal_log): who was put with whom in each chat, for how
 * long, and what went wrong for anybody. `summarise` is plain arithmetic on
 * rows and is tested by itself; `summaryPdf` lays the answer out on paper.
 */
import PDFDocument from 'pdfkit';
import { DateTime } from 'luxon';
import { timeline } from './ciorcalgroups.js';

const ZONE = 'Europe/Dublin';
/* Two people put together for less than this were only passing through. */
const REAL_CHAT_MS = 20 * 1000;

/** "iPhone, Safari" from a user agent, for a line about somebody's trouble. */
export function deviceName(ua = '') {
  if (!ua) return '';
  const device = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : '';
  const browser = /FBAN|FBAV|FB_IAB/.test(ua) ? 'inside Facebook' : /Instagram/.test(ua) ? 'inside Instagram' : /TikTok|musical_ly/.test(ua) ? 'inside TikTok'
    : /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '';
  return [device, browser].filter(Boolean).join(', ');
}

const WHY = {
  NotAllowedError: 'blocked in the browser',
  NotFoundError: 'none found on the device',
  OverconstrainedError: 'none found on the device',
  NotReadableError: 'in use by another app',
  AbortError: 'in use by another app',
};

/**
 * @param session  the session as ciorcal.js shapes it (title, rounds, roundSeconds, wrapSeconds, startsAt, intro, outro, line)
 * @param people   ciorcal_people rows (id, name, email, joined_at, survey)
 * @param log      ciorcal_log rows (at, round, kind, person_id, data), any order
 */
export function summarise(session, people, log) {
  const line = session.line || timeline(session);
  const rows = [...log].sort((a, b) => new Date(a.at) - new Date(b.at));
  const byId = new Map(people.map((person) => [person.id, person]));
  const nameOf = (id) => byId.get(id)?.name || 'Somebody';

  /* When each chat could have been going: from its start to the end of its countdown. */
  const window = new Map();
  for (const step of line.steps) {
    if (step.phase !== 'talk' && step.phase !== 'wrap') continue;
    const w = window.get(step.round) || { from: step.from, to: step.to };
    w.from = Math.min(w.from, step.from);
    w.to = Math.max(w.to, step.to);
    window.set(step.round, w);
  }

  /* The time between one note of the groups and the next is time those groups spent together. */
  const snaps = rows.filter((row) => row.kind === 'groups');
  const together = new Map(); // round -> Map(members key -> { members, ms })
  const talk = new Map(); // person -> ms in a group of two or more
  const partners = new Map(); // person -> Map(`${round}|${other}` -> ms)
  snaps.forEach((snap, i) => {
    const w = window.get(snap.round);
    if (!w) return;
    const from = Math.max(new Date(snap.at).getTime(), w.from);
    const next = snaps[i + 1] ? new Date(snaps[i + 1].at).getTime() : w.to;
    const ms = Math.min(next, w.to) - from;
    if (ms <= 0) return;
    for (const members of snap.data?.groups || []) {
      if (members.length < 2) continue;
      const key = [...members].sort().join();
      if (!together.has(snap.round)) together.set(snap.round, new Map());
      const entry = together.get(snap.round).get(key) || { members: [...members].sort(), ms: 0 };
      entry.ms += ms;
      together.get(snap.round).set(key, entry);
      for (const id of members) {
        talk.set(id, (talk.get(id) || 0) + ms);
        if (!partners.has(id)) partners.set(id, new Map());
        for (const other of members) {
          if (other === id) continue;
          const k = `${snap.round}|${other}`;
          partners.get(id).set(k, (partners.get(id).get(k) || 0) + ms);
        }
      }
    }
  });

  const rounds = [];
  for (let round = 1; round <= session.rounds; round += 1) {
    const groups = [...(together.get(round)?.values() || [])]
      .filter((group) => group.ms >= REAL_CHAT_MS)
      .map((group) => ({ names: group.members.map(nameOf).sort((a, b) => a.localeCompare(b)), ms: group.ms }))
      .sort((a, b) => a.names[0].localeCompare(b.names[0]));
    rounds.push({ round, groups });
  }

  /* What went wrong, one line each, in the order it happened. */
  const issues = [];
  const add = (row, text) => issues.push({ at: new Date(row.at).getTime(), round: row.round, personId: row.person_id, name: nameOf(row.person_id), text });
  rows.forEach((row, i) => {
    if (row.kind === 'media') {
      const d = row.data || {};
      const what = !d.camera && !d.microphone ? 'Camera and microphone' : !d.camera ? 'Camera' : 'Microphone';
      const fixed = rows.slice(i + 1).find((later) => later.person_id === row.person_id && (later.kind === 'media_fixed' || later.kind === 'media'));
      const after = fixed?.kind === 'media_fixed' ? Math.max(1, Math.round((new Date(fixed.at) - new Date(row.at)) / 60000)) : 0;
      const outcome = fixed?.kind === 'media_fixed' ? `fixed after ${after} min` : 'never fixed';
      const parts = [`${what} not working${WHY[d.why] ? ` (${WHY[d.why]})` : ''}${d.midChat ? ', in the middle of a chat' : ''}`, outcome, deviceName(d.device)].filter(Boolean);
      add(row, parts.join('; '));
    } else if (row.kind === 'dropped') add(row, `Connection dropped during chat ${row.round}; their partner was moved to another group`);
    else if (row.kind === 'call_lost') add(row, 'Video call was lost and rejoined (weak connection)');
    else if (row.kind === 'call_failed') add(row, `Could not connect to the video call${row.data?.detail ? ` (${row.data.detail})` : ''}`);
    else if (row.kind === 'video_failed') add(row, 'The video would not play on their device');
    else if (row.kind === 'elsewhere') add(row, 'Had the page open in two places at once');
  });
  const reports = rows.filter((row) => row.kind === 'report').map((row) => ({ at: new Date(row.at).getTime(), round: row.round, by: nameOf(row.person_id), about: nameOf(row.data?.about), reason: String(row.data?.reason || '') }));

  /* Several of the same line for the same person say it once, with a count. */
  const merged = [];
  for (const issue of issues) {
    const same = merged.find((m) => m.personId === issue.personId && m.text === issue.text);
    if (same) same.times += 1; else merged.push({ ...issue, times: 1 });
  }

  const startsAt = line.startsAt;
  const firstChat = window.get(1)?.from ?? startsAt;
  const persons = people.map((person) => {
    const mine = [...(partners.get(person.id)?.entries() || [])]
      .map(([key, ms]) => { const [round, other] = key.split('|'); return { round: Number(round), name: nameOf(other), ms }; })
      .filter((p) => p.ms >= REAL_CHAT_MS)
      .sort((a, b) => a.round - b.round || a.name.localeCompare(b.name));
    const joinedAt = new Date(person.joined_at).getTime();
    return {
      id: person.id,
      name: person.name,
      email: person.email,
      joinedAt,
      late: joinedAt > firstChat,
      talkMs: talk.get(person.id) || 0,
      chats: new Set(mine.map((p) => p.round)).size,
      partners: mine,
      askedToMove: rows.filter((row) => row.kind === 'asked_to_move' && row.person_id === person.id).length,
      issues: merged.filter((issue) => issue.personId === person.id).length,
      survey: person.survey || null,
    };
  }).sort((a, b) => a.name.localeCompare(b.name));

  for (const person of persons) {
    if (person.late) merged.push({ at: person.joinedAt, round: 0, personId: person.id, name: person.name, text: 'Joined late, after the first chat had started', times: 1, soft: true });
    if (!person.talkMs && !merged.some((issue) => issue.personId === person.id && !issue.soft)) {
      merged.push({ at: person.joinedAt, round: 0, personId: person.id, name: person.name, text: 'Joined but was never in a chat (left early, or was not on the page when the chats ran)', times: 1, soft: true });
    }
  }
  merged.sort((a, b) => a.name.localeCompare(b.name) || a.at - b.at);

  const talked = persons.filter((person) => person.talkMs > 0);
  return {
    title: session.title,
    startsAt,
    endsAt: line.endsAt,
    roundCount: session.rounds,
    roundMs: session.roundSeconds * 1000,
    totals: {
      joined: persons.length,
      talked: talked.length,
      talkMs: talked.reduce((sum, person) => sum + person.talkMs, 0),
      averageMs: talked.length ? Math.round(talked.reduce((sum, person) => sum + person.talkMs, 0) / talked.length) : 0,
      withIssues: new Set(merged.filter((issue) => !issue.soft).map((issue) => issue.personId)).size,
      surveys: persons.filter((person) => person.survey).length,
    },
    rounds,
    persons,
    issues: merged,
    reports,
  };
}

/* ------------------------------------------------------------------ on paper */

export const minutes = (ms) => {
  const total = Math.round(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m ? `${m} min${s ? ` ${s} s` : ''}` : `${s} s`;
};
const clockTime = (ms) => DateTime.fromMillis(ms, { zone: ZONE }).toFormat('h:mma').toLowerCase();

const INK = '#1f1f1f';
const SOFT = '#6f6f6f';
const LINE = '#e5e5e5';
const GREEN = '#347426';
const TINT = '#f1faed';

/** The summary as a PDF, in a Buffer. */
export function summaryPdf(summary) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48, info: { Title: `${summary.title}: summary`, Author: 'Gaeilgeoir Guides' } });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const left = doc.page.margins.left;
    const width = doc.page.width - left - doc.page.margins.right;
    const bottom = () => doc.page.height - doc.page.margins.bottom;
    const room = (height) => { if (doc.y + height > bottom()) doc.addPage(); };
    const heading = (text) => {
      room(60);
      doc.moveDown(1.1).font('Helvetica-Bold').fontSize(13).fillColor(INK).text(text, left, doc.y, { width });
      doc.moveDown(0.35);
    };
    const para = (text, color = SOFT) => doc.font('Helvetica').fontSize(10).fillColor(color).text(text, left, doc.y, { width, lineGap: 2 });

    /* A table whose rows may run to several lines; the header repeats on a new page. */
    const table = (columns, rows) => {
      const widths = columns.map((column) => Math.round(width * column.share));
      const draw = (cells, { bold = false, color = INK, fill = null } = {}) => {
        doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 8.5 : 9.5);
        const heights = cells.map((cell, i) => doc.heightOfString(String(cell ?? ''), { width: widths[i] - 12, lineGap: 1.5 }));
        const height = Math.max(...heights) + 11;
        if (doc.y + height > bottom()) { doc.addPage(); if (!bold) draw(columns.map((column) => column.label.toUpperCase()), { bold: true, color: SOFT }); }
        const y = doc.y;
        if (fill) doc.rect(left, y, width, height).fill(fill);
        let x = left;
        cells.forEach((cell, i) => {
          doc.fillColor(color).text(String(cell ?? ''), x + 6, y + 6, { width: widths[i] - 12, lineGap: 1.5, characterSpacing: bold ? 0.4 : 0 });
          x += widths[i];
        });
        doc.moveTo(left, y + height).lineTo(left + width, y + height).lineWidth(1).strokeColor(LINE).stroke();
        doc.y = y + height;
      };
      draw(columns.map((column) => column.label.toUpperCase()), { bold: true, color: SOFT });
      rows.forEach((cells) => draw(cells));
    };

    /* ---- the top ---- */
    const when = DateTime.fromMillis(summary.startsAt, { zone: ZONE });
    doc.font('Helvetica-Bold').fontSize(9).fillColor(GREEN).text('CIORCAL CAINTE: SUMMARY', left, doc.y, { characterSpacing: 0.8 });
    doc.moveDown(0.3).font('Helvetica-Bold').fontSize(22).fillColor(INK).text(summary.title, { width });
    doc.moveDown(0.2).font('Helvetica').fontSize(11).fillColor(SOFT)
      .text(`${when.toFormat('cccc d LLLL yyyy')}, ${clockTime(summary.startsAt)} to ${clockTime(summary.endsAt)} Irish time. ${summary.roundCount} ${summary.roundCount === 1 ? 'chat' : 'chats'} of ${minutes(summary.roundMs)}.`, { width });

    /* four numbers in a row */
    const t = summary.totals;
    const tiles = [
      [String(t.joined), 'joined'],
      [String(t.talked), 'took part in a chat'],
      [t.talked ? minutes(t.averageMs) : '0', 'average talking time'],
      [String(t.withIssues), t.withIssues === 1 ? 'person with a technical issue' : 'people with technical issues'],
    ];
    doc.moveDown(1);
    const top = doc.y;
    const gap = 10;
    const tileWidth = (width - gap * 3) / 4;
    tiles.forEach(([number, label], i) => {
      const x = left + i * (tileWidth + gap);
      doc.roundedRect(x, top, tileWidth, 62, 10).lineWidth(1.5).fillAndStroke(i === 0 ? TINT : '#ffffff', i === 0 ? '#c5e8b8' : LINE);
      doc.font('Helvetica-Bold').fontSize(17).fillColor(i === 0 ? GREEN : INK).text(number, x + 10, top + 11, { width: tileWidth - 20 });
      doc.font('Helvetica').fontSize(8.5).fillColor(SOFT).text(label, x + 10, top + 36, { width: tileWidth - 20 });
    });
    doc.y = top + 62;
    doc.x = left;

    /* ---- talking time ---- */
    heading('Talking time, person by person');
    if (!summary.persons.length) para('Nobody joined.');
    else {
      table(
        [{ label: 'Name', share: 0.24 }, { label: 'Chats', share: 0.09 }, { label: 'Talking time', share: 0.16 }, { label: 'Talked with', share: 0.51 }],
        summary.persons.map((person) => [
          person.name,
          `${person.chats} of ${summary.roundCount}`,
          person.talkMs ? minutes(person.talkMs) : 'none',
          person.partners.length
            ? Array.from({ length: summary.roundCount }, (_, i) => i + 1)
              .map((round) => { const these = person.partners.filter((p) => p.round === round); return these.length ? `Chat ${round}: ${these.map((p) => p.name).join(', ')}` : ''; })
              .filter(Boolean).join('\n')
            : 'nobody',
        ]),
      );
    }

    /* ---- the matches ---- */
    heading('Matches, chat by chat');
    if (!summary.rounds.some((round) => round.groups.length)) para('No chats took place.');
    for (const round of summary.rounds) {
      if (!round.groups.length) continue;
      room(70);
      doc.moveDown(0.5).font('Helvetica-Bold').fontSize(10.5).fillColor(GREEN).text(`Chat ${round.round}`, left, doc.y, { width });
      doc.moveDown(0.25);
      table(
        [{ label: 'Group', share: 0.78 }, { label: 'Time together', share: 0.22 }],
        round.groups.map((group) => [group.names.join('  +  '), minutes(group.ms)]),
      );
    }

    /* ---- what went wrong ---- */
    heading('Technical issues');
    const hard = summary.issues.filter((issue) => !issue.soft);
    const soft = summary.issues.filter((issue) => issue.soft);
    if (!hard.length) para('None recorded. Nobody had camera, microphone or connection trouble.');
    else {
      table(
        [{ label: 'Name', share: 0.24 }, { label: 'When', share: 0.14 }, { label: 'What happened', share: 0.62 }],
        hard.map((issue) => [issue.name, `${clockTime(issue.at)}${issue.round ? `\nchat ${issue.round}` : ''}`, `${issue.text}${issue.times > 1 ? ` (${issue.times} times)` : ''}`]),
      );
    }
    if (soft.length) {
      heading('Worth knowing');
      table(
        [{ label: 'Name', share: 0.24 }, { label: 'When', share: 0.14 }, { label: 'Note', share: 0.62 }],
        soft.map((issue) => [issue.name, clockTime(issue.at), issue.text]),
      );
    }
    const movers = summary.persons.filter((person) => person.askedToMove);
    if (movers.length) {
      doc.moveDown(0.8);
      para(`Asked to be moved to a new group: ${movers.map((person) => `${person.name}${person.askedToMove > 1 ? ` (${person.askedToMove} times)` : ''}`).join(', ')}.`);
    }

    /* ---- reports of one person by another ---- */
    if (summary.reports.length) {
      heading(`Reports (${summary.reports.length})`);
      table(
        [{ label: 'Reported', share: 0.2 }, { label: 'By', share: 0.2 }, { label: 'When', share: 0.14 }, { label: 'Why', share: 0.46 }],
        summary.reports.map((r) => [r.about, r.by, `${clockTime(r.at)}${r.round ? `\nchat ${r.round}` : ''}`, r.reason]),
      );
    }

    /* ---- the survey ---- */
    const answered = summary.persons.filter((person) => person.survey);
    heading(`Exit survey (${answered.length} of ${summary.persons.length} answered)`);
    if (!answered.length) para('No answers yet.');
    else {
      const again = answered.filter((person) => person.survey.again === 'yes').length;
      para(`${again} of ${answered.length} would come to another ciorcal cainte.`, INK);
      doc.moveDown(0.5);
      table(
        [{ label: 'Name', share: 0.2 }, { label: 'Best part', share: 0.28 }, { label: 'Picked up', share: 0.22 }, { label: 'Could be better', share: 0.3 }],
        answered.map((person) => [person.name, person.survey.best || '', person.survey.learned || '', person.survey.better || '']),
      );
    }

    doc.end();
  });
}

export const summaryFileName = (summary) =>
  `ciorcal-cainte-${DateTime.fromMillis(summary.startsAt, { zone: ZONE }).toFormat('yyyy-LL-dd')}.pdf`;
