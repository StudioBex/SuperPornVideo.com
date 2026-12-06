'use strict';
/*
 * Pages of the gender sections: hub (/cam-girls/, /cam-boys/, /trans-cams/, /couple-cams/), A-Z lists (/<section>/az/<letter>/)
 * and the tag hubs of the non-girl sections (/<section>/tag/<tag>/). Girls keep the global /tag/<tag>/ hubs.
 * Data comes from build.js through ctx.secData[section] = { pages, letters, featured, tags, videos, online }.
 */
const { esc, hash, truncate } = require('./util');

const pick = (arr, seed, salt) => arr[hash(String(seed) + '|' + salt) % arr.length];
const UP = /^(milf|joi|asmr|pov|bbc|bbw|hd|bdsm|sph|dp)$/i;
const pretty = (t) => String(t).replace(/-/g, ' ').split(' ').map((w) => (UP.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
const num = (n) => Number(n).toLocaleString('en');
const joinAnd = (a) => (a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

// SEO copy of the four hubs
const COPY = {
  girls: {
    title: 'Cam Girls: Live Sex Cams, Nude Pics & Porn Videos', h1: 'Cam Girls & Live Sex Cam Models',
    who: 'cam girls', lead: 'women who broadcast live on LiveJasmin',
    about: ['Every cam girl below has her own profile with photos, a bio, her turn-ons, the recorded videos we hold and a direct link to her live room.',
      'Use the A-Z list to look a girl up by name, or open a tag such as MILF, Latina, Big Tits or Anal to find the type of show you like.'],
    faq: [['Are these cam girls real and live?', 'Yes. Every profile is a real adult performer on LiveJasmin. The status on each profile is refreshed about every 30 minutes, so you can see who is live right now.'],
      ['How can I watch a cam girl for free?', 'Open a profile and press the Watch LIVE button. Free chat is open to everyone on LiveJasmin; nude and explicit shows normally happen in a private show.'],
      ['Can I see more photos and videos of a cam girl?', 'Yes. Profiles list the recorded clips we hold and the photo gallery, and every profile links to the live room where the girl is broadcasting.']],
  },
  boys: {
    title: 'Gay Cam Boys: Live Gay Sex Cams & Profiles', h1: 'Gay Cam Boys & Male Live Sex Cam Models',
    who: 'gay cam boys', lead: 'men who broadcast gay live shows on LiveJasmin',
    about: ['This section lists only male performers: gay cam boys with a photo, a bio, their turn-ons and a direct link to the live room. No female models appear here.',
      'Browse by type, such as muscle, twink, bear, hairy or uncut, or use the A-Z list to find a guy by name.'],
    faq: [['Are these gay cam boys real and live?', 'Yes. Every profile is a real adult male performer on LiveJasmin. The online status is refreshed about every 30 minutes.'],
      ['How can I watch a gay cam show for free?', 'Open a profile and press Watch LIVE. Free chat is open on LiveJasmin; explicit gay sex cam shows usually take place in a private show.'],
      ['Where are the female and trans models?', 'They have their own sections: Cam Girls, Trans Cams and Couple Cams. Models are never mixed between sections.']],
  },
  trans: {
    title: 'Trans Cams: Live Trans Sex Cams & Profiles', h1: 'Trans Cam Models & Live Trans Sex Cams',
    who: 'trans cam models', lead: 'trans performers who broadcast live on LiveJasmin',
    about: ['Every trans cam model here has a profile with photos, a bio, turn-ons and a direct link to her live room. Only trans performers are listed in this section.',
      'Pick a type such as Asian, Latina, Big Tits or Anal, or use the A-Z list to look a model up by name.'],
    faq: [['Are these trans cam models real and live?', 'Yes. Every profile is a real adult performer on LiveJasmin, and the online status is refreshed about every 30 minutes.'],
      ['How can I watch a trans cam show for free?', 'Open a profile and press Watch LIVE. Free chat is open to everyone on LiveJasmin; explicit shows are normally private shows.'],
      ['Are cis women or men listed here?', 'No. Women are in Cam Girls, men in Cam Boys and couples in Couple Cams, so this section only contains trans models.']],
  },
  couples: {
    title: 'Couple Cams: Live Couple & Lesbian Sex Cams', h1: 'Couple Cams & Lesbian Live Sex Shows',
    who: 'couple and lesbian cams', lead: 'couples and lesbian duos who broadcast live on LiveJasmin',
    about: ['This section collects shows with two people: real couples and lesbian duos, each with a profile, photos, a bio and a direct link to the live room.',
      'Filter by what they do, for example lesbian, blowjob, squirt or anal, or use the A-Z list to look a couple up by name.'],
    faq: [['Are these couples real and live?', 'Yes. Every profile is a real pair of adult performers on LiveJasmin. The online status is refreshed about every 30 minutes.'],
      ['How can I watch a couple cam show for free?', 'Open a profile and press Watch LIVE. Free chat is open on LiveJasmin; explicit couple shows are normally private shows.'],
      ['Where are the solo models?', 'Solo women are in Cam Girls, men in Cam Boys and trans models in Trans Cams.']],
  },
};

module.exports = function makeSectionPages(ctx, H) {
  const { cfg } = ctx;
  const { layout, crumbs, profCard, pager, abs } = H;
  const sd = (k) => ctx.secData[k];
  const SEC = (k) => ctx.secBy[k];
  const shown = (p) => p.page;

  const letterChips = (k, curLetter) => sd(k).letters.map((l) => `<a href="${ctx.letterUrl(k, l.k, 1)}"${l.k === curLetter ? ' class="cur"' : ''}>${esc(l.k)}${curLetter ? '' : ` <span>(${l.n})</span>`}</a>`).join('');
  const otherSections = (k) => `<p class="desc">Browse also: ${ctx.sections.filter((x) => x.key !== k).map((x) => `<a href="/${x.slug}/">${esc(x.nav)}</a>`).join(' &middot; ')}</p>`;
  const faqBlock = (k) => {
    const q = COPY[k].faq.map(([a, b]) => `<h3>${esc(a)}</h3><p class="desc">${esc(b)}</p>`).join('');
    const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: COPY[k].faq.map(([a, b]) => ({ '@type': 'Question', name: a, acceptedAnswer: { '@type': 'Answer', text: b } })) };
    return { html: `<h2 class="widget-title">${esc(SEC(k).crumb)} FAQ</h2>${q}`, ld };
  };

  function hubPage(k) {
    const S = SEC(k), C = COPY[k], D = sd(k), total = D.pages.length;
    const cr = crumbs([['Home', '/'], [S.crumb, `/${S.slug}/`]]);
    const nOnline = D.online, nVid = D.pages.filter((p) => p.videos.length).length;
    const stats = `${num(total)} ${C.who}${nOnline ? `, ${num(nOnline)} online now` : ''}${nVid ? `, ${num(nVid)} with recorded videos` : ''}`;
    const intro = `<p class="desc">Browse ${esc(stats)} on ${esc(cfg.siteName)}: ${esc(C.lead)}. ${esc(C.about[0])}</p><p class="desc">${esc(C.about[1])}</p>`;
    const tagChips = D.tags.filter((t) => !t.thin).slice(0, 30).map((t) => `<a href="${ctx.secTagUrl(k, t.slug)}">${esc(t.name)} <span>(${t.models.length})</span></a>`).join('');
    const girlsTags = k === 'girls' ? (ctx.popularTags || []).slice(0, 30).map((t) => `<a href="/tag/${t.slug}/">${esc(t.name)}</a>`).join('') : '';
    const tagBlock = (tagChips || girlsTags) ? `<h2 class="widget-title">Popular ${esc(S.tagNoun)} tags</h2><div class="chips">${tagChips || girlsTags}</div>` : '';
    const feat = D.featured.map((p) => profCard(p)).join('');
    const vids = D.videos.length ? `<h2 class="widget-title">${esc(S.crumb)} videos</h2>${H.videoGrid(D.videos.slice(0, 12))}` : '';
    const faq = faqBlock(k);
    const body = `${cr.html}<h1>${esc(C.h1)}</h1>${intro}<h2 class="widget-title">${esc(S.crumb)} A-Z</h2><div class="az">${letterChips(k)}</div>${tagBlock}<h2 class="widget-title">Featured ${esc(S.crumb.toLowerCase())} profiles</h2><div class="grid dense">${feat}</div>${vids}${faq.html}${otherSections(k)}`;
    const ld = [cr.ld,
      { '@context': 'https://schema.org', '@type': 'CollectionPage', name: C.h1, url: abs(`/${S.slug}/`), description: `${stats}.`, isPartOf: { '@type': 'WebSite', name: cfg.siteName, url: abs('/') },
        mainEntity: { '@type': 'ItemList', numberOfItems: total, itemListElement: D.featured.slice(0, 12).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(p.base), name: p.name })) } },
      faq.ld];
    const desc = `${num(total)} ${C.who}: photos, bios, recorded videos and live status of every LiveJasmin profile. Free chat, A-Z list and tags.`;
    return layout({ path: `/${S.slug}/`, title: `${C.title} | ${cfg.siteName}`, desc, body, cur: k, sec: k, ld });
  }

  function lettersPage(k, L, list, page, pages) {
    const S = SEC(k), C = COPY[k], base = ctx.letterUrl(k, L.k, 1), url = (n) => ctx.letterUrl(k, L.k, n);
    const cr = crumbs([['Home', '/'], [S.crumb, `/${S.slug}/`], [`${S.crumb} ${L.k === '#' ? '0-9' : L.k}`, base]]);
    const items = list.map((p) => `<a href="${p.base}">${esc(p.name)}${p.videos.length ? ` <span>(${p.videos.length})</span>` : ''}</a>`).join('');
    const lbl = L.k === '#' ? '0-9' : L.k;
    const title = `${S.crumb} Starting With ${lbl}${page > 1 ? ' - Page ' + page : ''} | ${cfg.siteName}`;
    const desc = `${num(L.n)} ${C.who} whose name starts with ${L.k === '#' ? 'a number or symbol' : L.k}${page > 1 ? ' (page ' + page + ' of ' + pages + ')' : ''}: open a profile for photos, bio and the live room.`;
    return layout({ path: url(page), title, desc, body: `${cr.html}<h1>${esc(S.crumb)}: ${esc(lbl)}</h1><div class="az">${letterChips(k, L.k)}</div><div class="cols">${items}</div>${pager(url, page, pages)}`, cur: k, sec: k, ld: [cr.ld], noindex: true });   // A-Z name lists: plain links, no images -> thin; noindex,follow keeps link equity flowing to the profiles
  }

  // tag hub of a non-girl section
  const tagText = (k, t, nOnline) => {
    const S = SEC(k), n = t.models.length, nm = t.name.toLowerCase();
    const top = t.models.slice(0, 3).map((p) => p.name);
    const s1 = pick([
      `${num(n)} ${nm} ${S.plural} are listed on ${cfg.siteName}${nOnline ? `, ${num(nOnline)} of them online right now` : ''}.`,
      `Browse ${num(n)} ${S.plural} tagged ${nm}${nOnline ? `; ${num(nOnline)} are live at the moment` : ''}.`,
      `Our ${nm} ${S.plural} list has ${num(n)} profiles${nOnline ? `, with ${num(nOnline)} broadcasting now` : ''}.`], k + t.slug, 'a');
    const s2 = top.length ? pick([`Popular profiles include ${joinAnd(top)}.`, `Start with ${joinAnd(top)}, then scroll for more.`, `Names to try first: ${joinAnd(top)}.`], k + t.slug, 'b') : '';
    const s3 = pick([`Every profile has photos, a bio and a one-click link to the live room on LiveJasmin; free chat is open to everyone.`,
      `Each profile shows what the performer offers, and the Watch LIVE button opens the room on LiveJasmin.`,
      `Open any profile for the bio and photos; the live room is one click away and free chat is open on LiveJasmin.`], k + t.slug, 'c');
    return [s1, s2, s3].filter(Boolean).join(' ');
  };
  function secTagPage(k, t, list, page, pages) {
    const S = SEC(k), base = `/${S.slug}/tag/${t.slug}/`, url = (n) => base + (n > 1 ? `page/${n}/` : '');
    const cr = crumbs([['Home', '/'], [S.crumb, `/${S.slug}/`], [t.name, base]]);
    const nOnline = t.models.filter((p) => p.live && p.live.online).length;
    const h1 = `${t.name} ${S.tagNoun}`;
    const title = `${h1} - Live Sex Cams & Profiles`;
    const desc = truncate(`${num(t.models.length)} ${t.name.toLowerCase()} ${S.plural}: photos, bios and live status${nOnline ? `, ${nOnline} online now` : ''}. Free chat on LiveJasmin.`, 158);
    const intro = page === 1 ? `<p class="desc">${esc(tagText(k, t, nOnline))}</p>` : '';
    const rel = (t.related || []).slice(0, 10).map((r) => `<a href="${ctx.secTagUrl(k, r.slug)}">${esc(r.name)}</a>`).join('');
    const vids = page === 1 && t.videos && t.videos.length ? `<h2 class="widget-title">${esc(h1)} videos</h2>${H.videoGrid(t.videos.slice(0, 12))}` : '';
    const body = `${cr.html}<h1>${esc(h1)}${page > 1 ? ` – Page ${page}` : ''}</h1>${intro}<div class="grid dense">${list.map((p) => profCard(p)).join('')}</div>${pager(url, page, pages)}${vids}${rel && page === 1 ? `<h2 class="widget-title">Related ${esc(S.crumb)} tags</h2><div class="chips">${rel}</div>` : ''}<p class="desc"><a href="/${S.slug}/">All ${esc(S.plural)}</a> &middot; <a href="${ctx.letterUrl(k, 'A', 1)}">${esc(S.crumb)} A-Z</a></p>`;
    return layout({ path: url(page), title: title + (page > 1 ? ` - Page ${page}` : '') + ` | ${cfg.siteName}`, desc, body, cur: k, sec: k, ld: [cr.ld], noindex: !!t.thin });
  }

  function secAside(k) {
    const S = SEC(k), D = sd(k);
    const tags = D.tags.filter((t) => !t.thin).slice(0, 30).map((t) => `<li><a href="${ctx.secTagUrl(k, t.slug)}">${esc(t.name)}</a></li>`).join('');
    const secs = ctx.sections.map((x) => `<li${x.key === k ? ' class="cur"' : ''}><a href="/${x.slug}/">${esc(x.nav)}</a></li>`).join('');
    return `<aside class="archive-aside"><h3>Sections</h3><ul>${secs}</ul>${tags ? `<hr><h3>${esc(S.crumb)} tags</h3><ul>${tags}</ul>` : ''}<a class="all" href="/${S.slug}/">All ${esc(S.plural)} &gt;</a></aside>`;
  }
  function secChips(k, h) {
    const S = SEC(k), D = sd(k);
    const tags = D.tags.filter((t) => !t.thin).slice(0, 30).map((t) => `<a href="${ctx.secTagUrl(k, t.slug)}">${esc(t.name)}</a>`).join('');
    return `<${h}>${esc(S.crumb)} Tags</${h}><div class="chips">${tags}</div><a class="all" href="/${S.slug}/">All ${esc(S.plural)} &gt;</a>`;
  }
  ctx.secAside = secAside;
  ctx.secChips = secChips;
  return { hubPage, lettersPage, secTagPage, pretty };
};
module.exports.pretty = pretty;
