export interface FaqItem { q: string; a: string; }

/**
 * Product FAQs are normally generated (see productFaqs.ts), but a handful of
 * products carry their own hand-written HTML in `product.faqs`. That markup
 * follows one shape: an <h3> holding the question, then the answer text until
 * the next <h3>. Parsing it here keeps the schema matched to what renders.
 */
export function parseFaqHtml(html: string): FaqItem[] {
  if (!html) return [];
  const out: FaqItem[] = [];
  const parts = html.split(/<h3[^>]*>/i).slice(1);
  for (const part of parts) {
    const close = part.search(/<\/h3>/i);
    if (close < 0) continue;
    const q = stripTags(part.slice(0, close)).replace(/^\s*\d+[.)]\s*/, '').trim();
    const a = stripTags(part.slice(close + 5)).trim();
    if (q && a) out.push({ q, a });
  }
  return out;
}

function stripTags(s: string): string {
  return s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** FAQPage JSON-LD built from the same items the page renders. */
export function buildFaqSchema(items: FaqItem[]): object | null {
  const clean = items.filter(i => i && i.q && i.a);
  if (!clean.length) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: clean.map(i => ({
      '@type': 'Question',
      name: i.q,
      acceptedAnswer: { '@type': 'Answer', text: i.a },
    })),
  };
}
