'use strict';
/*
 * Original titles / meta descriptions / on-page texts. Nothing from the source sites' titles or descriptions is reused:
 * the generator only reads structured facts (model name, tags, category, duration, quality) and writes new sentences,
 * choosing between several templates / synonyms with a stable hash so neighbouring pages do not read alike and
 * a rebuild never changes a page.
 */
const { hash, truncate } = require('./util');

const pick = (arr, seed, salt) => arr[hash(String(seed) + '|' + salt) % arr.length];
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const titleCase = (s) => String(s).replace(/\b([a-z])([a-z']*)/gi, (m, a, b) => a.toUpperCase() + b.toLowerCase());
const words = (s) => String(s).trim().split(/\s+/).filter(Boolean).length;
const dur = (s) => { s = s | 0; const m = (s / 60) | 0; return s >= 3600 ? `${(s / 3600) | 0}h ${((s % 3600) / 60) | 0}min` : m ? `${m} min${s % 60 ? ' ' + (s % 60) + ' sec' : ''}` : `${s} sec`; };
const durShort = (s) => { s = s | 0; return `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`; };
const cut = (s, max) => (s.length <= max ? s : s.slice(0, max - 1).replace(/[\s,;:–-]+\S*$/, '').replace(/[\s,;:–-]+$/, '') + '.');
const join = (a) => (a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

// category -> adjective used in titles and sentences
const ADJ = { 'Amateur Cams': 'Amateur', 'Arab & Indian': 'Arab', Asians: 'Asian', Babes: 'Babe', BBW: 'BBW', 'Big Tits': 'Big Tits', Blondes: 'Blonde', Brunettes: 'Brunette', Cosplay: 'Cosplay',
  Ebony: 'Ebony', Fetish: 'Fetish', Inked: 'Tattooed', 'Latex & Leather': 'Latex', Latina: 'Latina', Milfs: 'MILF', Redheads: 'Redhead', 'Sex Machines & Toys': 'Sex Toy', 'Small Tits': 'Petite',
  Squirters: 'Squirting', 'Gay Cams': 'Gay', 'Trans Cams': 'Trans', 'Gay Cam Videos': 'Gay', 'Trans Cam Videos': 'Trans', 'Couple Cam Videos': 'Couple', 'Lesbian Cam Videos': 'Lesbian', Videos: 'Cam' };
const adj = (c) => ADJ[c] || c;
const adjl = (c) => { const a = adj(c); return /^[A-Z]{3,5}$/.test(a) ? a : a.toLowerCase(); };

// tag -> theme phrase (title case) in priority order
const THEMES = [['squirt', 'Squirting Show'], ['fuck machine', 'Fuck Machine Ride'], ['machine', 'Fuck Machine Ride'], ['double penetration', 'Double Penetration'], ['anal', 'Anal Play'], ['deepthroat', 'Deepthroat'], ['blowjob', 'Blowjob'],
  ['dildo', 'Dildo Play'], ['vibrator', 'Vibrator Play'], ['strap on', 'Strap-On Play'], ['butt plug', 'Butt Plug Play'], ['sextoy', 'Toy Play'], ['toy', 'Toy Play'], ['fingering', 'Fingering'], ['masturbation', 'Masturbation'],
  ['oiled', 'Oil Show'], ['striptease', 'Striptease'], ['lingerie', 'Lingerie Tease'], ['stockings', 'Stockings Tease'], ['high heels', 'High Heels Tease'], ['twerk', 'Twerk Dance'], ['dance', 'Dance Show'], ['cowgirl', 'Cowgirl Ride'], ['riding', 'Riding'],
  ['roleplay', 'Roleplay'], ['bondage', 'Bondage Play'], ['domination', 'Domination'], ['foot sex', 'Foot Fetish'], ['massage', 'Massage'], ['shower', 'Shower Show'], ['cosplay', 'Cosplay Show'], ['big tits', 'Big Boobs Show'],
  ['dirty talk', 'Dirty Talk'], ['pussy', 'Close-Up Show'], ['orgasm', 'Orgasm Show'], ['sologirl', 'Solo Show'], ['solo', 'Solo Show'], ['teasing', 'Teasing'], ['sensual', 'Sensual Show'], ['couple', 'Couple Show'], ['lesbian', 'Lesbian Show']];

function themes(v) {
  const have = new Set(v.tags.map((t) => t.name.toLowerCase()));
  const text = (v.srcTitle || '').toLowerCase();
  const out = [];
  for (const [k, phrase] of THEMES) if ((have.has(k) || (' ' + text + ' ').includes(' ' + k)) && !out.includes(phrase)) out.push(phrase);
  const kw = (v.keyword || '').toLowerCase();
  const catWords = v.cat ? [v.cat.name.toLowerCase(), adjl(v.cat.name)] : [];
  if (kw && kw.length <= 22 && !out.length && !catWords.includes(kw) && !kw.includes(catWords[1] || '~')) out.push(titleCase(kw) + ' Show');
  if (!out.length) out.push('Private Show');
  return out;
}

const TITLE_T = [
  (m, t, a) => `${m} – ${t} ${a} Cam Video`,
  (m, t, a) => `${m}: ${a} Cam Girl ${t} Show`,
  (m, t) => `${m} ${t} Webcam Video`,
  (m, t, a) => `${m} – ${a} Cam Clip with ${t}`,
  (m, t) => `${m} Live Cam Recording: ${t}`,
  (m, t, a) => `${m} Cam Girl – ${t} (${a})`,
];
function videoTitle(v, used) {
  const m = v.actors[0] ? v.actors[0].name : 'Cam Girl';
  const th = themes(v); v.themes = th;
  const t = th[0].replace(/ Show$/, '');
  const a = adj(v.cat.name);
  const start = hash(v.id) % TITLE_T.length;
  let title = '';
  for (let i = 0; i < TITLE_T.length; i++) { const c = TITLE_T[(start + i) % TITLE_T.length](m, t, a); if (c.length <= 60) { title = c; break; } }
  if (!title) title = cut(`${m} – ${t} Cam Video`, 60);
  let n = 1, base = title;
  while (used.has(title.toLowerCase())) { n++; title = `${base.slice(0, 50)} – Clip ${n}`; }
  used.add(title.toLowerCase());
  return title;
}

function metaFit(parts, min, max) {
  let s = parts[0];
  for (let i = 1; i < parts.length && s.length < min; i++) if ((s + ' ' + parts[i]).length <= max) s += ' ' + parts[i];
  return s.length > max ? cut(s, max) : s;
}
function videoMeta(v, salt = '') {
  const m = v.actors[0] ? v.actors[0].name : 'this cam girl';
  const a = adjl(v.cat.name), th = v.themes.slice(0, 2).map((x) => x.toLowerCase());
  const d = v.dur ? `${durShort(v.dur)} min ` : '';
  const q = v.hd ? 'HD ' : '';
  const first = pick([
    `Watch ${m} in a ${d}${q}${a} cam video: ${join(th)}.`,
    cap1(`${d}${q}${a} webcam recording with ${m} featuring ${join(th)}.`),
    `Free ${a} cam girl video of ${m}, ${join(th)}${v.dur ? ', ' + durShort(v.dur) + ' long' : ''}.`,
  ], v.id + salt, 'meta1');
  return metaFit([first,
    pick([`See ${m} live right now.`, `Then join ${m} in the live room.`, `Chat with ${m} live when online.`], v.id + salt, 'meta2'),
    pick([`More ${a} cam videos on SuperPornVideo.`, `Browse related ${a} recordings and live cams.`], v.id + salt, 'meta3'),
    `Updated regularly, no sign-up needed.`, `Stream it free on SuperPornVideo.`, `Fast, free and easy to browse on mobile.`, `Watch free.`, `No ads in the player.`, `Works on mobile.`], 140, 160);
}

// ---- 80-150 word on-page text for a video ----
function videoText(v, ctx) {
  const m = v.actors[0] ? v.actors[0].name : 'the performer';
  const cat = v.cat.name, a = adjl(cat);
  const th = v.themes.slice(0, 3).map((x) => x.toLowerCase());
  const tags = v.tags.map((t) => t.name).filter((t) => !v.themes.some((x) => x.toLowerCase().startsWith(t.toLowerCase()))).slice(0, 4);
  const others = v.cats.slice(1, 3).map((c) => c.name.toLowerCase());
  const nv = v.actors[0] && ctx.countVideos ? ctx.countVideos(v.actors[0].key) : 0;
  const S = [];
  S.push(pick([
    `${m} stars in this ${a} cam recording, a ${v.dur ? dur(v.dur) + ' ' : ''}clip built around ${join(th)}.`,
    `This ${v.dur ? dur(v.dur) + ' ' : ''}webcam recording catches ${m} in a relaxed ${a} session with plenty of ${join(th)}.`,
    `Here is a ${a} cam girl video with ${m}${v.dur ? ', about ' + dur(v.dur) + ' long' : ''}, focused on ${join(th)}.`,
    `Looking for ${a} cam videos? ${m} delivers ${join(th)} in this saved show${v.dur ? ' of roughly ' + dur(v.dur) : ''}.`,
  ], v.id, 't1'));
  if (tags.length) S.push(pick([
    `The show is tagged ${join(tags)}, which should tell you what to expect before you press play.`,
    `Viewers searching for ${join(tags)} will find this recording easy to enjoy.`,
    `Other keywords that describe it: ${join(tags)}.`,
    `Tags such as ${join(tags)} make it simple to find similar recordings.`,
  ], v.id, 't2'));
  S.push(pick([
    `The clip is filed under ${cat}${others.length ? ' and also fits ' + join(others) : ''}, so you can jump to the full category for more of the same.`,
    `You will find it in our ${cat} section${others.length ? ', with overlap in ' + join(others) : ''}.`,
    `It belongs to the ${cat} collection${others.length ? ' alongside ' + join(others) + ' picks' : ''}.`,
  ], v.id, 't3'));
  S.push(pick([
    `${v.hd ? 'It plays in HD quality straight from the LiveJasmin player. ' : 'It plays directly in the embedded LiveJasmin player. '}No download or account is needed to watch.`,
    `${v.hd ? 'High-definition playback' : 'Playback'} starts inside the page and works on desktop and mobile.`,
    `Press play to stream it right here${v.hd ? ' in HD' : ''}; the recording is hosted by the cam network, not by us.`,
  ], v.id, 't4'));
  S.push(pick([
    `${m} is a real performer who also broadcasts live${nv > 1 ? `, and we list ${nv} of ${m}'s recorded shows` : ''}. Use the button above to check whether ${m} is online now and say hello in private or free chat.`,
    `Want more than a recording? ${m} streams live shows too${nv > 1 ? `; there are ${nv} saved clips of ${m} on this site` : ''}, and the live room is one click away.`,
    `If ${m} is online, you can join the live room and chat in real time${nv > 1 ? ` - or browse the other ${nv - 1} recordings of ${m} below` : ''}.`,
  ], v.id, 't5'));
  let text = S.join(' ');
  if (words(text) > 150) text = S.filter((_, i) => i !== 1).join(' ');
  const extra = [pick([`Check the related videos below for similar ${a} cam shows, or open the model page to see every recording we have of ${m}.`, `Related ${a} clips are listed underneath, and the model page collects everything we have from ${m}.`], v.id, 't6'),
    pick([`All performers on ${(ctx && ctx.siteName) || 'this site'} are adults, and every show is streamed by a licensed cam network.`, `Every performer is a verified adult, and the streams come from a licensed cam network.`], v.id, 't7'),
    pick([`New recordings are added regularly, so come back to see what is fresh in ${cat}.`, `We refresh the ${cat} section regularly with new saved shows.`], v.id, 't8')];
  for (const e of extra) { if (words(text) >= 88) break; text += ' ' + e; }
  return text;
}
const videoAlt = (v) => `${v.actors[0] ? v.actors[0].name + ' ' : ''}${v.themes[0].toLowerCase()} ${adjl(v.cat.name)} cam video thumbnail`.replace(/\s+/g, ' ').trim();

// ---- categories / tags ----
const CAT_INTRO = {
  'Amateur Cams': 'Real home webcams: relaxed, unscripted shows from cam girls broadcasting from their own bedrooms and living rooms.',
  'Arab & Indian': 'Cam girls with Arab, Middle Eastern and Indian backgrounds, from playful chats to full private-style shows.',
  Asians: 'Asian cam girls from Japan, Thailand, the Philippines and beyond, recorded during their live webcam shows.',
  Babes: 'Cute, petite and photogenic cam babes teasing, dancing and playing in front of the camera.',
  BBW: 'Curvy and plus-size models who love to show off their figures, with soft bodies and confident, playful shows.',
  'Big Tits': 'Cam girls with big natural and enhanced breasts: oil shows, topless teasing and bouncing close-ups.',
  Blondes: 'Blonde cam girls of every style, from girl-next-door to glamorous, in saved shows you can stream for free.',
  Brunettes: 'Brunette and dark-haired cam girls with sultry looks, captured in recorded private-style webcam shows.',
  Cosplay: 'Costumes, uniforms and fantasy outfits: maids, nurses, teachers and character cosplay by adult performers.',
  Ebony: 'Ebony cam girls with stunning bodies and big personalities, recorded during their live shows.',
  Fetish: 'Fetish cam shows including bondage, domination, feet and other kinks, performed by experienced adult models.',
  Inked: 'Tattooed and pierced cam girls showing off their ink during solo and toy shows.',
  'Latex & Leather': 'Shiny latex, PVC and leather outfits: fetish fashion on camera, from teasing to full shows.',
  Latina: 'Hot Latina cam girls from Colombia, Mexico, Argentina and Spain, known for energetic, passionate shows.',
  Milfs: 'Mature women and MILF cam models with experience, confidence and a taste for dirty talk.',
  Redheads: 'Redhead cam girls with fiery hair and fair skin, in saved webcam shows.',
  'Sex Machines & Toys': 'Fuck machines, dildos, vibrators and other toys: recorded shows where the gadgets take centre stage.',
  'Small Tits': 'Petite cam girls with small, perky breasts and slim figures, teasing and playing for the camera.',
  Squirters: 'Squirting shows: models who can reach intense orgasms and soak the bed, recorded in full.',
  'Gay Cams': 'Gay cam performers in recorded solo and duo shows.', 'Trans Cams': 'Trans cam models in recorded shows.', Videos: 'Cam girl videos.',
};
function categoryText(c, ctx) {
  const intro = CAT_INTRO[c.name] || `${c.name} cam girl videos.`;
  const n = c.videos.length;
  const top = ctx.topTagsOf(c, 4);
  const models = ctx.topModelsOf(c, 3);
  const b = pick([
    `Browse ${n.toLocaleString('en')} free ${adjl(c.name)} cam videos${top.length ? ' tagged ' + join(top) : ''}.`,
    `We currently list ${n.toLocaleString('en')} ${adjl(c.name)} recordings${top.length ? ', many of them tagged ' + join(top) : ''}.`,
  ], c.slug, 'c1');
  const d = models.length ? pick([` Popular performers here include ${join(models)}.`, ` Look out for ${join(models)}, who appear most often in this collection.`], c.slug, 'c2') : '';
  const e = pick([' Every video plays in the embedded LiveJasmin player, and each page links to the performer\'s live room.', ' Pick a clip, press play, then visit the model\'s live room if you want more.'], c.slug, 'c3');
  return `${intro} ${b}${d}${e}`;
}
function categoryMeta(c) { return cut(`${c.videos.length.toLocaleString('en')} free ${adjl(c.name)} cam girl videos to stream online, updated regularly. ${CAT_INTRO[c.name] || ''}`, 160); }
const TAG_BLURB = {
  milf: 'MILF cam shows attract viewers who want confident, experienced women rather than a scripted studio scene.',
  latina: 'Latina cam girls are among the most searched performers in this niche, and the recordings here follow that demand with real rooms rather than studio sets.',
  lesbian: 'Lesbian cam videos on this site are recorded from live rooms, so the chemistry is unscripted and the models can take requests when you join them live.',
  anal: 'Anal play is one of the strongest search themes in adult cam, and these clips are kept only when the recording actually shows it.',
  'big-tits': 'Big tits remain a staple search, so this hub gathers the busty cam shows we actually have on file, not a generic dump of every clip.',
  'big-ass': 'Big ass cam videos here come from models whose shows or profiles clearly lean that way, which keeps the grid useful instead of padded.',
  asian: 'Asian cam models on SuperPornVideo are listed only when the profile or the recording itself supports the tag.',
  ebony: 'Ebony cam girls in this collection are tagged from the model feed and from the clips, so you are not sent down a random mixed grid.',
  blowjob: 'Blowjob cam recordings are popular because they are easy to watch in a short session and often lead viewers into a live private.',
  amateur: 'Amateur cam video is the heart of this tube: real rooms, real models, no studio wardrobe department.',
  trans: 'Trans cam models have their own hub so you can browse those rooms and recordings without wading through the rest of the catalogue.',
  mature: 'Mature cam models bring a slower, more deliberate show than the typical free-chat tease, and this list is reserved for them.',
  squirt: 'Squirting shows are tagged only when the recording or the model\'s willingness list actually includes it.',
  joi: 'JOI (jerk-off instruction) is a cam-native format: the model talks to the camera and runs the pace of the session.',
  asmr: 'ASMR cam shows trade hard cutting for close sound, whispers and slow attention, which a lot of visitors now search for by name.',
  'interactive-toy': 'Interactive toys such as Lovense let the viewer drive the vibe from the chat, and these recordings show that kind of session.',
  lovense: 'Lovense sessions are a major reason people open a cam site instead of a tube, because the toy responds in real time.',
  blonde: 'Blonde cam girls are a classic look search; the clips and profiles in this hub are tagged from hair colour in the feed or the recording.',
  brunette: 'Brunette cam models make up a large share of the rooms we list, and this hub is the straight path to those videos.',
  redhead: 'Redhead cam girls are rarer than blondes or brunettes, so a dedicated hub makes them easier to find.',
  bbw: 'BBW cam models are tagged from body type in the official feed, not from a loose guess at the thumbnail.',
};
function padTagText(text, t, ctx) {
  const n = t.videos.length, m = (t.models && t.models.length) || 0;
  const models = ctx.topModelsOf(t, 4), cats = ctx.topCatsOf(t, 3), rel = (t.related || []).map((x) => x.name).slice(0, 4);
  const extras = [
    n ? `Right now the collection holds ${n.toLocaleString('en')} recorded ${n === 1 ? 'video' : 'videos'} tagged ${t.name}.` : `We do not yet have a long list of recorded ${t.name} clips, so this page also points to models whose profiles carry the tag.`,
    m ? `Alongside the videos you will find ${m.toLocaleString('en')} ${m === 1 ? 'model page' : 'model pages'} tagged ${t.name}, each with a live-room link.` : '',
    models.length ? `Names that come up often here include ${join(models)}.` : '',
    cats.length ? `On this site most of these recordings also sit in ${join(cats)}.` : '',
    rel.length ? `People who open this hub also browse ${join(rel)}.` : '',
    pick([
      'Every clip plays in the embedded LiveJasmin player: press play, watch free, and use the button on the video page if you want to talk to the model live.',
      'Nothing here is locked behind a sign-up wall on our side. You can preview the recording and, when you want more, jump into the official room with our affiliate link.',
      'The player is the official LiveJasmin embed. If a clip is not available in your country it is hidden automatically, the same way live models are.',
    ], t.slug, 'g4'),
    pick([
      'New videos land when the daily import finds them in the approved feeds; existing titles, bios and pictures are left as they are.',
      'This list grows when new models or new recordings match the tag. We do not rewrite old pages just to shuffle keywords.',
      'Check back after a refresh if you are hunting a new face: the catalogue is rebuilt from the central database, not copied from another tube.',
    ], t.slug, 'g5'),
    pick([
      `If you already know the kind of show you want, use the related tags and the sidebar to stay inside the ${t.name} neighbourhood of the site.`,
      'The Popular Tags list in the sidebar is ordered by search demand, so the hubs most people look for sit near the top.',
      'Open a model page from this hub to see whether she or he is online, or to watch the rest of their recorded shows in one place.',
    ], t.slug, 'g6'),
  ].filter(Boolean);
  let out = text, i = 0;
  while (words(out) < 120 && i < extras.length) { out += ' ' + extras[i]; i++; }
  // if still short, repeat a closing sentence variant
  if (words(out) < 120) out += ' Browse slowly, pick a recording that matches what you came for, and when you are ready the live room is one click away on each page.';
  if (words(out) > 200) {
    const parts = out.split(/(?<=\.)\s+/);
    let acc = '';
    for (const p of parts) {
      const next = acc ? acc + ' ' + p : p;
      if (words(next) > 200 && words(acc) >= 120) break;
      acc = next;
    }
    out = acc;
  }
  return out;
}
function tagText(t, ctx) {
  const n = t.videos.length, m = (t.models && t.models.length) || 0;
  const blurb = TAG_BLURB[t.slug];
  const open = blurb
    ? `${blurb} On SuperPornVideo this ${t.name} hub is a free index of those shows.`
    : pick([
      `This is the ${t.name} cam hub on SuperPornVideo: recorded LiveJasmin shows and model profiles that genuinely match the tag.`,
      `Looking for ${t.name} cam videos? This page gathers the recordings and models we can stand behind for that search.`,
      `${t.name} is a tag visitors actually search for, so we keep a dedicated hub instead of burying it inside a generic list.`,
    ], t.slug, 'g1');
  return padTagText(open, t, ctx);
}
function tagTitle(t) {
  // Stable, title-cased: "MILF Cam Videos", "Big Tits Cam Videos", "Ebony Anal Cam Videos"
  return `${t.name} Cam Videos`;
}
function tagMeta(t) {
  const n = t.videos.length, m = (t.models && t.models.length) || 0;
  const bits = [];
  if (n) bits.push(`${n.toLocaleString('en')} free ${t.name} cam ${n === 1 ? 'video' : 'videos'}`);
  if (m) bits.push(`${m.toLocaleString('en')} ${m === 1 ? 'model' : 'models'}`);
  const head = bits.length ? bits.join(' and ') : `${t.name} cam girls`;
  return cut(`Watch ${head} on SuperPornVideo. Stream recorded webcam shows and open the models' live rooms in one click.`, 160);
}

// ---- model pages ----
function modelText(p, ctx) {
  const n = p.videos.length;
  const cats = ctx.catsOf(p, 3), tags = (p.tags || []).slice(0, 5);
  const total = p.videos.reduce((s, v) => s + v.dur, 0);
  const S = [];
  S.push(pick([
    `${p.name} is a cam girl${cats.length ? ' best known for ' + join(cats.map((c) => adjl(c))) + ' shows' : ''}, and this page collects ${n ? (n === 1 ? 'her recorded show' : 'all ' + n + ' recorded shows') : 'her live profile'} on SuperPornVideo.`,
    `Meet ${p.name}: ${n ? `${n} saved webcam ${n === 1 ? 'video' : 'videos'}` : 'a live cam profile'}${cats.length ? ' in ' + join(cats) : ''}, all in one place.`,
    `${p.name} broadcasts on LiveJasmin${cats.length ? ' with a focus on ' + join(cats.map((c) => adjl(c))) + ' content' : ''}. Here you can watch ${n ? 'the recordings' : 'the live room'} and see whether ${p.name} is online.`,
  ], p.key, 'm1'));
  if (tags.length) S.push(pick([
    `The profile mentions ${join(tags)}, so expect a show that leans that way.`,
    `Interests listed on the profile: ${join(tags)}.`,
    `Fans of ${join(tags)} tend to enjoy these broadcasts.`,
  ], p.key, 'm2'));
  if (n) S.push(pick([
    `Together the clips run ${total ? dur(total) : 'a good while'}${total ? '' : ''}, so there is plenty to stream before you decide to join a live chat.`,
    `${total ? 'The recordings add up to ' + dur(total) + ' of footage' : 'There is plenty of footage'}, and every clip plays in the embedded player without a sign-up.`,
  ], p.key, 'm3'));
  S.push(pick([
    `The big button near the top opens ${p.name}'s official live room; if the show is on air right now you will see an online badge.`,
    `Want to talk to ${p.name}? Use the live button above, it links straight to the room through our partner link.`,
    `Recordings are great, but the real fun is live: tap the button to see if ${p.name} is online.`,
  ], p.key, 'm4'));
  let text = S.join(' ');
  if (words(text) < 80) text += ' ' + pick(['Browse the related categories and tags below to find more cam girls with a similar style.', 'You can also explore similar performers through the category and tag links on this page.'], p.key, 'm5');
  return text;
}
function modelTitle(p) {
  const n = p.videos.length;
  const t = [`${p.name} – Cam Girl Videos & Live Chat`, `${p.name} Webcam Videos & Live Cam`, `${p.name}: ${n ? n + ' Cam Videos' : 'Live Cam'} & Chat Room`, `${p.name} Live Cam Girl – Recordings & Chat`];
  return pick(t, p.key, 'mt');
}
function modelMeta(p, ctx) {
  const n = p.videos.length, cats = ctx.catsOf(p, 2).map((c) => adjl(c));
  return metaFit([
    n ? `Watch ${n} recorded ${n === 1 ? 'cam video' : 'cam videos'} of ${p.name}${cats.length ? ' (' + join(cats) + ')' : ''} and see if ${p.name} is live right now.` : `${p.name} live cam profile: check if ${p.name} is online and open the chat room.`,
    `Free streaming, updated regularly.`, `Join the live room in one click.`, `No sign-up needed to browse.`, `Browse the related categories for more.`], 140, 160);
}

// ---- profile pages (models taken from the central DB; most are offline when the page is built) ----
const art = (w) => (/^[aeiou]/i.test(w) ? 'an' : 'a');
const where = (c) => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(c); } catch (e) { return c; } };
function profileTitle(pr) {
  const n = pr.name, l = pr.catLabel;
  return pick([`${n} – ${l} Profile, Photos & Live Chat`, `${n}: ${l} Bio, Photos & Live Room`, `${n} Live Cam – Profile & Chat Room`, `${n} ${l} – Photos, Bio & Online Status`, `${n} on LiveJasmin – ${l} Profile & Live Chat`], pr.key, 'pt');
}
function profileMeta(pr) {
  const n = pr.name, w = pr.country ? where(pr.country) : '', t = pr.tags.slice(0, 3);
  const facts = [pr.age ? pr.age + ' years old' : '', pr.eth ? pr.eth : '', w ? 'from ' + w : ''].filter(Boolean);
  const first = pick([
    `${n} is ${art(pr.noun)} ${pr.noun}${facts.length ? ' (' + facts.join(', ') + ')' : ''} on LiveJasmin.`,
    `Profile of ${n}, ${art(pr.noun)} ${pr.noun}${w ? ' from ' + w : ''}${pr.age ? ', ' + pr.age : ''}: photos, bio and live room.`,
    `Meet ${n}, ${art(pr.noun)} ${pr.noun}${pr.eth ? ' (' + pr.eth + ')' : ''} you can watch live on LiveJasmin.`,
  ], pr.key, 'pm1');
  return metaFit([first,
    t.length ? pick([`Interests: ${join(t)}.`, `Into ${join(t)}.`, `Tagged ${join(t)}.`], pr.key, 'pm2') : pick(['See the photos and read the bio.', 'Photos and bio inside.'], pr.key, 'pm2'),
    pick([`Visit ${n} when online or get notified.`, `Open the room when ${n} is online.`, `Get an alert when ${n} is back online.`], pr.key, 'pm3'),
    `No sign-up needed to browse.`, `Photos, bio and the live room in one place.`, `Free to browse on SuperPornVideo.`, `Updated regularly.`, `See similar models below.`, `Works on mobile.`], 140, 160);
}
function profileText(pr, nVideos) {
  const n = pr.name, w = pr.country ? where(pr.country) : '', t = pr.tags.slice(0, 5);
  const S = [];
  S.push(pick([
    `${n} is ${art(pr.noun)} ${pr.noun}${w ? ' broadcasting from ' + w : ''}${pr.age ? ' and listed as ' + pr.age + ' years old' : ''}.`,
    `Meet ${n}, ${art(pr.noun)} ${pr.noun} with a profile on LiveJasmin${w ? ', based in ' + w : ''}${pr.age ? ' (age ' + pr.age + ')' : ''}.`,
    `This page is the profile of ${n}${w ? ' from ' + w : ''}, ${art(pr.noun)} ${pr.noun} who streams on LiveJasmin.`,
  ], pr.key, 'px1'));
  const look = [pr.eth && pr.eth + ' ethnicity', pr.hair && pr.hair.toLowerCase() + ' hair', pr.eyes && pr.eyes.toLowerCase() + ' eyes', pr.build && pr.build.toLowerCase() + ' build'].filter(Boolean);
  if (look.length) S.push(pick([`The profile lists ${join(look)}.`, `Looks: ${join(look)}.`, `On the profile you will find ${join(look)}.`], pr.key, 'px2'));
  if (pr.langs.length) S.push(pick([`${n} chats in ${join(pr.langs.slice(0, 4).map(cap1))}.`, `Languages spoken: ${join(pr.langs.slice(0, 4).map(cap1))}.`], pr.key, 'px3'));
  if (t.length) S.push(pick([`Interests and willingness listed: ${join(t)}.`, `Expect a show with ${join(t)}.`, `Fans of ${join(t)} tend to enjoy this room.`], pr.key, 'px4'));
  if (pr.rating) S.push(pick([`Members rate the show ${pr.rating.toFixed(1)} out of 5.`, `The current member rating is ${pr.rating.toFixed(2)} / 5.`], pr.key, 'px5'));
  if (nVideos) S.push(`${nVideos === 1 ? 'One saved recording' : nVideos + ' saved recordings'} of ${n} ${nVideos === 1 ? 'is' : 'are'} listed below.`);
  S.push(pick([`Here you can see ${n}'s profile photo and bio, check the details above and jump to the live room with one click.`, `The photo, bio and facts on this page come straight from ${n}'s LiveJasmin profile, so you know what to expect before you open the room.`, `Use this profile to look ${n} up quickly: photo, bio, languages and interests are listed on one page.`], pr.key, 'px0'));
  S.push(pick([
    `${n} is not online every hour, so use the button to open the LiveJasmin room and tap Notify me; you get a message as soon as ${n} starts a show.`,
    `If ${n} is offline right now, the room still opens on LiveJasmin where you can follow ${n} and get notified about the next live show.`,
    `Check back here or open the room directly: when ${n} is online the status above switches to live within half an hour.`,
  ], pr.key, 'px6'));
  return S.join(' ');
}

module.exports = { profileTitle, profileMeta, profileText, videoTitle, videoMeta, videoText, videoAlt, categoryText, categoryMeta, tagText, tagTitle, tagMeta, modelText, modelTitle, modelMeta, themes, adj, dur, durShort };
