'use strict';
/*
 * Public-site language. Default: English. Switch with SITE_LANG=ro (or add a new block below and set SITE_LANG).
 * Text blocks that appear several times use small "variant" arrays picked by a stable hash, so model pages do not
 * all carry identical copy.
 */
const { list } = require('./util');

const en = {
  code: 'en', locale: 'en_US',
  nav: { home: 'Home', live: 'Live now', top: 'Top rated', all: 'All models', tags: 'Tags', search: 'Search models…', searchBtn: 'Search' },
  navSub: { home: 'Cam directory', live: 'Online models', top: 'Best rated', all: 'A–Z directory', tags: 'Browse by tag' },
  liveNow: (n) => `<b>${n}</b> live now`,
  badge: { live: 'LIVE', show: 'IN SHOW', offline: 'OFFLINE' },
  watch: 'Watch live', watchOffline: 'Visit room', openProfile: 'Open profile',
  online: 'Online', offline: 'Offline', onlineModels: 'Online models', offlineModels: 'Offline models',
  categories: 'Categories', popularTags: 'Popular tags', stats: 'Stats', modelsOnline: 'models online',
  similar: 'Similar models', others: 'Other models online', faq: 'FAQ', about: 'About', facts: 'Profile facts',
  category: 'Category', ethnicity: 'Ethnicity', country: 'Country', languages: 'Languages', rating: 'Rating',
  price: 'Private chat price', credits: 'credits', quality: 'Stream quality', tagsLabel: 'Tags',
  turnsOn: 'Turns on', turnsOff: 'Turns off', bio: 'In her/his own words',
  noModels: 'No models match right now — check back in a few minutes.',
  geoBlocked: 'This performer is not available in your country or region.',
  geoChecking: 'Checking availability in your region…',
  page: 'Page', prev: '← Previous', next: 'Next →', breadcrumbHome: 'Home',
  sampleBanner: 'PREVIEW BUILD — sample data and placeholder images. Set AWE_PSID and AWE_ACCESS_KEY to use the real feed.',
  age: { title: '18+ Adults only', text: (s) => `${s} contains age-restricted material, including nudity and explicit depictions of live sexual activity. By entering you confirm that you are at least 18 years old (or the age of majority where you live) and that you agree to view such material.`, enter: 'I am 18 or older — Enter', exit: 'Exit', terms: 'Terms & Conditions' },
  footer: {
    links: { home: 'Home', c2257: '18 U.S.C. 2257', privacy: 'Privacy', terms: 'Terms', dmca: 'DMCA / Content removal' },
    disclaimer: (s) => `${s} is an independent directory of live webcam performers. All performers are 18 years of age or older. We do not host video streams; clicking a "Watch live" button opens the third-party LiveJasmin website. This page contains affiliate links and we may earn a commission when you sign up or make a purchase, at no extra cost to you.`,
    rights: (s, y) => `© ${y} ${s}. 18+ only.`,
  },
  searchPage: { title: 'Search models', h1: 'Search results', none: 'No performers found.', hint: 'Type a performer name above.' },
  tagsPage: { title: (s) => `Cam tags & categories | ${s}`, h1: 'Browse live cams by tag', desc: 'Find live webcam performers by look, style and ethnicity.' },
  allPage: { title: (s) => `All cam models A–Z | ${s}`, h1: 'All models A–Z', desc: 'Complete directory of live cam performers, online and offline.' },
  livePage: { title: (s) => `Live cam models online now | ${s}`, h1: 'Live now — models online', desc: 'Every performer that is online right now, updated every 30 minutes.' },
  topPage: { title: (s) => `Top rated cam models | ${s}`, h1: 'Top rated live cam models', desc: 'The highest rated webcam performers online right now.' },
  home: {
    title: (s) => `${s} – Live Cam Models, Free Chat & Private Shows`,
    desc: (s, n) => `${n} cam models online now. Browse live webcam girls, men, couples and more, open free chat and start a private show. ${s} is updated every 30 minutes.`,
    h1: 'Live cam models online now',
    sub: 'Hand-picked live performers, refreshed every 30 minutes.',
    browse: 'Browse by category',
    seoH2: (s) => `Welcome to ${s}`,
    seo: (s) => [
      `${s} is a fast, easy-to-browse directory of live webcam performers. Every thumbnail on this page links to a performer profile, and every "Watch live" button takes you straight to the performer's chat room on LiveJasmin, one of the best-known premium live cam platforms.`,
      `You can filter the directory by category — women, men, couples, trans, lesbian, gay, mature, fetish and group — or by tags such as ethnicity, style and spoken language. Pages are generated automatically from the official performer feed, so online status and thumbnails stay fresh without you having to reload endlessly.`,
      `Free chat lets you say hello and see the public stream. If you want more attention, you can upgrade to a private show with the performer you like. Prices are set by each performer and shown on LiveJasmin before you commit.`,
    ],
    faq: (s) => [
      [`Is ${s} free to use?`, `Yes. Browsing the directory costs nothing. Free chat rooms are free to watch; private shows are paid on the LiveJasmin website.`],
      [`How often is the list updated?`, `The directory is rebuilt automatically every 30 minutes with the latest online performers.`],
      [`Are all performers adults?`, `Yes. Every performer on LiveJasmin must be verified as 18 or older.`],
    ],
  },
  cat: (c) => ({
    title: (s) => `Live ${c.toLowerCase()} cams online now | ${s}`,
    desc: (s, n) => `${n} ${c.toLowerCase()} cam models online now. Watch free chat, browse profiles and start a private show — updated every 30 minutes.`,
    h1: `Live ${c} Cams`,
    seoH2: `About ${c.toLowerCase()} live cams`,
    seo: (s) => [
      `This page lists live ${c.toLowerCase()} cam performers that are online right now, plus some recently active profiles. Click a thumbnail to read the profile, or press "Watch live" to open the chat room directly.`,
      `Listings are sorted so that performers in free chat appear first, followed by the highest rated. Use the tag links to narrow down by look, style or language.`,
    ],
  }),
  tag: (t) => ({
    title: (s) => `${t} live cams | ${s}`,
    desc: (s, n) => `${n} live cam performers tagged "${t}". Free chat and private shows, updated every 30 minutes.`,
    h1: `"${t}" live cams`,
    seoH2: `Performers tagged ${t}`,
    seo: (s) => [`These performers list "${t}" in their LiveJasmin profile. Status and thumbnails are refreshed every 30 minutes.`],
  }),
  model: {
    title: (n, s, on) => `${n} ${on ? 'Live Cam – Online Now' : 'Cam Profile'} | ${s}`,
    desc: (n, c, on, tags) => `${n} is a live cam performer (${c}) on LiveJasmin${on ? ' and is online right now' : ''}. ${tags.length ? 'Tags: ' + tags.slice(0, 5).join(', ') + '. ' : ''}Watch free chat or start a private show.`,
    h1: (n) => `${n} – Live Cam`,
    statusLive: 'Online now — free chat', statusShow: 'Online — in a show', statusOff: 'Offline right now',
    offlineNote: (n) => `${n} is offline at the moment. You can still visit the room, or try the similar performers below who are online now.`,
    intro: (m, catL, countryName) => {
      const tags = m.tags.slice(0, 3);
      const langs = list(m.languages.slice(0, 3).map((x) => x[0].toUpperCase() + x.slice(1)), 'and');
      const where = countryName ? ` from ${countryName}` : '';
      const status = m.online ? (m.free ? 'is online right now in free chat' : 'is online right now, currently in a show') : 'is not online at the moment';
      return [
        [`${m.id} is a live cam performer in the ${catL} category${where}, listed in our directory. ${m.id} ${status}.`,
         `On LiveJasmin, ${m.id}${where} is a ${catL} cam performer who ${status}.`,
         `Meet ${m.id}, a live cam performer${where} (${catL}). ${m.id} ${status}.`],
        [langs ? `Chat languages: ${langs}.` : '', tags.length ? `Style tags: ${tags.join(', ')}.` : '', m.rating ? `Community rating: ${m.rating.toFixed(2)} / 5.` : ''].filter(Boolean).join(' '),
        `This is our directory page for ${m.id}, not the LiveJasmin website itself. The "Watch live" button opens the official room using our affiliate link; status information comes from the official feed and can be a few minutes old.`,
      ];
    },
    faq: (m) => [
      [`Is ${m.id} online now?`, m.online ? `Yes, at the last update (within 30 minutes) ${m.id} was online.` : `${m.id} was offline at the last update. Check again later or use the button to visit the room.`],
      [`How do I watch ${m.id}?`, `Press the "Watch live" button. It opens the official LiveJasmin chat room in a new tab.`],
      [`Does ${m.id} offer private shows?`, `Private shows are offered on LiveJasmin when the performer is available; the price is shown there before you confirm.`],
    ],
  },
  legal: {
    updated: 'Last updated',
    c2257: { title: '18 U.S.C. 2257 Record-Keeping Requirements Compliance Statement', body: (s, mail) => [
      `[PLACEHOLDER — have this text reviewed by a lawyer before launch.]`,
      `${s} does not produce, host or store any sexually explicit images or video. All live streams and images shown or linked from this website are provided by third-party operators (LiveJasmin / A.W. Empire) who are responsible for age verification and for maintaining the records required by 18 U.S.C. § 2257 and 28 C.F.R. 75.`,
      `Records custodian: [COMPANY NAME], [STREET ADDRESS, CITY, COUNTRY]. Contact: ${mail}.`,
    ] },
    privacy: { title: 'Privacy Policy', body: (s, mail) => [
      `[PLACEHOLDER — adapt to your jurisdiction (GDPR if you target the EU) and have it reviewed before launch.]`,
      `${s} is a static website. We do not require an account and we do not collect personal data ourselves. We store a single item in your browser (localStorage "age18") to remember that you confirmed you are an adult.`,
      `When you click a "Watch live" button you are sent to a third-party website (LiveJasmin / A.W. Empire) that has its own privacy policy and cookies. Our hosting provider (Cloudflare) processes technical request data such as IP address to deliver the site.`,
      `Contact: ${mail}.`,
    ] },
    terms: { title: 'Terms & Conditions', body: (s, mail) => [
      `[PLACEHOLDER — have this text reviewed by a lawyer before launch.]`,
      `By using ${s} you confirm that you are at least 18 years old (or the age of majority in your jurisdiction) and that viewing adult material is legal where you live.`,
      `${s} is a directory only. Content, streams, prices and billing are provided by third parties. We are not responsible for third-party sites. Links on this site may be affiliate links.`,
      `Contact: ${mail}.`,
    ] },
    dmca: { title: 'DMCA / Content Removal', body: (s, mail) => [
      `[PLACEHOLDER — have this text reviewed by a lawyer before launch.]`,
      `If you are a performer or rights holder and want a profile or image removed from ${s}, email ${mail} with the performer name, the page URL and proof of identity or ownership. We will act promptly. Removal requests are also honoured when a performer opts out through the LiveJasmin / A.W. Empire platform.`,
    ] },
  },
};

const ro = {
  ...en,
  code: 'ro', locale: 'ro_RO',
  nav: { home: 'Acasă', live: 'Live acum', top: 'Top evaluate', all: 'Toate modelele', tags: 'Taguri', search: 'Caută modele…', searchBtn: 'Caută' },
  navSub: { home: 'Director cam', live: 'Modele online', top: 'Cele mai bune', all: 'Director A–Z', tags: 'După tag' },
  liveNow: (n) => `<b>${n}</b> live acum`,
  badge: { live: 'LIVE', show: 'ÎN SHOW', offline: 'OFFLINE' },
  watch: 'Vezi live', watchOffline: 'Intră în cameră', openProfile: 'Deschide profilul',
  online: 'Online', offline: 'Offline', onlineModels: 'Modele online', offlineModels: 'Modele offline',
  categories: 'Categorii', popularTags: 'Taguri populare', stats: 'Statistici', modelsOnline: 'modele online',
  similar: 'Modele similare', others: 'Alte modele online', faq: 'Întrebări frecvente', about: 'Despre', facts: 'Detalii profil',
  category: 'Categorie', ethnicity: 'Etnie', country: 'Țară', languages: 'Limbi', rating: 'Rating',
  price: 'Preț chat privat', credits: 'credite', quality: 'Calitate stream', tagsLabel: 'Taguri',
  turnsOn: 'Îi place', turnsOff: 'Nu-i place', bio: 'În cuvintele sale',
  noModels: 'Nu sunt modele disponibile acum — revino în câteva minute.',
  geoBlocked: 'Acest performer nu este disponibil în țara/regiunea ta.',
  geoChecking: 'Verificăm disponibilitatea în regiunea ta…',
  page: 'Pagina', prev: '← Înapoi', next: 'Înainte →', breadcrumbHome: 'Acasă',
  sampleBanner: 'VERSIUNE DE TEST — date și imagini de probă. Setează AWE_PSID și AWE_ACCESS_KEY pentru feed-ul real.',
  age: { title: '18+ Doar adulți', text: (s) => `${s} conține materiale destinate adulților, inclusiv nuditate și activitate sexuală explicită în direct. Intrând confirmi că ai cel puțin 18 ani (sau vârsta majoratului din țara ta) și că ești de acord să vezi astfel de materiale.`, enter: 'Am 18 ani sau mai mult — Intră', exit: 'Ieșire', terms: 'Termeni și condiții' },
  footer: {
    links: { home: 'Acasă', c2257: '18 U.S.C. 2257', privacy: 'Confidențialitate', terms: 'Termeni', dmca: 'DMCA / Eliminare conținut' },
    disclaimer: (s) => `${s} este un director independent de performeri webcam live. Toți performerii au 18 ani sau mai mult. Nu găzduim stream-uri video; butonul „Vezi live" deschide site-ul terț LiveJasmin. Pagina conține linkuri de afiliere și putem primi un comision dacă te înscrii sau cumperi, fără cost suplimentar pentru tine.`,
    rights: (s, y) => `© ${y} ${s}. Doar 18+.`,
  },
  searchPage: { title: 'Caută modele', h1: 'Rezultatele căutării', none: 'Niciun performer găsit.', hint: 'Scrie un nume mai sus.' },
  tagsPage: { title: (s) => `Taguri și categorii cam | ${s}`, h1: 'Caută cam live după tag', desc: 'Găsește performeri webcam după stil, look și etnie.' },
  allPage: { title: (s) => `Toate modelele cam A–Z | ${s}`, h1: 'Toate modelele A–Z', desc: 'Directorul complet de performeri cam, online și offline.' },
  livePage: { title: (s) => `Modele cam online acum | ${s}`, h1: 'Live acum — modele online', desc: 'Toți performerii online chiar acum, actualizat la 30 de minute.' },
  topPage: { title: (s) => `Cele mai bune modele cam | ${s}`, h1: 'Cele mai bine evaluate modele cam', desc: 'Performerii webcam cu cel mai bun rating, online acum.' },
  home: {
    ...en.home,
    title: (s) => `${s} – Modele cam live, chat gratuit și show-uri private`,
    desc: (s, n) => `${n} modele cam online acum. Răsfoiește fete, băieți, cupluri și altele, deschide chat gratuit sau pornește un show privat. ${s} se actualizează la fiecare 30 de minute.`,
    h1: 'Modele cam live online acum', sub: 'Performeri live, actualizați la fiecare 30 de minute.', browse: 'Răsfoiește pe categorii',
    seoH2: (s) => `Bine ai venit pe ${s}`,
    seo: (s) => [
      `${s} este un director rapid și ușor de parcurs cu performeri webcam live. Fiecare miniatură duce la profilul performerului, iar butonul „Vezi live" te trimite direct în camera de chat de pe LiveJasmin.`,
      `Poți filtra după categorie — femei, bărbați, cupluri, trans, lesbiene, gay, mature, fetish și grup — sau după taguri (etnie, stil, limbă). Paginile se generează automat din feed-ul oficial, deci statusul și imaginile rămân proaspete.`,
      `Chatul gratuit îți permite să saluți și să vezi transmisiunea publică. Pentru mai multă atenție poți trece la un show privat. Prețurile sunt stabilite de fiecare performer și apar pe LiveJasmin înainte să confirmi.`,
    ],
    faq: (s) => [
      [`Este ${s} gratuit?`, `Da. Parcurgerea directorului este gratuită. Camerele de chat gratuit se pot vedea fără plată; show-urile private se plătesc pe LiveJasmin.`],
      [`Cât de des se actualizează lista?`, `Directorul se reconstruiește automat la fiecare 30 de minute.`],
      [`Sunt toți performerii adulți?`, `Da. Fiecare performer de pe LiveJasmin trebuie verificat ca având 18 ani sau mai mult.`],
    ],
  },
};
// Romanian: category / tag / model SEO text falls back to English helpers but with localized headings where it matters.
ro.cat = (c) => ({
  title: (s) => `Cam live ${c.toLowerCase()} online acum | ${s}`,
  desc: (s, n) => `${n} modele cam ${c.toLowerCase()} online acum. Chat gratuit, profiluri și show-uri private — actualizat la 30 de minute.`,
  h1: `Cam live ${c}`, seoH2: `Despre cam-urile live ${c.toLowerCase()}`,
  seo: () => [`Această pagină listează performeri ${c.toLowerCase()} online acum și câteva profiluri recent active. Apasă pe miniatură pentru profil sau pe „Vezi live” pentru a intra direct în cameră.`, `Lista este ordonată: mai întâi cei din chat gratuit, apoi cei mai bine evaluați. Folosește tagurile pentru a restrânge căutarea.`],
});
ro.tag = (t) => ({
  title: (s) => `Cam live „${t}” | ${s}`,
  desc: (s, n) => `${n} performeri cam live cu tagul „${t}”. Chat gratuit și show-uri private, actualizat la 30 de minute.`,
  h1: `Cam live „${t}”`, seoH2: `Performeri cu tagul ${t}`,
  seo: () => [`Acești performeri au „${t}” în profilul LiveJasmin. Statusul și miniaturile se actualizează la fiecare 30 de minute.`],
});
ro.model = {
  ...en.model,
  title: (n, s, on) => `${n} ${on ? 'Cam Live – Online acum' : 'Profil cam'} | ${s}`,
  desc: (n, c, on, tags) => `${n} este performer cam (${c.toLowerCase()}) pe LiveJasmin${on ? ' și este online acum' : ''}. ${tags.length ? 'Taguri: ' + tags.slice(0, 5).join(', ') + '. ' : ''}Chat gratuit sau show privat.`,
  h1: (n) => `${n} – Cam Live`,
  statusLive: 'Online acum — chat gratuit', statusShow: 'Online — în show', statusOff: 'Offline acum',
  offlineNote: (n) => `${n} este offline momentan. Poți intra totuși în cameră sau poți alege performerii similari online de mai jos.`,
  intro: (m, catL, countryName) => {
    const tags = m.tags.slice(0, 3);
    const where = countryName ? ` din ${countryName}` : '';
    const status = m.online ? (m.free ? 'este online acum în chat gratuit' : 'este online acum, într-un show') : 'nu este online momentan';
    return [
      [`${m.id} este un performer cam (${catL.toLowerCase()})${where} listat în directorul nostru. ${m.id} ${status}.`,
       `Fă cunoștință cu ${m.id}, performer live (${catL.toLowerCase()})${where}. ${m.id} ${status}.`],
      [m.languages.length ? `Limbi: ${m.languages.slice(0, 3).join(', ')}.` : '', tags.length ? `Taguri: ${tags.join(', ')}.` : '', m.rating ? `Rating: ${m.rating.toFixed(2)} / 5.` : ''].filter(Boolean).join(' '),
      `Aceasta este pagina din directorul nostru pentru ${m.id}, nu site-ul LiveJasmin. Butonul „Vezi live" deschide camera oficială prin linkul nostru de afiliere; statusul vine din feed-ul oficial și poate avea câteva minute vechime.`,
    ];
  },
  faq: (m) => [
    [`${m.id} este online acum?`, m.online ? `Da, la ultima actualizare (în ultimele 30 de minute) ${m.id} era online.` : `${m.id} era offline la ultima actualizare. Revino mai târziu.`],
    [`Cum o/îl văd pe ${m.id}?`, `Apasă „Vezi live”. Se deschide camera oficială LiveJasmin într-un tab nou.`],
    [`Are ${m.id} show-uri private?`, `Show-urile private sunt oferite pe LiveJasmin când performerul este disponibil; prețul apare acolo înainte de confirmare.`],
  ],
};

const langs = { en, ro };
module.exports = (code) => langs[code] || en;
