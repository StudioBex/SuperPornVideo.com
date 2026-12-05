'use strict';
const { esc, hash, cap, truncate, slugify, list } = require('./util');
const cats = require('./categories');

const regionNames = (() => { try { return new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) { return null; } })();
function countryName(code) {
  if (!code) return '';
  const c = code.split(':')[0];
  try { return (regionNames && regionNames.of(c)) || c; } catch (e) { return c; }
}
const jsonLd = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

module.exports = function makeRenderer(ctx) {
  const { cfg, t } = ctx;
  const abs = (p) => cfg.origin + p;
  const catOf = (slug) => cats.find((c) => c.slug === slug);
  const catLabel = (c) => c[t.code] || c.en;
  const banAttr = (m) => (m.banned.length ? ` data-ban="${esc(m.banned.join(','))}"` : '');
  const dnsHost = (() => { const m = ctx.models.find((x) => /^https:\/\//.test(x.thumb)); try { return m ? new URL(m.thumb).origin : ''; } catch (e) { return ''; } })();

  function badge(m) {
    if (!m.online) return `<span class="badge off">${t.badge.offline}</span>`;
    return m.free ? `<span class="badge">${t.badge.live}</span>` : `<span class="badge show">${t.badge.show}</span>`;
  }
  const dot = (m) => `<span class="dot${!m.online ? ' off' : m.free ? '' : ' show'}"></span>`;
  const ph = "this.onerror=null;this.src='/assets/ph.svg'";

  function card(m, i) {
    const eager = i < 4;
    const sub = [m.rating ? '★ ' + m.rating.toFixed(1) : '', countryName(m.country)].filter(Boolean).join(' · ');
    return `<article class="card"${banAttr(m)}>
<a class="thumb" href="${m.url}"><img src="${esc(m.thumb || '/assets/ph.svg')}" alt="${esc(m.id)} live cam" width="320" height="240" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" onerror="${ph}">${badge(m)}${m.rating ? `<span class="rate">★ ${m.rating.toFixed(1)}</span>` : ''}</a>
<div class="meta"><a class="name" href="${m.url}">${esc(m.id)}</a><span class="sub">${esc(sub || catLabel(catOf(m.catSlug)))}</span></div>
<a class="cta" href="${esc(m.aff)}" target="_blank" rel="nofollow sponsored noopener">${m.online ? t.watch : t.watchOffline}</a>
</article>`;
  }
  const grid = (models) => models.length ? `<div class="grid">${models.map(card).join('')}</div>` : `<p>${t.noModels}</p>`;

  function pager(base, page, pages) {
    if (pages <= 1) return '';
    const href = (p) => (p === 1 ? base : `${base}page/${p}/`);
    const nums = [];
    for (let p = 1; p <= pages; p++) if (p === 1 || p === pages || Math.abs(p - page) <= 2) nums.push(p);
    let out = '', last = 0;
    if (page > 1) out += `<a href="${href(page - 1)}" rel="prev">${t.prev}</a>`;
    for (const p of nums) {
      if (p - last > 1) out += '<span>…</span>';
      out += p === page ? `<span class="cur">${p}</span>` : `<a href="${href(p)}">${p}</a>`;
      last = p;
    }
    if (page < pages) out += `<a href="${href(page + 1)}" rel="next">${t.next}</a>`;
    return `<nav class="pager" aria-label="${t.page}">${out}</nav>`;
  }

  function crumbs(items) {
    const html = items.map((c, i) => (i < items.length - 1 ? `<a href="${c[1]}">${esc(c[0])}</a>` : `<span>${esc(c[0])}</span>`)).join(' › ');
    const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[0], item: abs(c[1]) })) };
    return { html: `<p class="crumbs">${html}</p>`, ld };
  }

  function itemList(models) {
    return { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: models.slice(0, 20).map((m, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(m.url), name: m.id })) };
  }

  const tabs = (on) => {
    const k = ['home', 'live', 'top', 'all', 'tags'];
    const href = { home: '/', live: '/live/', top: '/top/', all: '/models/', tags: '/tags/' };
    return `<nav class="tabs" aria-label="Main">${k.map((x) => `<a class="${on === x ? 'on' : ''}" href="${href[x]}">${t.nav[x]}<small>${t.navSub[x]}</small></a>`).join('')}</nav>`;
  };
  const catNav = (on) => `<nav class="cats" aria-label="Categories">${cats.filter((c) => ctx.byCat[c.slug] && ctx.byCat[c.slug].length).map((c) => `<a class="${on === c.slug ? 'on' : ''}" href="/${c.slug}/">${esc(catLabel(c))}</a>`).join('')}</nav>`;

  function layout(o) {
    const canonical = abs(o.path);
    const robots = cfg.mock || o.noindex ? 'noindex,nofollow' : 'index,follow,max-image-preview:large';
    const img = o.image && /^https:\/\//.test(o.image) ? o.image : o.image ? abs(o.image) : '';
    const ld = ((o.ld && o.ld.length) ? o.ld : [{ '@context': 'https://schema.org', '@type': 'WebPage', name: o.title, url: canonical, inLanguage: t.code }]).map(jsonLd).join('\n');
    return `<!doctype html>
<html lang="${t.code}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(truncate(o.desc, 158))}">
<meta name="robots" content="${robots}">
<meta name="rating" content="RTA-5042-1996-1400-1577-RTA">
<meta name="theme-color" content="#0d0c12">
<link rel="canonical" href="${canonical}">
${o.prev ? `<link rel="prev" href="${abs(o.prev)}">\n` : ''}${o.next ? `<link rel="next" href="${abs(o.next)}">\n` : ''}<meta property="og:site_name" content="${esc(cfg.siteName)}">
<meta property="og:type" content="${o.ogType || 'website'}">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(truncate(o.desc, 200))}">
<meta property="og:url" content="${canonical}">
<meta property="og:locale" content="${t.locale}">
${img ? `<meta property="og:image" content="${esc(img)}">\n<meta name="twitter:card" content="summary_large_image">` : '<meta name="twitter:card" content="summary">'}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${dnsHost ? `<link rel="preconnect" href="${dnsHost}" crossorigin>\n` : ''}<link rel="stylesheet" href="${ctx.assets.css}">
<script>try{if(localStorage.getItem('age18')==='1')document.documentElement.className+=' age-ok'}catch(e){}</script>
${ld}
</head>
<body>
${cfg.mock ? `<div class="sample">${t.sampleBanner}</div>` : ''}
<header class="top">
<a class="logo" href="/">${logoHtml()}</a>
<div class="livecount">${t.liveNow(ctx.online.length)}</div>
<form class="srch" action="/search/" method="get" role="search"><input id="q" name="q" type="search" placeholder="${esc(t.nav.search)}" autocomplete="off" aria-label="${esc(t.nav.search)}"><button type="submit">${t.nav.searchBtn}</button><div id="sugg" class="sugg" hidden></div></form>
</header>
${tabs(o.tab)}
${catNav(o.cat)}
<div class="layout wrap">
<aside class="side l">${ctx.sideL}</aside>
<main class="main">
${o.body}
</main>
<aside class="side r">${ctx.sideR}</aside>
</div>
<footer class="foot">
<nav><a href="/">${t.footer.links.home}</a><a href="/2257/">${t.footer.links.c2257}</a><a href="/privacy/">${t.footer.links.privacy}</a><a href="/terms/">${t.footer.links.terms}</a><a href="/dmca/">${t.footer.links.dmca}</a></nav>
<p>${esc(t.footer.disclaimer(cfg.siteName))}</p>
<p>${esc(t.footer.rights(cfg.siteName, new Date().getUTCFullYear()))}</p>
</footer>
<div id="agegate" role="dialog" aria-modal="true" aria-labelledby="agetitle"><div class="box"><h2 id="agetitle">${t.age.title}</h2><p>${esc(t.age.text(cfg.siteName))}</p><div class="row"><button id="age-ok" type="button">${t.age.enter}</button><a class="out" href="https://www.google.com" rel="nofollow">${t.age.exit}</a></div><p style="margin-top:14px;font-size:12px"><a href="/terms/">${t.age.terms}</a></p></div></div>
<script src="${ctx.assets.js}" defer></script>
</body>
</html>`;
  }

  function logoHtml() {
    const n = cfg.siteName; const sp = n.indexOf(' ');
    return sp > 0 ? `${esc(n.slice(0, sp))}<i>${esc(n.slice(sp + 1))}</i>` : `<i>${esc(n)}</i>`;
  }

  // ---------- sidebars ----------
  function sidebars() {
    const on = ctx.online.slice(0, 25), off = ctx.models.filter((m) => !m.online).slice(0, 15);
    const L = `<div class="blk"><h2>${t.onlineModels}</h2><div class="lst">${on.map((m) => `<a href="${m.url}"${banAttr(m)}>${dot(m)}${esc(m.id)}</a>`).join('')}</div></div>` +
      (off.length ? `<div class="blk"><h2>${t.offlineModels}</h2><div class="lst">${off.map((m) => `<a href="${m.url}"${banAttr(m)}>${dot(m)}${esc(m.id)}</a>`).join('')}</div></div>` : '');
    const R = `<div class="stat"><b>${ctx.online.length}</b><span>${t.modelsOnline}</span></div>` +
      `<div class="blk"><h2>${t.categories}</h2><div class="lst">${cats.filter((c) => ctx.byCat[c.slug] && ctx.byCat[c.slug].length).map((c) => `<a href="/${c.slug}/">${esc(catLabel(c))}<span class="cnt">${ctx.byCat[c.slug].filter((m) => m.online).length}</span></a>`).join('')}</div></div>` +
      (ctx.topTags.length ? `<div class="blk"><h2>${t.popularTags}</h2><div class="lst">${ctx.topTags.slice(0, 12).map((g) => `<a href="/tag/${g.slug}/">${esc(g.name)}<span class="cnt">${g.models.length}</span></a>`).join('')}</div></div>` : '');
    return { L, R };
  }

  function faqBlock(items) {
    return { html: `<h2>${t.faq}</h2><dl class="faq">${items.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl>`,
      ld: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) } };
  }

  // ---------- pages ----------
  function listPage(o) {
    // o: path(base with trailing slash), models, page, pages, title, desc, h1, sub, seoH2, seo[], tab, cat, crumbItems, faq
    const start = (o.page - 1) * cfg.pageSize;
    const slice = o.models.slice(start, start + cfg.pageSize);
    const cr = crumbs(o.crumbItems);
    const path = o.page === 1 ? o.path : `${o.path}page/${o.page}/`;
    const faq = o.faq ? faqBlock(o.faq) : null;
    const body = `${cr.html}<h1>${esc(o.h1)}${o.page > 1 ? ` – ${t.page} ${o.page}` : ''}</h1>${o.sub ? `<p class="sub-h">${esc(o.sub)}</p>` : ''}
${o.tiles || ''}${grid(slice)}${pager(o.path, o.page, o.pages)}
${o.page === 1 && o.seo ? `<section class="seo"><h2>${esc(o.seoH2)}</h2>${o.seo.map((p) => `<p>${esc(p)}</p>`).join('')}${o.extra || ''}${faq ? faq.html : ''}</section>` : ''}`;
    return layout({ path, title: o.title + (o.page > 1 ? ` – ${t.page} ${o.page}` : ''), desc: o.desc, body, tab: o.tab, cat: o.cat,
      image: slice[0] && slice[0].thumb, prev: o.page > 1 ? (o.page === 2 ? o.path : `${o.path}page/${o.page - 1}/`) : '', next: o.page < o.pages ? `${o.path}page/${o.page + 1}/` : '',
      ld: [cr.ld, itemList(slice), faq && faq.ld].filter(Boolean) });
  }

  function home() {
    const top = ctx.online.slice(0, cfg.pageSize);
    const h = t.home;
    const faq = faqBlock(h.faq(cfg.siteName));
    const tiles = `<h2>${h.browse}</h2><div class="tiles">${cats.filter((c) => ctx.byCat[c.slug] && ctx.byCat[c.slug].length).map((c) => `<a class="tile" href="/${c.slug}/">${esc(catLabel(c))}<small>${ctx.byCat[c.slug].filter((m) => m.online).length} ${t.modelsOnline}</small></a>`).join('')}</div>`;
    const tagCloud = ctx.topTags.length ? `<h2>${t.popularTags}</h2><div class="chips">${ctx.topTags.slice(0, 24).map((g) => `<a class="chip" href="/tag/${g.slug}/">${esc(g.name)}</a>`).join('')}</div>` : '';
    const body = `<h1>${h.h1}</h1><p class="sub-h">${h.sub}</p>${grid(top)}
<p style="text-align:center;margin:22px 0"><a class="btn" href="/live/">${t.nav.live} →</a></p>
${tiles}${tagCloud}
<section class="seo"><h2>${esc(h.seoH2(cfg.siteName))}</h2>${h.seo(cfg.siteName).map((p) => `<p>${esc(p)}</p>`).join('')}${faq.html}</section>`;
    const site = { '@context': 'https://schema.org', '@type': 'WebSite', name: cfg.siteName, url: abs('/'), inLanguage: t.code,
      potentialAction: { '@type': 'SearchAction', target: abs('/search/') + '?q={search_term_string}', 'query-input': 'required name=search_term_string' } };
    return layout({ path: '/', title: h.title(cfg.siteName), desc: h.desc(cfg.siteName, ctx.online.length), body, tab: 'home', image: top[0] && top[0].thumb, ld: [site, itemList(top), faq.ld] });
  }

  function modelPage(m) {
    const c = catOf(m.catSlug), cl = catLabel(c);
    const same = ctx.byCat[m.catSlug].filter((x) => x !== m);
    const similar = [...same.filter((x) => x.online), ...ctx.online.filter((x) => x.catSlug !== m.catSlug && x !== m)].slice(0, 12);
    const others = ctx.online.filter((x) => x !== m && !similar.includes(x)).slice(0, 36);
    const intro = t.model.intro(m, cl, countryName(m.country));
    const pick = intro[0][hash(m.id) % intro[0].length];
    const faq = faqBlock(t.model.faq(m));
    const tags = m.tags.slice(0, 14);
    const tagChip = (x) => { const s = slugify(x); return ctx.tagIndex.has(s) ? `<a class="chip" href="/tag/${s}/">${esc(x)}</a>` : `<span class="chip">${esc(x)}</span>`; };
    const cr = crumbs([[t.breadcrumbHome, '/'], [cl, `/${m.catSlug}/`], [m.id, m.url]]);
    const stLabel = !m.online ? t.model.statusOff : m.free ? t.model.statusLive : t.model.statusShow;
    const rows = [
      [t.category, `<a href="/${m.catSlug}/">${esc(cl)}</a>`],
      m.ethnicity && [t.ethnicity, esc(cap(m.ethnicity))],
      m.country && [t.country, esc(countryName(m.country))],
      m.languages.length && [t.languages, esc(m.languages.map(cap).join(', '))],
      m.rating && [t.rating, `★ ${m.rating.toFixed(2)} / 5`],
      m.charge && [t.price, `${m.charge.toFixed(2)} ${t.credits}`],
      m.quality && [t.quality, `${m.quality} / 9`],
    ].filter(Boolean);
    const desc = t.model.desc(m.id, cl, m.online, tags);
    const bio = m.bio && (m.bio.biography || m.bio.turnsOn || m.bio.turnsOff);
    const body = `${cr.html}
<div class="mbox">
<div class="mpic"><img src="${esc(m.image || m.thumb || '/assets/ph.svg')}" alt="${esc(m.id)} live cam" width="800" height="600" fetchpriority="high" decoding="async" onerror="${ph}">${badge(m)}</div>
<div>
<h1>${esc(t.model.h1(m.id))}</h1>
<div class="st"><span class="dot${!m.online ? ' off' : m.free ? '' : ' show'}"></span>${stLabel}</div>
${!m.online ? `<p class="note">${esc(t.model.offlineNote(m.id))}</p>` : ''}
<table class="facts"><caption class="sr" hidden>${t.facts}</caption>${rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table>
<div class="ctawrap"><a class="btn" href="${esc(m.aff)}" target="_blank" rel="nofollow sponsored noopener"${banAttr(m)}>${m.online ? t.watch : t.watchOffline} ${esc(m.id)}</a><p class="note geo-msg">${t.geoBlocked}</p></div>
</div>
</div>
<section class="seo" style="margin-top:0;border-top:0;padding-top:0">
<h2>${t.about} ${esc(m.id)}</h2>
<p>${esc(pick)}</p><p>${esc(intro[1])}</p><p>${esc(intro[2])}</p>
${tags.length ? `<h3>${t.tagsLabel}</h3><div class="chips">${tags.map(tagChip).join('')}</div>` : ''}
${bio ? `<h3>${t.bio}</h3><div class="quote">${m.bio.biography ? `<p>${esc(m.bio.biography)}</p>` : ''}${m.bio.turnsOn ? `<p><b>${t.turnsOn}:</b> ${esc(m.bio.turnsOn)}</p>` : ''}${m.bio.turnsOff ? `<p><b>${t.turnsOff}:</b> ${esc(m.bio.turnsOff)}</p>` : ''}</div>` : ''}
</section>
<h2 style="margin-top:28px">${t.similar}</h2>${grid(similar)}
<section class="seo">${faq.html}</section>
${others.length ? `<h2 style="margin-top:28px">${t.others}</h2><div class="cloud">${others.map((x) => `<a href="${x.url}"${banAttr(x)}>${esc(x.id)}</a>`).join('')}</div>` : ''}`;
    const person = { '@context': 'https://schema.org', '@type': 'ProfilePage', name: t.model.h1(m.id), url: abs(m.url), inLanguage: t.code,
      mainEntity: { '@type': 'Person', name: m.id, ...(m.image || m.thumb ? { image: /^\//.test(m.image || m.thumb) ? abs(m.image || m.thumb) : (m.image || m.thumb) } : {}), description: truncate(desc, 200), knowsLanguage: m.languages.map(cap) } };
    return layout({ path: m.url, title: t.model.title(m.id, cfg.siteName, m.online), desc, body, cat: m.catSlug, ogType: 'profile', image: m.image || m.thumb, ld: [person, cr.ld, faq.ld] });
  }

  function tagsIndex() {
    const body = `<h1>${t.tagsPage.h1}</h1><p class="sub-h">${t.tagsPage.desc}</p>
<h2>${t.categories}</h2><div class="tiles">${cats.filter((c) => ctx.byCat[c.slug] && ctx.byCat[c.slug].length).map((c) => `<a class="tile" href="/${c.slug}/">${esc(catLabel(c))}<small>${ctx.byCat[c.slug].length}</small></a>`).join('')}</div>
<h2>${t.popularTags}</h2><div class="chips">${ctx.tagList.map((g) => `<a class="chip" href="/tag/${g.slug}/">${esc(g.name)} (${g.models.length})</a>`).join('')}</div>`;
    return layout({ path: '/tags/', title: t.tagsPage.title(cfg.siteName), desc: t.tagsPage.desc, body, tab: 'tags', ld: [crumbs([[t.breadcrumbHome, '/'], [t.nav.tags, '/tags/']]).ld] });
  }

  function allIndex() {
    const sorted = [...ctx.models].sort((a, b) => a.id.localeCompare(b.id, 'en', { sensitivity: 'base' }));
    const groups = {};
    for (const m of sorted) { const k = /[a-z]/i.test(m.id[0]) ? m.id[0].toUpperCase() : '#'; (groups[k] = groups[k] || []).push(m); }
    const body = `<h1>${t.allPage.h1}</h1><p class="sub-h">${t.allPage.desc}</p>` + Object.keys(groups).sort().map((k) =>
      `<h2 id="${k === '#' ? 'num' : k}">${k}</h2><div class="cloud">${groups[k].map((m) => `<a href="${m.url}"${banAttr(m)}>${esc(m.id)}</a>`).join('')}</div>`).join('');
    return layout({ path: '/models/', title: t.allPage.title(cfg.siteName), desc: t.allPage.desc, body, tab: 'all', ld: [crumbs([[t.breadcrumbHome, '/'], [t.nav.all, '/models/']]).ld] });
  }

  function searchPage() {
    const body = `<h1>${t.searchPage.h1}</h1><div id="results" class="grid" data-none="${esc(t.searchPage.none)}" data-open="${esc(t.openProfile)}"><p>${t.searchPage.hint}</p></div><noscript><p>JavaScript is required for search.</p></noscript>`;
    return layout({ path: '/search/', title: t.searchPage.title + ' | ' + cfg.siteName, desc: t.searchPage.title + ' – ' + cfg.siteName + ' live cam directory', body, noindex: true });
  }

  function legal(key, path) {
    const L = t.legal[key];
    const body = `<h1>${esc(L.title)}</h1>${L.body(cfg.siteName, cfg.contactEmail).map((p) => `<p>${esc(p)}</p>`).join('')}`;
    return layout({ path, title: `${L.title} | ${cfg.siteName}`, desc: `${L.title} – ${cfg.siteName} live cam directory.`, body });
  }

  function notFound() {
    const body = `<h1>404</h1><p>Page not found.</p><p><a class="btn" href="/">${t.nav.home}</a></p>${grid(ctx.online.slice(0, 8))}`;
    return layout({ path: '/404.html', title: '404 | ' + cfg.siteName, desc: '404', body, noindex: true });
  }

  return { home, listPage, modelPage, tagsIndex, allIndex, searchPage, legal, notFound, sidebars, catLabel, catOf, abs };
};
