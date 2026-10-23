// Page-against-page similarity of the hand-written product copy.
// Jaccard containment over 6-word shingles (intro + body + FAQs), with each
// page's own product name masked and shingles found on more than COMMON files
// dropped, so a shared phrase such as "free 3D digital proof" is not counted.
//   node scripts/check-product-dupes.mjs [slug ...]  -> only pairs touching these
import fs from 'node:fs';

const DIR = process.env.COPY_DIR || 'src/data/product-copy';
const CEILING = Number(process.env.DUP_CEILING || 25);
const COMMON = Number(process.env.DUP_COMMON || 4);
const products = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
const nameOf = Object.fromEntries(products.map((p) => [p.slug, p.name]));
const only = new Set(process.argv.slice(2));

for (const s of only) if (!fs.existsSync(`${DIR}/${s}.json`)) { console.error(`no copy file for: ${s}`); process.exit(1); }
const docs = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => {
  const slug = f.replace(/\.json$/, '');
  const c = JSON.parse(fs.readFileSync(`${DIR}/${f}`, 'utf8'));
  let t = [c.intro, c.body, ...(c.faqs || []).map((x) => `${x.q} ${x.a}`)].join(' ')
    .replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').toLowerCase();
  const n = (nameOf[slug] || slug).toLowerCase();
  t = t.split(n).join(' name ').replace(/[^a-z0-9 ]+/g, ' ');
  const w = t.split(/\s+/).filter(Boolean);
  const sh = new Set();
  for (let i = 0; i + 6 <= w.length; i++) sh.add(w.slice(i, i + 6).join(' '));
  return { slug, sh };
});
const df = new Map();
for (const d of docs) for (const s of d.sh) df.set(s, (df.get(s) || 0) + 1);
// Template share: how much of a page is phrasing that 5+ other pages also use.
// This catches a writer reusing one outline across a batch, which the pairwise
// check below cannot see once those shingles are dropped as "common".
const TEMPLATE_CEILING = Number(process.env.TEMPLATE_CEILING || 12);
const templ = [];
for (const d of docs) {
  if (only.size && !only.has(d.slug)) continue;
  let n = 0; for (const s of d.sh) if (df.get(s) > COMMON) n++;
  const pct = Math.round((100 * n) / Math.max(1, d.sh.size));
  if (pct > TEMPLATE_CEILING) templ.push(`${pct}% template phrasing  ${d.slug}`);
}
for (const d of docs) d.sh = new Set([...d.sh].filter((s) => df.get(s) <= COMMON));

const hits = [];
for (let i = 0; i < docs.length; i++) for (let j = i + 1; j < docs.length; j++) {
  const a = docs[i], b = docs[j];
  if (only.size && !only.has(a.slug) && !only.has(b.slug)) continue;
  let n = 0; for (const s of a.sh) if (b.sh.has(s)) n++;
  const pct = Math.round((100 * n) / Math.max(1, Math.min(a.sh.size, b.sh.size)));
  if (pct > CEILING) hits.push(`${pct}%  ${a.slug} ~ ${b.slug}`);
}
let max = 0, pair = '';
for (let i = 0; i < docs.length; i++) for (let j = i + 1; j < docs.length; j++) {
  const a = docs[i], b = docs[j]; let n = 0; for (const s of a.sh) if (b.sh.has(s)) n++;
  const pct = (100 * n) / Math.max(1, Math.min(a.sh.size, b.sh.size)); if (pct > max) { max = pct; pair = `${a.slug} ~ ${b.slug}`; }
}
console.log(`check-product-dupes: ${docs.length} files, most similar pair ${Math.round(max)}% (${pair})`);
if (templ.length) { console.error(templ.join('\n')); console.error(`${templ.length} file(s) over ${TEMPLATE_CEILING}% template phrasing`); }
if (hits.length || templ.length) { if (hits.length) { console.error(hits.join('\n')); console.error(`${hits.length} pair(s) over ${CEILING}%`); } process.exit(1); }
