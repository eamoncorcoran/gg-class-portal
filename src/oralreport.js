import PDFDocument from 'pdfkit';
import fsSync from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* The feedback sheet for a mock oral, and the report made from it.
   ------------------------------------------------------------------
   SECTIONS is the sheet the examiners fill in, "Bréagscrúduithe na hArdteiste,
   Aiseolas": 205 marks in three sections, each with its own comments, and a
   note at the end. A section is marked in parts, and a part that is graded has
   its bands, so the sheet can say Sármhaith or Maith beside the mark.
   The examiner's sheet, the totals, the email and the PDF are all drawn from
   this one list, so changing how an oral is marked means changing it here and
   nowhere else. */
const bands = (...ranges) => ['Sármhaith', 'An-mhaith', 'Maith', 'Measartha', 'Lag', 'An-lag']
  .map((name, index) => ({ name, min: ranges[index][0], max: ranges[index][1] }));

export const SECTIONS = Object.freeze([
  { key: 'beannu', name: 'Beannú', en: 'Greeting', parts: [
    { key: 'beannu', name: 'Beannú', max: 5 },
  ] },
  { key: 'sraith', name: 'Sraith Pictiúr', en: 'Picture series', parts: [
    { key: 'sraith_cumarsaid', name: 'Cumarsáid', max: 50, bands: bands([42, 50], [35, 41], [27, 34], [20, 26], [12, 19], [0, 11]) },
    { key: 'sraith_cumas', name: 'Cumas', max: 20, bands: bands([17, 20], [14, 16], [11, 13], [8, 10], [5, 7], [0, 4]) },
    { key: 'sraith_ceisteanna', name: 'Ceisteanna', max: 10 },
  ] },
  { key: 'comhra', name: 'Comhrá', en: 'Conversation', parts: [
    { key: 'comhra_stor', name: 'Stór Gaeilge', max: 75, bands: bands([64, 75], [53, 63], [42, 52], [30, 41], [19, 29], [0, 18]) },
    { key: 'comhra_cumas', name: 'Cumas', max: 45, bands: bands([39, 45], [32, 38], [25, 31], [18, 24], [12, 17], [0, 11]) },
  ] },
].map((section) => Object.freeze({ ...section, max: section.parts.reduce((sum, part) => sum + part.max, 0) })));
export const PARTS = Object.freeze(SECTIONS.flatMap((section) => section.parts.map((part) => ({ ...part, section: section.key, sectionName: section.name }))));
export const TOTAL_MARKS = SECTIONS.reduce((sum, section) => sum + section.max, 0);

const tidy = (value, max) => String(value ?? '')
  .replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);

/* Whatever the page sent, made safe to keep: a whole mark inside each part's
   range, or null where none has been given yet, and comments of a sane length. */
export function cleanMarks(body) {
  const scores = {};
  const feedback = {};
  for (const part of PARTS) {
    const raw = body?.scores?.[part.key];
    const number = raw === '' || raw === null || raw === undefined ? null : Math.round(Number(raw));
    scores[part.key] = Number.isFinite(number) ? Math.min(part.max, Math.max(0, number)) : null;
  }
  for (const section of SECTIONS) feedback[section.key] = tidy(body?.feedback?.[section.key], 2000);
  return { scores, feedback, overall: tidy(body?.overall, 3000) };
}

const given = (marks, key) => marks?.scores?.[key] !== null && marks?.scores?.[key] !== undefined;

/* The parts still without a mark, by name: what the examiner is asked for. */
export const missingScores = (marks) => PARTS
  .filter((part) => !given(marks, part.key))
  .map((part) => (part.name === part.sectionName ? part.name : `${part.sectionName}: ${part.name}`));

export const sectionTotal = (marks, section) => section.parts.reduce((sum, part) => sum + (Number(marks?.scores?.[part.key]) || 0), 0);
export const marksTotal = (marks) => SECTIONS.reduce((sum, section) => sum + sectionTotal(marks, section), 0);

/* Which band a mark falls in, for a part that is graded. */
export function bandFor(part, score) {
  if (!part.bands || score === null || score === undefined) return '';
  return part.bands.find((band) => score >= band.min && score <= band.max)?.name || '';
}

export const reportFileName = (studentName) => {
  const plain = String(studentName || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ]/g, '').trim();
  return `Mock oral feedback - ${plain || 'student'}.pdf`;
};

const LOGO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'oral', 'logo.png');
const GREEN = '#3f922c';
const INK = '#101828';
const GREY = '#667085';
const BODY = '#344054';
const RULE = '#eaecf0';
const SOFT = '#f3faef';

/* The report as a PDF, held in memory: it is small, and it goes straight to an
   email or a download. It is laid out as the examiners' own sheet is: the
   three sections with their comments and marks, the total, any note, and then
   the bands each graded mark was read against. */
export function buildReportPdf({ title, studentName, examinerName, date, marks }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: `Aiseolas: ${studentName}`, Author: 'Gaeilgeoir Guides' } });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const left = doc.page.margins.left;
    const width = doc.page.width - left - doc.page.margins.right;
    const bottom = () => doc.page.height - doc.page.margins.bottom;
    const total = marksTotal(marks);
    const score = (key) => (given(marks, key) ? Number(marks.scores[key]) : null);
    const shown = (value) => (value === null ? '' : String(value));

    if (fsSync.existsSync(LOGO)) doc.image(LOGO, left, 42, { height: 44 });
    doc.font('Helvetica-Bold').fontSize(17).fillColor(INK).text('Bréagscrúduithe na hArdteiste', left, 46, { width, align: 'right' });
    doc.font('Helvetica-Bold').fontSize(13).fillColor(GREEN).text('Aiseolas', left, 67, { width, align: 'right' });
    doc.font('Helvetica').fontSize(10).fillColor(GREY).text(title, left, 85, { width, align: 'right' });
    doc.moveTo(left, 106).lineTo(left + width, 106).strokeColor(RULE).lineWidth(1).stroke();

    const when = new Intl.DateTimeFormat('en-IE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Dublin' }).format(new Date(date));
    let x = left;
    for (const [label, value] of [['Ainm', studentName], ['Scrúdaitheoir', examinerName], ['Dáta', when]]) {
      doc.font('Helvetica').fontSize(9).fillColor(GREY).text(label.toUpperCase(), x, 120, { characterSpacing: 0.6 });
      doc.font('Helvetica-Bold').fontSize(12).fillColor(INK).text(value, x, 134, { width: width / 3 - 10 });
      x += width / 3;
    }

    /* The sheet itself: a row for each section. The name on the left, the
       comments in the middle, the marks on the right. */
    const nameW = 108;
    const marksW = 132;
    const noteW = width - nameW - marksW;
    const pad = 10;
    doc.y = 172;
    for (const section of SECTIONS) {
      const note = marks?.feedback?.[section.key] || '';
      const lines = section.parts.length > 1
        ? [...section.parts.map((part) => [part.name, `${shown(score(part.key))} / ${part.max}`]), ['Iomlán', `${sectionTotal(marks, section)} / ${section.max}`]]
        : [['', `${shown(score(section.parts[0].key))} / ${section.max}`]];
      const noteH = note ? doc.font('Helvetica').fontSize(10).heightOfString(note, { width: noteW - pad * 2, lineGap: 2 }) : 0;
      const marksH = lines.length * 17;
      /* A row is kept whole on one page. One too tall for any page (a comment
         of hundreds of short lines) is cut to a page, with an ellipsis: the
         whole of it is in the email itself. */
      const room = bottom() - doc.page.margins.top;
      const rowH = Math.min(room, Math.max(52, noteH + pad * 2, marksH + pad * 2));
      if (doc.y + rowH > bottom()) doc.addPage();
      const y = doc.y;
      doc.rect(left, y, width, rowH).strokeColor(RULE).lineWidth(1).stroke();
      doc.rect(left, y, nameW, rowH).fillColor(SOFT).fill();
      doc.moveTo(left + nameW, y).lineTo(left + nameW, y + rowH).strokeColor(RULE).stroke();
      doc.moveTo(left + nameW + noteW, y).lineTo(left + nameW + noteW, y + rowH).strokeColor(RULE).stroke();
      doc.font('Helvetica-Bold').fontSize(12).fillColor(INK).text(section.name, left + pad, y + pad, { width: nameW - pad * 2 });
      doc.font('Helvetica').fontSize(9).fillColor(GREY).text(section.en, left + pad, doc.y + 2, { width: nameW - pad * 2 });
      if (note) doc.font('Helvetica').fontSize(10).fillColor(BODY).text(note, left + nameW + pad, y + pad, { width: noteW - pad * 2, height: rowH - pad * 2, lineGap: 2, ellipsis: true });
      let lineY = y + pad;
      const mx = left + nameW + noteW + pad;
      for (const [label, value] of lines) {
        const whole = label === 'Iomlán' || !label;
        doc.font(whole ? 'Helvetica-Bold' : 'Helvetica').fontSize(whole ? 11 : 10).fillColor(whole ? INK : BODY)
          .text(label, mx, lineY, { width: marksW - pad * 2 });
        doc.font('Helvetica-Bold').fontSize(whole ? 11 : 10).fillColor(INK)
          .text(value, mx, lineY, { width: marksW - pad * 2, align: 'right' });
        lineY += 17;
      }
      doc.y = y + rowH;
    }

    // Iomlán: the whole oral
    if (doc.y + 60 > bottom()) doc.addPage();
    const totalY = doc.y;
    doc.rect(left, totalY, width, 44).fillColor(SOFT).fill();
    doc.rect(left, totalY, width, 44).strokeColor(RULE).stroke();
    doc.font('Helvetica-Bold').fontSize(13).fillColor(INK).text('Iomlán', left + pad, totalY + 15);
    doc.font('Helvetica-Bold').fontSize(18).fillColor(GREEN)
      .text(`${total} / ${TOTAL_MARKS} marc`, left, totalY + 12, { width: width - pad, align: 'right' });
    doc.y = totalY + 44 + 18;

    if (marks?.overall) {
      const room = bottom() - doc.page.margins.top - 30;
      const h = Math.min(room - pad * 2, doc.font('Helvetica').fontSize(10.5).heightOfString(marks.overall, { width: width - pad * 2, lineGap: 2 }));
      if (doc.y + h + pad * 2 + 30 > bottom()) doc.addPage();
      doc.font('Helvetica-Bold').fontSize(12).fillColor(INK).text('Aon nóta', left, doc.y);
      const boxY = doc.y + 6;
      doc.rect(left, boxY, width, h + pad * 2).strokeColor(RULE).stroke();
      doc.font('Helvetica').fontSize(10.5).fillColor(BODY).text(marks.overall, left + pad, boxY + pad, { width: width - pad * 2, height: h + 2, lineGap: 2, ellipsis: true });
      doc.y = boxY + h + pad * 2 + 18;
    }

    /* The bands: for each section that is graded, the table the marks were
       read against, with the band each mark fell in picked out. */
    for (const section of SECTIONS.filter((entry) => entry.parts.some((part) => part.bands))) {
      const graded = section.parts.filter((part) => part.bands);
      const rowH = 19;
      const tableH = rowH * 8 + 30;
      if (doc.y + tableH > bottom()) doc.addPage();
      doc.font('Helvetica-Bold').fontSize(12).fillColor(INK).text(`${section.name} (${section.max} marc)`, left, doc.y);
      let y = doc.y + 6;
      const colW = width / (graded.length + 1);
      const cell = (text, column, rowY, { bold = false, fill = null, color = BODY } = {}) => {
        const cx = left + colW * column;
        if (fill) doc.rect(cx, rowY, colW, rowH).fillColor(fill).fill();
        doc.rect(cx, rowY, colW, rowH).strokeColor(RULE).lineWidth(1).stroke();
        doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(10).fillColor(color).text(text, cx + 8, rowY + 5, { width: colW - 16 });
      };
      cell('Aicme', 0, y, { bold: true, fill: SOFT, color: INK });
      graded.forEach((part, index) => cell(part.name, index + 1, y, { bold: true, fill: SOFT, color: INK }));
      y += rowH;
      for (let row = 0; row < 6; row += 1) {
        cell(graded[0].bands[row].name, 0, y, { bold: true, color: INK });
        graded.forEach((part, index) => {
          const band = part.bands[row];
          const mine = bandFor(part, score(part.key)) === band.name;
          cell(`${band.min}-${band.max}`, index + 1, y, mine ? { bold: true, fill: '#caeabd', color: INK } : {});
        });
        y += rowH;
      }
      cell('Marc', 0, y, { bold: true, fill: SOFT, color: INK });
      graded.forEach((part, index) => cell(`${shown(score(part.key))} / ${part.max}`, index + 1, y, { bold: true, color: GREEN }));
      doc.y = y + rowH + 18;
    }

    doc.end();
  });
}
