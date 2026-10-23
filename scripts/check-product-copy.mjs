// Validates hand-written product copy in src/data/product-copy/<slug>.json.
//   node scripts/check-product-copy.mjs            -> every file
//   node scripts/check-product-copy.mjs slug slug  -> just those
// Exits 1 on any error so the build stops. Rules are in content/WRITING.md.
import fs from 'node:fs';
import path from 'node:path';

const DIR = 'src/data/product-copy';
const products = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
const routes = new Set(JSON.parse(fs.readFileSync('scripts/routes.json', 'utf8')).map((r) => r.href));
const required = JSON.parse(fs.readFileSync('scripts/required-links.json', 'utf8'));
const bySlug = Object.fromEntries(products.map((p) => [p.slug, p]));

const BANNED = [
  /in today'?s\b/i, /\bdelve/i, /\belevat(e|es|ing)\b/i, /\bunlock/i, /\bseamless/i, /\brobust\b/i, /game[- ]changer/i,
  /look no further/i, /^whether you'?re/im, /in conclusion/i, /\btestament\b/i, /\bembark/i, /\bunleash/i,
  /\bnavigat(e|ing) the\b/i, /\bharness(ing)? the power/i, /\bstands? out from the crowd\b/i, /\bwhen it comes to\b/i,
  /\bbespoke solutions?\b/i, /\bone-stop\b/i, /\bsecret weapon\b/i, /\btake (it|your \w+) to the next level/i,
  /\bmeticulous/i, /\bcutting[- ]edge\b/i, /\bin the realm of\b/i, /\btapestry\b/i, /\bsynerg/i, /\bholistic\b/i,
  /\bclick here\b/i, /\blearn more\b/i, /\bread more\b/i, /\bdiscover our\b/i, /\bexplore our\b/i,
];
// Australian spelling: flag the US forms.
const US = /\bcolor(s|ed|ing|ful|way)?\b|personaliz|organiz|\bcenter(ed|s)?\b|\bfiber|\bflavor|\bfavorite|optimiz|recogniz|\blabeled\b|\blabeling\b|\bgray\b|\baluminum\b|\bcatalog\b|\bmold(ed|s|ing)?\b|\bcustomiz|\bminimiz|\bmaximiz|\bprioritiz|\bstandardiz|\bspecializ|\bemphasiz|\bvisualiz|\bfulfillment\b|\bliter\b|\bmeter(s)?\b|\btraveled\b|\bdefense\b|\bjewelry\b/i;
const GENERIC_ANCHOR = /^(click here|here|learn more|read more|see more|this page|our range|our products|view our collection|discover our range)$/i;

const words = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').split(/\s+/).filter(Boolean).length;
const plain = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

function check(slug, copy) {
  const e = [];
  const p = bySlug[slug];
  if (!p) return [`no product with slug ${slug}`];
  const name = p.name;
  // Product names are allowed to carry US spelling ("Favor Boxes"); mask them first.
  const mask = (t) => products.reduce((s, x) => s.split(x.name).join('NAME'), t);

  // intro
  if (typeof copy.intro !== 'string') e.push('intro missing');
  else {
    const w = words(copy.intro);
    if (w < 45 || w > 120) e.push(`intro is ${w} words (45-120)`);
    if (/<a\s/i.test(copy.intro)) e.push('intro must not contain links');
    if (!/^<p>/.test(copy.intro.trim())) e.push('intro must be <p> paragraphs');
  }

  // body
  const body = copy.body || '';
  const bw = words(body);
  if (bw < 650) e.push(`body is ${bw} words (min 650)`);
  if (bw > 1600) e.push(`body is ${bw} words (max 1600)`);
  const h2 = (body.match(/<h2>/g) || []).length;
  if (h2 < 4) e.push(`body has ${h2} <h2> (min 4)`);
  if (/<h1/i.test(body)) e.push('body must not contain <h1>');
  for (const tag of ['table', 'ol', 'ul']) if (!new RegExp(`<${tag}[\\s>]`).test(body)) e.push(`body needs a <${tag}>`);
  const badTag = body.match(/<(?!\/?(h2|h3|p|ul|ol|li|table|thead|tbody|tr|th|td|strong|em|a)\b)[a-z][^>]*>/i);
  if (badTag) e.push(`disallowed tag ${badTag[0]}`);
  if (/<h[23][^>]*>[^<]*<a /i.test(body)) e.push('no links inside headings');
  if (!plain(body).toLowerCase().includes(name.toLowerCase().replace(/^order\s+/, ''))) e.push(`body never names "${name}"`);

  // headings unique within page
  const heads = [...body.matchAll(/<h[23]>([\s\S]*?)<\/h[23]>/g)].map((m) => plain(m[1]).toLowerCase());
  if (new Set(heads).size !== heads.length) e.push('duplicate heading inside the page');

  // links: one per section, descriptive, valid, required kept
  const sections = body.split(/(?=<h[23]>)/);
  const seen = new Set();
  sections.forEach((sec, i) => {
    const links = [...sec.matchAll(/<a\s+([^>]*)>([\s\S]*?)<\/a>/g)];
    if (links.length > 1) e.push(`section ${i} ("${plain(sec).slice(0, 40)}") has ${links.length} links (max 1)`);
    for (const [, attrs, anchor] of links) {
      const href = attrs.match(/href="([^"]+)"/)?.[1];
      if (!/class="desc-link"/.test(attrs)) e.push(`link to ${href} needs class="desc-link"`);
      if (!href || !routes.has(href)) e.push(`link to unknown route ${href}`);
      if (href === `/product/${slug}`) e.push('page links to itself');
      if (seen.has(href)) e.push(`links twice to ${href}`);
      seen.add(href);
      const aw = plain(anchor).split(' ').length;
      if (aw < 3 || aw > 8) e.push(`anchor "${plain(anchor)}" is ${aw} words (3-8)`);
      if (GENERIC_ANCHOR.test(plain(anchor))) e.push(`generic anchor "${plain(anchor)}"`);
    }
  });
  for (const r of required[slug] || []) if (!seen.has(r)) e.push(`must keep the existing link to ${r}`);

  // faqs
  const faqs = Array.isArray(copy.faqs) ? copy.faqs : [];
  if (faqs.length < 10 || faqs.length > 14) e.push(`${faqs.length} FAQs (10-14)`);
  const qs = new Set();
  faqs.forEach((f, i) => {
    if (!f.q || !f.a) return e.push(`faq ${i} missing q or a`);
    if (!/\?$/.test(f.q.trim())) e.push(`faq ${i} question must end with ?`);
    if (/<[a-z]/i.test(f.q + f.a)) e.push(`faq ${i} must be plain text`);
    const aw = words(f.a);
    if (aw < 25 || aw > 130) e.push(`faq ${i} answer is ${aw} words (25-130)`);
    if (qs.has(f.q.toLowerCase())) e.push(`faq ${i} duplicate question`);
    qs.add(f.q.toLowerCase());
  });

  // whole-page text rules
  const all = [copy.intro || '', body, ...faqs.map((f) => `${f.q} ${f.a}`)].join(' ');
  const text = plain(all);
  for (const re of BANNED) { const m = text.match(re); if (m) e.push(`banned phrase "${m[0]}"`); }
  const us = mask(text).match(US);
  if (us) e.push(`US spelling "${us[0]}" (site is Australian English)`);
  if (/\$\s?\d|\bAUD\b|\d\s?%/.test(text)) e.push('no prices or percentages in copy');
  const dashes = (text.match(/—/g) || []).length;
  if (dashes > 8) e.push(`${dashes} em dashes (max 8)`);
  return e;
}

const only = process.argv.slice(2);
const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).filter((f) => !only.length || only.includes(f.replace(/\.json$/, '')));
// A slug that matches no file must fail, or a mistyped list passes as 0/0.
const missing = only.filter((s) => !files.includes(`${s}.json`));
if (missing.length) { console.error(`no copy file for: ${missing.join(' ')}`); process.exit(1); }
if (!files.length) { console.error('no files checked'); process.exit(1); }
let bad = 0;
for (const f of files) {
  const slug = f.replace(/\.json$/, '');
  let copy;
  try { copy = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); } catch (err) { console.error(`${slug}: invalid JSON ${err.message}`); bad++; continue; }
  const errs = check(slug, copy);
  if (errs.length) { bad++; console.error(`${slug}:\n  - ${errs.join('\n  - ')}`); }
}
console.log(`check-product-copy: ${files.length - bad}/${files.length} files pass`);
if (bad) process.exit(1);
