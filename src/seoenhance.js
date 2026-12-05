'use strict';
/* Small SEO helpers shared by the templates (kept out of render.js so template rewrites do not clash with them). */
const { esc } = require('./util');

// wrap the FIRST occurrence of `name` in already-escaped text with <strong> (semantic emphasis for readers, never repeated)
function emph(escapedText, name) {
  const n = esc(String(name || '').trim());
  if (!n || n.length < 3) return escapedText;
  const i = escapedText.toLowerCase().indexOf(n.toLowerCase());
  if (i < 0 || /<[^>]*$/.test(escapedText.slice(0, i))) return escapedText;
  return escapedText.slice(0, i) + '<strong>' + escapedText.slice(i, i + n.length) + '</strong>' + escapedText.slice(i + n.length);
}

// CollectionPage + ItemList (summary ItemList: position + url) for tag / category / listing hubs
function collectionLd({ name, url, desc, items, abs, dateModified }) {
  const list = (items || []).slice(0, 24);
  return Object.assign({ '@context': 'https://schema.org', '@type': 'CollectionPage', name, url, inLanguage: 'en', isAccessibleForFree: true },
    desc ? { description: desc } : {}, dateModified ? { dateModified } : {},
    list.length ? { mainEntity: { '@type': 'ItemList', numberOfItems: list.length, itemListElement: list.map((it, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(it.url), name: it.name })) } } : {});
}

module.exports = { emph, collectionLd };
