// Small HTML helpers for cleaning old WordPress content (no dependencies).

const ENT = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', laquo: '«', raquo: '»', mdash: '—', ndash: '–', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', bull: '•', deg: '°', times: '×', plusmn: '±', shy: '' };

export function decode(s) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => (n.toLowerCase() in ENT ? ENT[n.toLowerCase()] : m));
}

export const squash = (s) => decode(s).replace(/[ \s]+/g, ' ').trim();

/** Plain text of an HTML fragment. */
export function text(html) {
  return squash(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' '));
}

/** Split HTML into text blocks (paragraphs, headings, list items), keeping order. */
export function blocks(html) {
  const marked = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(p|div|h[1-6]|li|tr|section|ul|ol|table|tbody)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  return decode(marked)
    .split(/\n+/)
    .map((l) => l.replace(/[ \s]+/g, ' ').trim())
    .filter(Boolean);
}

const ALLOWED = new Set(['p', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'strong', 'b', 'em', 'i', 'br', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'a', 'blockquote']);

/**
 * Sanitize article HTML: keep a small set of tags, drop attributes (except a[href]),
 * drop images, iframes, page-builder wrappers and empty paragraphs.
 */
export function cleanHtml(html, { rewriteLink } = {}) {
  let h = html
    .replace(/<(script|style|iframe|noscript|form|select|button)[\s\S]*?<\/\1>/gi, '')
    .replace(/<div class="subcategory">[\s\S]*?<\/div>/gi, '')
    .replace(/<img[^>]*>/gi, '')
    .replace(/\[[a-z_-]+[^\]]*\]/gi, '') // shortcodes
    .replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi, '');
  h = h.replace(/<(\/?)([a-z0-9]+)\b([^>]*)>/gi, (m, close, tag, attrs) => {
    tag = tag.toLowerCase();
    if (tag === 'b') tag = 'strong';
    if (tag === 'i') tag = 'em';
    if (tag === 'h5' || tag === 'h6') tag = 'h4';
    if (!ALLOWED.has(tag)) return close ? '' : '';
    if (close) return `</${tag}>`;
    if (tag === 'a') {
      const href = (attrs.match(/href\s*=\s*"([^"]*)"/i) || attrs.match(/href\s*=\s*'([^']*)'/i) || [])[1];
      if (!href) return '<a>';
      const out = rewriteLink ? rewriteLink(decode(href)) : decode(href);
      return out ? `<a href="${out.replace(/"/g, '&quot;')}">` : '<a>';
    }
    return tag === 'br' ? '<br>' : `<${tag}>`;
  });
  h = h
    .replace(/<a>([\s\S]*?)<\/a>/gi, '$1')
    .replace(/&nbsp;/g, ' ')
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/<(p|li|h2|h3|h4|strong|em)>\s*(<br>\s*)*<\/\1>/gi, '')
    .replace(/<(p|li|h2|h3|h4|strong|em)>\s*(<br>\s*)*<\/\1>/gi, '')
    .replace(/\n{2,}/g, '\n')
    .trim();
  // wrap loose text lines (WordPress autop-like) into paragraphs
  const lines = h.split('\n');
  const out = [];
  for (const raw of lines) {
    const l = raw.trim();
    if (!l) continue;
    if (/^<(p|h2|h3|h4|ul|ol|li|\/ul|\/ol|table|\/table|thead|tbody|\/tbody|tr|\/tr|td|th|blockquote|\/blockquote)/i.test(l)) out.push(l);
    else out.push(`<p>${l}</p>`);
  }
  return out.join('\n');
}

/** Rows of all <tr> in HTML as arrays of cell texts. */
export function tableRows(html) {
  const rows = [];
  for (const tr of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...tr[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => ({ text: text(c[1]), strong: /<(strong|b)\b/i.test(c[1]) }));
    if (cells.length) rows.push(cells);
  }
  return rows;
}

const TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'j', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
export function slugify(s) {
  return s.toLowerCase().split('').map((c) => (c in TR ? TR[c] : c)).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** "ИВАНОВ ИВАН ИВАНОВИЧ" -> "Иванов Иван Иванович" */
export function titleCaseName(s) {
  if (s !== s.toUpperCase()) return s.trim();
  return s.toLowerCase().replace(/(^|[\s(-])([а-яёa-z])/g, (_, a, b) => a + b.toUpperCase()).trim();
}

export function parsePrice(s) {
  const t = s.replace(/\s+/g, ' ').trim();
  if (!t) return null;
  if (/бесплатн/i.test(t)) return { value: 0, text: 'Бесплатно' };
  const from = /^от\s/i.test(t);
  const m = t.replace(/(\d)\s+(?=\d{3}\b)/g, '$1').match(/\d+(?:[.,]\d+)?/);
  if (!m) return { value: null, text: t };
  return { value: Math.round(parseFloat(m[0].replace(',', '.'))), from, text: t };
}
