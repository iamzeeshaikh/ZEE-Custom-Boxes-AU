// Measures how much of each rendered product, category and location page is
// template text: sentences (with the page's own name masked) that also appear
// on more than COMMON other pages of the same kind. Run after `astro build`.
import fs from 'node:fs';
import path from 'node:path';

const DIST = 'dist';
const COMMON = Number(process.env.BP_COMMON || 4);
const CEILING = Number(process.env.BP_CEILING || 100);
const verbose = process.argv.includes('--verbose');

function text(html) {
  const main = html.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? html;
  return main
    .replace(/<(script|style|nav|form|header|footer)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|li|h[1-6]|td|th|div|summary|dt|dd)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ');
}
function sentences(t, name) {
  const re = name ? new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi') : null;
  return t.split(/\n|(?<=[.!?])\s+/).map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => s.split(' ').length > 5)
    .map((s) => ({ raw: s, key: (re ? s.replace(re, 'NAME') : s).toLowerCase() }));
}
function group(dir, filter = () => true) {
  const out = [];
  const base = path.join(DIST, dir);
  if (!fs.existsSync(base)) return out;
  for (const f of fs.readdirSync(base)) {
    const file = fs.statSync(path.join(base, f)).isDirectory() ? path.join(base, f, 'index.html') : path.join(base, f);
    if (!file.endsWith('.html') || !fs.existsSync(file) || !filter(f)) continue;
    const html = fs.readFileSync(file, 'utf8');
    const name = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '').replace(/<[^>]+>/g, '').trim();
    out.push({ url: '/' + path.join(dir, f).replace(/\/?index\.html$|\.html$/, ''), sents: sentences(text(html), name) });
  }
  return out;
}
function report(label, pages) {
  const df = new Map();
  for (const p of pages) for (const k of new Set(p.sents.map((s) => s.key))) df.set(k, (df.get(k) || 0) + 1);
  const rows = pages.map((p) => {
    let all = 0, shared = 0;
    for (const s of p.sents) { const w = s.raw.split(' ').length; all += w; if (df.get(s.key) > COMMON) shared += w; }
    return { url: p.url, words: all, pct: all ? Math.round((100 * shared) / all) : 0 };
  }).sort((a, b) => b.pct - a.pct);
  const avg = Math.round(rows.reduce((a, r) => a + r.pct, 0) / (rows.length || 1));
  console.log(`${label}: ${rows.length} pages, avg template share ${avg}%, worst ${rows[0]?.pct}% (${rows[0]?.url})`);
  if (verbose) {
    const top = [...df.entries()].filter(([, n]) => n > COMMON).sort((a, b) => b[1] - a[1]).slice(0, 40);
    for (const [k, n] of top) console.log(`  ${n}x  ${k.slice(0, 140)}`);
  }
  return rows.filter((r) => r.pct > CEILING);
}
const isLoc = (f) => /^(custom-|kraft-boxes-|food-packaging-)/.test(f) && !['custom-packaging-australia'].includes(f.replace(/\.html$/, ''));
const bad = [
  ...report('products', group('product')),
  ...report('categories', group('product-category')),
  ...report('locations', group('', isLoc)),
];
if (bad.length) {
  for (const b of bad.slice(0, 20)) console.error(`  over ${CEILING}%: ${b.url} ${b.pct}%`);
  console.error(`check-boilerplate: ${bad.length} page(s) over the ${CEILING}% ceiling`);
  process.exit(1);
}
