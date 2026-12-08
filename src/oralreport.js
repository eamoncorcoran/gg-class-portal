import PDFDocument from 'pdfkit';
import fsSync from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* The marking sheet for a mock oral, and the report made from it.
   ------------------------------------------------------------------
   SECTIONS is the Leaving Cert Irish oral: 240 marks in four parts. The
   examiner's sheet, the totals and the PDF are all drawn from this one list,
   so changing how an oral is marked means changing it here and nowhere else. */
export const SECTIONS = Object.freeze([
  { key: 'failtiu', name: 'Fáiltiú', en: 'Welcome', max: 5 },
  { key: 'filiocht', name: 'Léamh na filíochta', en: 'Poetry reading', max: 35 },
  { key: 'sraith', name: 'Sraith pictiúr', en: 'Picture series', max: 80 },
  { key: 'comhra', name: 'Comhrá', en: 'Conversation', max: 120 },
].map((section) => Object.freeze(section)));
export const TOTAL_MARKS = SECTIONS.reduce((sum, section) => sum + section.max, 0);

const tidy = (value, max) => String(value ?? '')
  .replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);

/* Whatever the page sent, made safe to keep: a whole mark inside each part's
   range, or null where none has been given yet, and feedback of a sane length. */
export function cleanMarks(body) {
  const scores = {};
  const feedback = {};
  for (const section of SECTIONS) {
    const raw = body?.scores?.[section.key];
    const number = raw === '' || raw === null || raw === undefined ? null : Math.round(Number(raw));
    scores[section.key] = Number.isFinite(number) ? Math.min(section.max, Math.max(0, number)) : null;
    feedback[section.key] = tidy(body?.feedback?.[section.key], 1500);
  }
  return { scores, feedback, overall: tidy(body?.overall, 3000) };
}

/* The parts still without a mark, by name: what the examiner is asked for. */
export const missingScores = (marks) => SECTIONS
  .filter((section) => marks?.scores?.[section.key] === null || marks?.scores?.[section.key] === undefined)
  .map((section) => section.name);

export const marksTotal = (marks) => SECTIONS.reduce((sum, section) => sum + (Number(marks?.scores?.[section.key]) || 0), 0);

export const reportFileName = (studentName) => {
  const plain = String(studentName || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ]/g, '').trim();
  return `Mock oral report - ${plain || 'student'}.pdf`;
};

const LOGO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'oral', 'logo.png');
const GREEN = '#3f922c';
const INK = '#101828';
const GREY = '#667085';
const BODY = '#344054';
const RULE = '#eaecf0';
const SOFT = '#f3faef';

/* The report as a PDF, held in memory: it is small, and it goes straight to an
   email or a download. */
export function buildReportPdf({ title, studentName, examinerName, date, marks }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: `Mock oral report: ${studentName}`, Author: 'Gaeilgeoir Guides' } });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const left = doc.page.margins.left;
    const width = doc.page.width - left - doc.page.margins.right;
    const bottom = () => doc.page.height - doc.page.margins.bottom;
    const total = marksTotal(marks);
    const percent = Math.round((total / TOTAL_MARKS) * 100);

    if (fsSync.existsSync(LOGO)) doc.image(LOGO, left, 42, { height: 44 });
    doc.font('Helvetica-Bold').fontSize(20).fillColor(INK).text('Mock oral report', left, 50, { width, align: 'right' });
    doc.font('Helvetica').fontSize(10).fillColor(GREY).text(title, left, 76, { width, align: 'right' });
    doc.moveTo(left, 104).lineTo(left + width, 104).strokeColor(RULE).lineWidth(1).stroke();

    const when = new Intl.DateTimeFormat('en-IE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Dublin' }).format(new Date(date));
    let x = left;
    for (const [label, value] of [['Student', studentName], ['Examiner', examinerName], ['Date', when]]) {
      doc.font('Helvetica').fontSize(9).fillColor(GREY).text(label.toUpperCase(), x, 120, { characterSpacing: 0.6 });
      doc.font('Helvetica-Bold').fontSize(12).fillColor(INK).text(value, x, 134, { width: width / 3 - 10 });
      x += width / 3;
    }

    const boxY = 170;
    doc.roundedRect(left, boxY, width, 74, 10).fillColor(SOFT).fill();
    doc.font('Helvetica').fontSize(10).fillColor(GREY).text('TOTAL', left + 20, boxY + 16, { characterSpacing: 0.6 });
    doc.font('Helvetica-Bold').fontSize(30).fillColor(GREEN).text(String(total), left + 20, boxY + 30, { continued: true })
      .font('Helvetica').fontSize(16).fillColor(GREY).text(`  / ${TOTAL_MARKS}`);
    doc.font('Helvetica-Bold').fontSize(30).fillColor(INK).text(`${percent}%`, left, boxY + 24, { width: width - 20, align: 'right' });

    doc.y = boxY + 100;
    for (const section of SECTIONS) {
      const score = Number(marks?.scores?.[section.key]) || 0;
      const note = marks?.feedback?.[section.key] || '';
      const noteHeight = note ? doc.font('Helvetica').fontSize(10.5).heightOfString(note, { width, lineGap: 2 }) + 12 : 0;
      if (doc.y + 50 + Math.min(noteHeight, 200) > bottom()) doc.addPage();
      const y = doc.y;
      doc.font('Helvetica-Bold').fontSize(13).fillColor(INK).text(section.name, left, y);
      doc.font('Helvetica').fontSize(9.5).fillColor(GREY).text(section.en, left, y + 17);
      doc.font('Helvetica-Bold').fontSize(13).fillColor(INK).text(`${score} / ${section.max}`, left, y, { width, align: 'right' });
      const barY = y + 34;
      doc.roundedRect(left, barY, width, 5, 2.5).fillColor(RULE).fill();
      if (score > 0) doc.roundedRect(left, barY, Math.max(5, (width * score) / section.max), 5, 2.5).fillColor(GREEN).fill();
      doc.y = barY + 15;
      if (note) {
        doc.font('Helvetica').fontSize(10.5).fillColor(BODY).text(note, left, doc.y, { width, lineGap: 2 });
        doc.moveDown(0.5);
      }
      doc.moveDown(1);
    }

    if (marks?.overall) {
      if (doc.y + 90 > bottom()) doc.addPage();
      doc.moveTo(left, doc.y).lineTo(left + width, doc.y).strokeColor(RULE).lineWidth(1).stroke();
      doc.moveDown(0.9);
      doc.font('Helvetica-Bold').fontSize(13).fillColor(INK).text('Overall feedback', left);
      doc.moveDown(0.4);
      doc.font('Helvetica').fontSize(10.5).fillColor(BODY).text(marks.overall, left, doc.y, { width, lineGap: 2 });
    }

    doc.end();
  });
}
