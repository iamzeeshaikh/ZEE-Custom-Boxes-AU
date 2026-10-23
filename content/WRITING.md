# Writing product copy for zeecustomboxes.com.au

Each product page gets its own file, `src/data/product-copy/<slug>.json`. When the
file exists, the page shows it instead of the old template description, short
description and generated FAQs. Validate every file before you finish:

```
node scripts/check-product-copy.mjs <slug> [<slug> ...]
node scripts/check-product-dupes.mjs <slug> [<slug> ...]
```

Both must pass. Fix and re-run until they do.

## Why this exists

Google indexed only part of this site and ranks the rest around position 60.
373 product pages were built from about 30 templates with the product name swapped
in, so two products of the same type read the same, sentence for sentence. The fix
is a page that could only be about this one product.

## File format

```json
{
  "intro": "<p>…</p><p>…</p>",
  "body": "<h2>…</h2><p>…</p> …",
  "faqs": [{ "q": "…?", "a": "…" }]
}
```

- **intro**: 45-120 words, one or two `<p>`, no links. It sits beside the product
  photo above the price and quote button. Say what the product is, who buys it and
  the one or two choices that matter most. No "Order today".
- **body**: 650-1,600 words of HTML in the Description tab. Allowed tags: `h2 h3 p
  ul ol li table thead tbody tr th td strong em a`. At least four `<h2>`. It must
  hold **one table, one numbered list (`<ol>`) and one bullet list (`<ul>`)**, each
  used because it suits the content: a table to compare options, a numbered list
  for steps in order, bullets for parallel points. Name the product at least once.
- **faqs**: 10-14 plain-text pairs. Questions end with `?`; answers run 25-130
  words. These become FAQPage schema, so each answer must make sense on its own.

## What makes a page unique

Write from the product, not from the category. Before writing, ask what a buyer
of *this* item needs to decide that a buyer of the item next to it does not:

- What goes inside it, and what that does to size, board, coating or adhesive.
- Where it is used: shop shelf, freezer, courier van, wedding table, car bumper.
- What goes wrong when it is specified badly, and how to avoid that.
- The real choices from the product's own spec list, and when each one fits.
- Australian context only where it is true and useful: sun and heat for outdoor
  stickers, humidity in Queensland, long courier legs to Perth or Darwin, food
  contact and allergen labelling, tradies and market stalls. Never pad with it.

Each batch you get holds products of one family, and your pages are compared with
each other. **Do not reuse an outline.** Vary section headings, section order, the
table's subject (sizes on one page, finishes on another, use-cases on a third),
what the numbered list walks through, and the FAQ questions. Two stickers in the
same batch should have almost no FAQ question in common. If two products really are
near-variants (white vs black of the same box), say plainly how they differ and
when to choose each, then spend the page on what is specific to that variant.

## Voice

Australian English: colour, personalised, organise, centre, fibre, mould, labelled,
catalogue, aluminium, grey, jewellery (product names keep their own spelling).
Second person, plain words, short sentences mixed with longer ones, concrete
details, the odd opinion ("for a market stall, skip the foil"). It should read like
an experienced packaging rep wrote it.

Do not use: "in today's world", delve, elevate, unlock, seamless, robust,
game-changer, "look no further", "whether you're … or …" openers, "in conclusion",
testament, embark, unleash, "when it comes to", meticulous, cutting-edge, holistic,
synergy, "take it to the next level", "stand out from the crowd", stacks of three
adjectives, a summary line closing every paragraph, emoji, more than eight em dashes.

## Facts: only these

Company facts you may state (they are on the site already):

- Free design service with unlimited revisions; a 3D digital proof (mockup) and a
  flat dieline are sent for approval before anything is printed.
- No minimum order quantity on the site's quote terms. Pricing drops as quantity rises.
- Standard production 7-14 business days after artwork approval; express
  production on request for urgent orders.
- Quote within 24 hours on business days, no obligation. Phone +61 488 860 926.
- Tracked delivery Australia-wide. Office at 903/50 Clarence St, Sydney.
- Printing in CMYK with Pantone matching; finishes such as gloss or matte
  lamination, soft-touch, spot UV, foil, embossing and debossing; eco options such
  as recycled board, FSC-certified kraft and soy-based inks.
- Artwork: AI, PDF, EPS or 300 DPI TIFF with 3 mm bleed and outlined fonts.
- Quality guarantee: a defect or a print that does not match the approved proof is
  reprinted or refunded.

Product facts come only from that product's `specs` list in your batch file. Do not
contradict it, and do not restate its minimum-quantity, turnaround or shipping lines
as promises; leave those to the Specifications tab.

Never invent: prices or dollar figures, percentages, client names, testimonials,
review counts, awards, certifications, test results, years in business or stock
levels. General packaging know-how (what E-flute is, why greaseproof coating
matters, how vinyl handles UV) is fine when it is accurate.

## Internal links

- Use `<a href="/path" class="desc-link">anchor</a>`, paths from `scripts/routes.json`
  only, no trailing slash.
- **At most one link in each section** (the block under one `<h2>` or `<h3>`, and the
  block before the first heading). Most sections should have none.
- Anchors are 3-8 words that describe the page they point to, inside a sentence
  that reads fine without the link. Never "click here", "learn more", "explore our".
- No links inside headings, in the intro or in FAQs. Never link the page to itself
  or the same page twice.
- **Keep every existing link.** Each product in your batch has `requiredLinks`: the
  pages its current description links to. Every one of those `href`s must appear in
  your body, with a new descriptive anchor in a sentence where it belongs. You may
  add one or two more where they help a reader (the category page, a closely
  related product, a blog guide, a city page), still one per section.

## Location pages

Files go in `src/data/location-copy/<slug>.json` and are checked with
`node scripts/check-location-copy.mjs <slug>`:

```json
{ "body": "<h2>…</h2> …", "faqs": [{ "q": "…?", "a": "…" }] }
```

- **body**: 450-1,300 words, at least three `<h2>`, one table, one `<ol>`, one `<ul>`.
  It renders as its own section under the page intro, so do not repeat the intro,
  the "why choose us" panel or the four-step delivery panel the template already shows.
- **faqs**: 10-14, replacing the page's current eight. Keep the useful questions in
  your own words, drop the generic ones, and add questions a buyer in that place
  would actually ask.
- Write about how packaging is bought and used *in that place*: its main
  industries and the products they ship, its climate and what that does to board
  and adhesives, distance and freight from a Sydney office, markets, tourism,
  seasons, regional towns around it. Use only well-known, accurate facts about the
  place; never invent local clients, delivery days, depots, warehouses, staff or
  stats. Do not claim a local office: the only office is in Sydney.
- City pages that share a state must not read alike: Geelong and Ballarat, or
  Cairns, Townsville and Toowoomba, need different angles, tables and FAQs.
- Links: same rules as products, one per section at most, from `scripts/routes.json`.
  Good targets are product categories, products and blog guides that fit the local
  industries, and the state or nearby city pages.
