// Validates src/data/extra-faqs.json against the pages it extends.
// Every key must reach at least ten questions in total on its page.
import fs from 'node:fs';

const extra = JSON.parse(fs.readFileSync('src/data/extra-faqs.json', 'utf8'));
const pages = JSON.parse(fs.readFileSync(process.argv[2] || 'scripts/faq-pages.json', 'utf8'));
const US = /\bcolor(s|ed|ing|ful)?\b|personaliz|organiz|\bcenter(ed|s)?\b|\bfiber|\bflavor|\bfavorite|optimiz|recogniz|\blabeled\b|\bgray\b|\baluminum\b|\bcatalog\b|\bcustomiz|\bfulfillment\b|\bjewelry\b/i;
const BANNED = /in today'?s\b|\bdelve|\belevat(e|es|ing)\b|\bunlock|\bseamless|\brobust\b|game[- ]changer|look no further|in conclusion|\btestament\b|\bembark|\bunleash|when it comes to|\bmeticulous|cutting[- ]edge|\bholistic\b/i;
let bad = 0;
for (const p of pages) {
  const list = extra[p.key] || [];
  const e = [];
  if (p.existingQuestions.length + list.length < 10) e.push(`${p.existingQuestions.length}+${list.length} questions, need 10`);
  const seen = new Set(p.existingQuestions.map((q) => q.toLowerCase()));
  list.forEach((f, i) => {
    if (!f.q?.trim().endsWith('?')) e.push(`#${i} question must end with ?`);
    const w = (f.a || '').split(/\s+/).filter(Boolean).length;
    if (w < 25 || w > 130) e.push(`#${i} answer ${w} words (25-130)`);
    if (/<[a-z]/i.test(f.q + f.a)) e.push(`#${i} plain text only`);
    if (seen.has(f.q.toLowerCase())) e.push(`#${i} repeats a question`);
    seen.add(f.q.toLowerCase());
    const t = `${f.q} ${f.a}`;
    if (US.test(t)) e.push(`#${i} US spelling "${t.match(US)[0]}"`);
    if (BANNED.test(t)) e.push(`#${i} banned phrase "${t.match(BANNED)[0]}"`);
    if (/\$\s?\d|\bAUD\b|\d\s?%/.test(t)) e.push(`#${i} no prices or percentages`);
  });
  if (e.length) { bad++; console.error(`${p.key}:\n  - ${e.join('\n  - ')}`); }
}
console.log(`check-extra-faqs: ${pages.length - bad}/${pages.length} pages pass`);
if (bad) process.exit(1);
