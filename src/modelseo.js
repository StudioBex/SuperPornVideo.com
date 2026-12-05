'use strict';
/*
 * SEO template of the model pages (/<section>/<name>/, section = cam-girls | cam-boys | trans-cams | couple-cams).
 *
 * Searchers type "<model name> + modifier" (porn, sex, nude, videos, pics, live, cam, show, profile, bio, age ...).
 * The modifier research is in research/model-modifiers.csv. This module turns it into title / H1 / meta / H2 sections / FAQ /
 * alt text / internal anchors - and every modifier is only used when the page really has the matching content:
 *   videos  -> "porn videos" (we hold recorded clips)         pics   -> "nude pics" (gallery photos exist; "nude" needs level>=2)
 *   age     -> only when the LiveJasmin profile states it     acts   -> only from the model's own tags / willingness list
 * NOT targeted (not in our data, would be invented): leaked, onlyfans, instagram/twitter, real name, other cam platforms.
 */
const { esc, hash, truncate, cap, list: joinList } = require('./util');

const PRON = { group: ['they', 'them', 'their'], hot_flirt: ['she', 'her', 'her'], girl: ['she', 'her', 'her'], lesbian: ['they', 'them', 'their'], mature: ['she', 'her', 'her'], fetish: ['she', 'her', 'her'], transgender: ['she', 'her', 'her'], gay: ['he', 'him', 'his'], boy: ['he', 'him', 'his'], couple: ['they', 'them', 'their'] };
const pick = (arr, seed, salt) => arr[hash(String(seed) + '|' + salt) % arr.length];
// profile tags that describe explicit / nude content (used for honest "nude / naked" wording)
const JUNK_TAG = /^lang_|^landscape$|^girl$|^hot$|^sexy$|^horny$|^zoom$|^snapshot$|^natural$/i;
const NUDE_TAG = /nude|naked|striptease|masturbat|pussy|squirt|dildo|anal|fingering|orgasm|cameltoe|toy|vibrator|deepthroat|blowjob|footsex|fisting|spank|oil/i;

module.exports = function makeModelSeo(ctx, H) {
  const { cfg, people } = ctx;
  // section qualifier for titles: "Gay", "Trans", "Couple" / "Lesbian" (women: none)
  const qualify = (f, t) => (!f.q ? t : /Porn Videos/.test(t) ? t.replace('Porn Videos', `${f.q} Porn Videos`) : t.replace('Sex Cam', `${f.q} Sex Cam`));
  const abs = (p) => cfg.origin + p;
  const today = new Date().toISOString().slice(0, 10);

  // ---- facts -------------------------------------------------------------------------------------------------------------------
  function facts(p) {
    const m = p.live, pr = p.prof, cat = (pr && pr.cat) || 'girl';
    const section = p.section || 'girls';
    const age = Math.max(0, parseInt((pr && pr.age) || (m && m.age), 10) || 0);
    const country = H.countryName((m && m.country) || (pr && pr.country));
    const langs = ((m && m.languages && m.languages.length ? m.languages : pr && pr.langs) || []).slice(0, 4).map(cap);
    const tags = [...new Set([...(pr ? pr.tags : []), ...(p.tags || [])])].filter((t) => t.length < 28 && !JUNK_TAG.test(t));
    const gal0 = (ctx.gallery && ctx.gallery.get(p.key)) || [];
    const gal = gal0.length >= 2 ? gal0 : [];   // a single photo (feed picture only) is just the profile picture: it is no reason to promise a photo gallery / nude pics in titles
    const nudeLevel = gal.length ? Math.max(...gal.map((g) => g.l)) : -1;
    return {
      name: p.name, cat, section, q: section === 'boys' ? 'Gay' : section === 'trans' ? 'Trans' : cat === 'lesbian' ? 'Lesbian' : section === 'couples' ? 'Couple' : '', pr: PRON[cat] || PRON.girl, noun: (pr && pr.noun) || 'cam girl',
      age: age >= 18 ? age : 0, country: country === 'N/A' ? '' : country, langs, tags,
      hair: (m && m.hair) || (pr && pr.hair) || '', build: (m && m.build) || (pr && pr.build) || '', eyes: (pr && pr.eyes) || '', eth: (m && m.ethnicity) || (pr && pr.eth) || '',
      rating: (m && m.rating) || (pr && pr.rating) || 0, bio: pr && pr.bio, online: !!(m && m.online),
      nVideos: p.videos.length, gal, nudeLevel,
      nudeTags: tags.filter((t) => NUDE_TAG.test(t)),
    };
  }
  const clean = (v) => (v && v !== 'N/A' ? v : '');

  // ---- title / H1 / meta -------------------------------------------------------------------------------------------------------
  function titleCore(f) {
    const N = f.name;
    const nudePics = f.gal.length && f.nudeLevel >= 2;
    if (f.nVideos && f.gal.length) return nudePics ? `${N} Porn Videos, Sex Cam Shows & Nude Pics` : `${N} Porn Videos, Sex Cam Shows & Photos`;
    if (f.nVideos) return `${N} Porn Videos & Live Sex Cam Shows`;
    if (f.gal.length) return nudePics ? `${N} Nude Pics & Live Sex Cam Show` : `${N} Photos & Live Sex Cam Show`;
    return f.bio || f.age ? `${N} Live Sex Cam, Bio & Profile` : `${N} Live Sex Cam Show & Profile`;
  }
  function title(f) {
    let t = qualify(f, titleCore(f));
    if (t.length > 62) t = t.replace(', Sex Cam Shows', '').replace(' & Live Sex Cam Shows', ' & Live Sex Cam').replace(', Bio & Profile', ' & Profile');
    return t;
  }
  function h1(f) { return qualify(f, h1Core(f)); }
  function h1Core(f) {
    const N = f.name, nudePics = f.gal.length && f.nudeLevel >= 2;
    if (f.nVideos && f.gal.length) return `${N} – Porn Videos, Live Sex Cam & ${nudePics ? 'Nude Pics' : 'Photos'}`;
    if (f.nVideos) return `${N} – Porn Videos & Live Sex Cam`;
    if (f.gal.length) return `${N} – ${nudePics ? 'Nude Pics' : 'Photos'} & Live Sex Cam`;
    return `${N} – Live Sex Cam & Profile`;
  }
  function meta(f) {
    const N = f.name;
    const who = [f.age ? `${f.age} years old` : '', f.country ? `from ${f.country}` : ''].filter(Boolean).join(', ');
    const acts = (f.nudeTags.length ? f.nudeTags : f.tags).slice(0, 3);
    const lead = f.nVideos
      ? pick([`Watch ${f.nVideos} ${N} porn video${f.nVideos > 1 ? 's' : ''} and recorded sex cam shows.`, `${N} porn videos: ${f.nVideos} recorded sex cam clip${f.nVideos > 1 ? 's' : ''} to stream free.`, `Free ${N} sex cam videos (${f.nVideos}) plus the live show.`], f.name, 'ml1')
      : pick([`${N} live sex cam show and profile.`, `Watch ${N} live on sex cam and read the profile.`, `${N} sex cam profile: see if ${f.pr[0]} is live now.`], f.name, 'ml2');
    const s2 = [who ? `${cap(f.pr[0] === 'they' ? 'they' : f.pr[0])} ${f.pr[0] === 'they' ? 'are' : 'is'} ${who}.` : '', acts.length ? `Shows: ${joinList(acts, 'and')}.` : ''].filter(Boolean).join(' ');
    const tail = f.gal.length ? (f.nudeLevel >= 2 ? 'Nude pics, free chat on LiveJasmin.' : 'Photos and free chat on LiveJasmin.') : 'Free chat on LiveJasmin.';
    let out = `${lead} ${s2} ${tail}`.replace(/\s+/g, ' ').trim();
    if (out.length > 158) out = `${lead} ${tail}`;
    return truncate(qualify(f, out), 158);
  }

  // ---- profile section ----------------------------------------------------------------------------------------------------------
  const profileHeading = (f) => `${f.name}'s Profile${f.age ? ', Age' : ''} & Stats`;

  function doesOnCam(f, tagLink) {
    if (!f.tags.length) return '';
    const N = f.name, [s, o, ps] = f.pr;
    const top = (f.nudeTags.length >= 3 ? f.nudeTags : f.tags).slice(0, 9);
    const links = top.map((t) => tagLink(t)).join(', ');
    const explicit = f.nudeTags.length
      ? `Free chat is open to everyone; nude and explicit sex cam shows usually happen in a private show on LiveJasmin, where you can ask ${N} for what is on ${ps} list.`
      : `Free chat is open to everyone, and ${N} can take you to a private show on LiveJasmin if you want more.`;
    return `<h2 class="widget-title">What ${esc(N)} does on cam</h2><p class="desc">On ${esc(ps)} LiveJasmin profile ${esc(N)} lists: ${links}. ${esc(explicit)}</p>`;
  }

  // ---- gallery -------------------------------------------------------------------------------------------------------------------
  function altFor(f, g, i) {
    const N = f.name;
    if (g.a) return g.a;
    const t = (g.l >= 2 ? f.nudeTags : f.tags).slice(0, 2).join(' and ');
    if (g.l >= 2) return `${N} nude pic ${i + 1}${t ? ': ' + t : ''} on sex cam`;
    if (g.l === 1) return `${N} lingerie sex cam photo ${i + 1}${t ? ': ' + t : ''}`;
    return `${N} cam photo ${i + 1}`;
  }
  // The main photo (gallery[0], rank 1) is shown at the top of the profile; this block shows the other photos, most revealing first.
  function gallery(f, p, ph) {
    const rest = f.gal.slice(1);
    if (!rest.length) return '';
    const nudePics = rest.some((g) => g.l >= 2);
    const imgs = rest.map((g, k) => { const i = k + 1; return `<figure class="gal-item"><img src="${esc(g.url)}" alt="${esc(altFor(f, g, i))}" width="${g.w}" height="${g.h}" loading="lazy" decoding="async" onerror="${ph}"><figcaption class="sr">${esc(altFor(f, g, i))}</figcaption></figure>`; }).join('');
    return `<h2 class="widget-title">${esc(f.name)} ${nudePics ? 'Nude Pics &amp; Photos' : 'Sex Cam Photos'} (${f.gal.length})</h2><div class="gal">${imgs}</div>`;
  }
  function sitemapImages(f, mainPic) {
    const out = f.gal.map((g, i) => ({ loc: g.url, title: altFor(f, g, i) }));
    if (!out.length && mainPic && /^https?:/.test(mainPic)) out.push({ loc: mainPic, title: `${f.name} profile photo` });
    return out.slice(0, 12);
  }

  // ---- FAQ -----------------------------------------------------------------------------------------------------------------------
  function faq(f, p, ctaWord) {
    const N = f.name, [s, o, ps] = f.pr, be = s === 'they' ? 'are' : 'is';
    const Q = [];
    Q.push([`Is ${N} live right now?`,
      f.online
        ? `${N} was online on LiveJasmin when this page was last updated (the site refreshes about every 30 minutes). Press the live button at the top of the page to open ${ps} room; the status badge shows the current state.`
        : `${N} was offline when this page was last updated, and ${s} ${be} not online every hour. The live button at the top opens ${ps} LiveJasmin room, where you can tap Notify me to get a message when the next sex cam show starts.`]);
    if (f.nVideos) Q.push([`Where can I watch ${N} porn videos?`,
      `${f.nVideos === 1 ? 'There is 1 recorded clip' : `There are ${f.nVideos} recorded clips`} of ${N} on this page. ${f.nVideos === 1 ? 'It is an official LiveJasmin promo video of a recorded cam show and plays' : 'They are official LiveJasmin promo videos of recorded cam shows and play'} free, right in the page.`]);
    else Q.push([`Does ${N} have porn videos?`,
      `We do not have a recorded clip of ${N} yet. ${cap(s)} ${be} listed here with a profile and a link to ${ps} live sex cam room on LiveJasmin; new clips appear on this page when they are added.`]);
    Q.push([`What does ${N} do on sex cam?`,
      f.tags.length
        ? `${N} lists ${joinList((f.nudeTags.length >= 2 ? f.nudeTags : f.tags).slice(0, 8), 'and')} on ${ps} LiveJasmin profile. Free chat is open to everyone; explicit shows are usually held in a paid private show.`
        : `${N} streams live sex cam shows on LiveJasmin. Free chat is open to everyone; explicit shows are usually held in a paid private show.`]);
    if (f.age) Q.push([`How old is ${N}?`, `According to ${ps} LiveJasmin profile, ${N} is ${f.age} years old. Every performer on ${cfg.siteName} is 18 or older.`]);
    const where = [f.country && `${N} streams from ${f.country}.`, f.langs.length && `${cap(s)} chats in ${joinList(f.langs, 'and')}.`].filter(Boolean).join(' ');
    if (where) Q.push([f.country && f.langs.length ? `Where is ${N} from and what language does ${s} speak?` : f.country ? `Where is ${N} from?` : `What language does ${N} speak?`, where]);
    const look = [clean(f.eth) && cap(clean(f.eth)), clean(f.hair) && `${clean(f.hair).toLowerCase()} hair`, clean(f.eyes) && `${clean(f.eyes).toLowerCase()} eyes`, clean(f.build) && `${clean(f.build).toLowerCase()} build`].filter(Boolean);
    if (look.length >= 2) Q.push([`What does ${N} look like?`, `The LiveJasmin profile of ${N} lists ${joinList(look.map((x, i) => (i === 0 && /^[A-Z]/.test(x) && look.length > 1 ? x + ' ethnicity' : x)), 'and')}${f.rating ? `, with a member rating of ${Number(f.rating).toFixed(1)} out of 5` : ''}.`]);
    Q.push([`Does ${N} have nude pics?`,
      f.gal.length
        ? `${f.nudeLevel >= 2 ? `Yes, the gallery above has ${f.gal.length} photos of ${N}, ordered from the most revealing down.` : `The gallery above has ${f.gal.length} photos of ${N}; the most revealing photos and live nudity are in ${ps} LiveJasmin room.`}`
        : `This page shows ${N}'s official profile photo. A photo gallery is added when it is available; the live room on LiveJasmin shows the rest.`]);
    return Q;
  }
  const faqHtml = (f, Q) => `<h2 class="widget-title">${esc(f.name)}: frequently asked questions</h2><div class="faq">${Q.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`;
  const faqLd = (Q) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: Q.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });

  // ---- schema --------------------------------------------------------------------------------------------------------------------
  function personLd(f, p, base, pic) {
    const imgs = f.gal.length ? f.gal.slice(0, 8).map((g) => g.url) : pic ? [pic] : [];
    const o = {
      '@type': 'Person', '@id': abs(base) + '#person', name: f.name, url: abs(base), image: imgs.length ? imgs : undefined, jobTitle: 'Webcam model',
      gender: f.section === 'boys' ? 'Male' : f.section === 'girls' ? 'Female' : undefined, description: f.bio ? truncate(f.bio, 300) : undefined,
      homeLocation: f.country ? { '@type': 'Place', name: f.country } : undefined, knowsLanguage: f.langs.length ? f.langs : undefined,
      knowsAbout: f.tags.length ? f.tags.slice(0, 8) : undefined, hasOccupation: { '@type': 'Occupation', name: 'Webcam model' },
    };
    for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k];
    return o;
  }

  // ---- internal anchors ----------------------------------------------------------------------------------------------------------
  let bySlug = null;
  function anchorFor(card) {                        // card = relatedPeople item: {id, url}
    if (!bySlug) { bySlug = new Map(); for (const q of people.pages) bySlug.set(q.base, q); }
    const q = bySlug.get(card.url); const n = card.id;
    const opts = q && q.videos.length ? [`${n} porn videos`, `${n} live sex cam`, `${n} sex cam shows`] : [`${n} live sex cam`, `${n} profile & photos`, `${n} cam show`];
    return pick(opts, n, 'anc');
  }
  const relLinks = (rel) => (rel.length ? `<ul class="rel-links">${rel.map((c) => `<li><a href="${esc(c.url)}">${esc(anchorFor(c))}</a></li>`).join('')}</ul>` : '');
  // video page -> model page
  const videoToModel = (name, url, hasPage) => (hasPage ? `<p class="more-from">More from ${esc(name)}: <a href="${esc(url)}">${esc(name)} porn videos &amp; live sex cam</a></p>` : '');

  // thin = nothing unique to index: no clips, no gallery, no bio and almost no tags
  const isThin = (p) => !p.videos.length && !(ctx.gallery && (ctx.gallery.get(p.key) || []).length >= 2) && !(p.prof && p.prof.bio) && ((p.prof ? p.prof.tags.length : 0) < 3) && !(p.live && p.live.online);

  return { facts, title, h1, meta, profileHeading, doesOnCam, gallery, sitemapImages, faq, faqHtml, faqLd, personLd, relLinks, videoToModel, isThin };
};
