/* The examiner's marking sheet: a mark and a little feedback for each part of
   the oral, and overall feedback. Built once per student, so typing is never
   interrupted by the live updates going on around it. */

import { esc } from '/oral/common.js';

/**
 * @param root      the element to build the sheet in
 * @param sections  [{ key, name, en, max }] from the server
 * @param total     the marks available in all
 * @param onSave    called with the marks a moment after any change
 * @param onSubmit  called with the marks when Submit is pressed
 * @param onSkip    called when the examiner finishes without marks
 */
export function makeSheet({ root, sections, total, onSave, onSubmit, onSkip }) {
  let studentId = null;
  let saveTimer = null;

  root.innerHTML = `
    <div class="sheet">
      <div class="sheet-head">
        <div>
          <div class="eyebrow">Marking sheet</div>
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
            <div class="score">
              <input class="input" type="number" inputmode="numeric" min="0" max="${sec.max}" step="1" placeholder="0" aria-label="Mark for ${esc(sec.name)}, out of ${sec.max}">
              <span>/ ${sec.max}</span>
            </div>
          </div>
          <input type="range" min="0" max="${sec.max}" step="1" value="0" aria-label="Mark for ${esc(sec.name)}" tabindex="-1">
          <textarea class="input" rows="2" maxlength="1500" placeholder="Feedback on this part" aria-label="Feedback on ${esc(sec.name)}"></textarea>
        </fieldset>`).join('')}
        <div class="sec">
          <div class="sec-top"><div><div class="sec-name">Overall feedback</div><div class="sec-en">What went well, and what to work on</div></div></div>
          <textarea class="input" rows="4" maxlength="3000" data-overall style="margin-top:12px" aria-label="Overall feedback"></textarea>
        </div>
      </div>
      <div class="sheet-foot">
        <p class="error" data-error role="alert"></p>
        <button class="btn primary big" type="button" data-submit>Submit marks</button>
        <div class="hint" data-hint></div>
        <button class="link" type="button" data-skip>Finish without marks</button>
      </div>
    </div>`;

  const q = (sel) => root.querySelector(sel);
  const rows = sections.map((sec) => {
    const el = root.querySelector(`[data-sec="${sec.key}"]`);
    return { sec, num: el.querySelector('input[type=number]'), range: el.querySelector('input[type=range]'), note: el.querySelector('textarea') };
  });
  const overall = q('[data-overall]');
  const error = q('[data-error]');

  const clamp = (v, max) => Math.min(max, Math.max(0, Math.round(v)));

  function collect() {
    const scores = {};
    const feedback = {};
    for (const r of rows) {
      scores[r.sec.key] = r.num.value === '' ? null : clamp(Number(r.num.value), r.sec.max);
      feedback[r.sec.key] = r.note.value;
    }
    return { scores, feedback, overall: overall.value };
  }

  function drawTotal() {
    const sum = rows.reduce((n, r) => n + (r.num.value === '' ? 0 : clamp(Number(r.num.value), r.sec.max)), 0);
    q('[data-total]').textContent = sum;
    q('[data-percent]').textContent = `${Math.round((sum / total) * 100)}%`;
  }

  function changed() {
    error.textContent = '';
    drawTotal();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => onSave(collect()), 1200);
  }

  for (const r of rows) {
    r.num.addEventListener('input', () => {
      if (r.num.value !== '' && Number(r.num.value) > r.sec.max) r.num.value = r.sec.max;
      if (r.num.value !== '' && Number(r.num.value) < 0) r.num.value = 0;
      r.range.value = r.num.value === '' ? 0 : r.num.value;
      changed();
    });
    r.range.addEventListener('input', () => { r.num.value = r.range.value; changed(); });
    r.note.addEventListener('input', changed);
  }
  overall.addEventListener('input', changed);

  q('[data-submit]').addEventListener('click', () => {
    const missing = rows.filter((r) => r.num.value === '');
    if (missing.length) {
      error.textContent = `Give a mark for ${missing.map((r) => r.sec.name).join(', ')}.`;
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
    show(student, { canSubmit, hint, busy }) {
      if (student.id !== studentId) {
        studentId = student.id;
        clearTimeout(saveTimer);
        error.textContent = '';
        q('[data-name]').textContent = student.name;
        for (const r of rows) {
          const v = student.marks?.scores?.[r.sec.key];
          r.num.value = v === null || v === undefined ? '' : v;
          r.range.value = v || 0;
          r.note.value = student.marks?.feedback?.[r.sec.key] || '';
        }
        overall.value = student.marks?.overall || '';
        drawTotal();
        q('.sheet-body').scrollTop = 0;
      }
      q('[data-submit]').disabled = !canSubmit || busy;
      q('[data-skip]').hidden = !canSubmit;
      q('[data-hint]').textContent = hint;
    },
    clear() { studentId = null; clearTimeout(saveTimer); },
  };
}
