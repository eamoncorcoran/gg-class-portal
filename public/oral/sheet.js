/* The examiner's feedback sheet: for each section of the oral its marks and
   its comments, and a note at the end. Built once, so typing is never
   interrupted by the live updates going on around it. The same sheet is used
   while a student is in the room and, afterwards, to change one already
   handed in. */

import { esc } from '/oral/common.js';

/**
 * @param root      the element to build the sheet in
 * @param sections  [{ key, name, en, max, parts: [{ key, name, max, bands }] }] from the server
 * @param total     the marks available in all
 * @param onSave    called with the marks a moment after any change
 * @param onSubmit  called with the marks when the main button is pressed
 * @param onSkip    called when the link under it is pressed
 */
export function makeSheet({ root, sections, total, onSave, onSubmit, onSkip }) {
  let studentId = null;
  let saveTimer = null;

  root.innerHTML = `
    <div class="sheet">
      <div class="sheet-head">
        <div>
          <div class="eyebrow" data-eyebrow>Aiseolas</div>
          <h2 data-name></h2>
        </div>
        <div class="sheet-total"><b data-total>0</b> <span>/ ${total}</span><small data-percent>0%</small></div>
      </div>
      <div class="sheet-body">
        ${sections.map((sec) => `
        <fieldset class="sec" data-sec="${esc(sec.key)}">
          <div class="sec-top">
            <div>
              <div class="sec-name">${esc(sec.name)}</div>
              <div class="sec-en">${esc(sec.en)}</div>
            </div>
            <div class="sec-sum"><b data-sum>0</b> / ${sec.max}</div>
          </div>
          ${sec.parts.map((part) => `
          <label class="part" data-part="${esc(part.key)}">
            <span class="part-name">${sec.parts.length > 1 ? esc(part.name) : 'Marc'}</span>
            <span class="part-band" data-band></span>
            <span class="score">
              <input class="input" type="number" inputmode="numeric" min="0" max="${part.max}" step="1" placeholder="0" aria-label="Mark for ${esc(sec.name)} ${esc(part.name)}, out of ${part.max}">
              <span>/ ${part.max}</span>
            </span>
          </label>`).join('')}
          <textarea class="input" rows="3" maxlength="2000" placeholder="Comments on ${esc(sec.name)}" aria-label="Comments on ${esc(sec.name)}"></textarea>
        </fieldset>`).join('')}
        <div class="sec">
          <div class="sec-top"><div><div class="sec-name">Aon nóta</div><div class="sec-en">Any other note for the student</div></div></div>
          <textarea class="input" rows="4" maxlength="3000" data-overall style="margin-top:12px" aria-label="Aon nóta"></textarea>
        </div>
      </div>
      <div class="sheet-foot">
        <p class="error" data-error role="alert"></p>
        <button class="btn primary big" type="button" data-submit>Submit sheet</button>
        <div class="hint" data-hint></div>
        <button class="link" type="button" data-skip>Finish without marks</button>
      </div>
    </div>`;

  const q = (sel) => root.querySelector(sel);
  const groups = sections.map((sec) => {
    const el = root.querySelector(`[data-sec="${sec.key}"]`);
    return {
      sec,
      sum: el.querySelector('[data-sum]'),
      note: el.querySelector('textarea'),
      parts: sec.parts.map((part) => {
        const row = el.querySelector(`[data-part="${part.key}"]`);
        return { part, sec, num: row.querySelector('input'), band: row.querySelector('[data-band]') };
      }),
    };
  });
  const rows = groups.flatMap((group) => group.parts);
  const overall = q('[data-overall]');
  const error = q('[data-error]');

  const clamp = (v, max) => Math.min(max, Math.max(0, Math.round(v)));
  const valueOf = (r) => (r.num.value === '' ? null : clamp(Number(r.num.value), r.part.max));
  const bandOf = (part, score) => (score === null || !part.bands ? '' : part.bands.find((b) => score >= b.min && score <= b.max)?.name || '');

  function collect() {
    const scores = {};
    const feedback = {};
    for (const r of rows) scores[r.part.key] = valueOf(r);
    for (const g of groups) feedback[g.sec.key] = g.note.value;
    return { scores, feedback, overall: overall.value };
  }

  function drawTotals() {
    let sum = 0;
    for (const g of groups) {
      const part = g.parts.reduce((n, r) => n + (valueOf(r) || 0), 0);
      g.sum.textContent = part;
      sum += part;
      for (const r of g.parts) r.band.textContent = bandOf(r.part, valueOf(r));
    }
    q('[data-total]').textContent = sum;
    q('[data-percent]').textContent = `${Math.round((sum / total) * 100)}%`;
  }

  function changed() {
    error.textContent = '';
    drawTotals();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => onSave(collect()), 1200);
  }

  for (const r of rows) {
    r.num.addEventListener('input', () => {
      if (r.num.value !== '' && Number(r.num.value) > r.part.max) r.num.value = r.part.max;
      if (r.num.value !== '' && Number(r.num.value) < 0) r.num.value = 0;
      changed();
    });
  }
  for (const g of groups) g.note.addEventListener('input', changed);
  overall.addEventListener('input', changed);

  q('[data-submit]').addEventListener('click', () => {
    const missing = rows.filter((r) => r.num.value === '');
    if (missing.length) {
      error.textContent = `Give a mark for ${missing.map((r) => (r.sec.parts.length > 1 ? `${r.sec.name}: ${r.part.name}` : r.sec.name)).join(', ')}.`;
      missing[0].num.focus();
      return;
    }
    clearTimeout(saveTimer);
    onSubmit(collect());
  });
  q('[data-skip]').addEventListener('click', () => onSkip());

  return {
    collect,
    showError(message) { error.textContent = message; },
    /**
     * Show the sheet for this student. `canSubmit` is false while the exam is
     * still running. Filling in from saved marks happens only when the student
     * changes, never over what the examiner is typing.
     */
    show(student, { canSubmit, hint, busy, eyebrow = 'Aiseolas', submitLabel = 'Submit sheet', skipLabel = 'Finish without marks' }) {
      if (student.id !== studentId) {
        studentId = student.id;
        clearTimeout(saveTimer);
        error.textContent = '';
        q('[data-name]').textContent = student.name;
        for (const r of rows) {
          const v = student.marks?.scores?.[r.part.key];
          r.num.value = v === null || v === undefined ? '' : v;
        }
        for (const g of groups) g.note.value = student.marks?.feedback?.[g.sec.key] || '';
        overall.value = student.marks?.overall || '';
        drawTotals();
        q('.sheet-body').scrollTop = 0;
      }
      q('[data-eyebrow]').textContent = eyebrow;
      q('[data-submit]').textContent = submitLabel;
      q('[data-skip]').textContent = skipLabel;
      q('[data-submit]').disabled = !canSubmit || busy;
      q('[data-skip]').hidden = !canSubmit;
      q('[data-hint]').textContent = hint;
    },
    clear() { studentId = null; clearTimeout(saveTimer); },
  };
}
