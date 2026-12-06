# SuperPornVideo.com — tube de videoclipuri cam + modele LIVE (AWE / LiveJasmin) pe Cloudflare Workers

Generator de site **100 % static**: `build.js` citește (a) **videoclipurile și modelele importate** din site-urile tale `videoporncam.com` + `pornchatcentral.com` (`data/videos.json`, `data/models.json`) și (b) **feed-ul live AWE** (modele online acum), scrie HTML în `public/`, iar Cloudflare **Workers Builds** (`superpornvideo-com`) îl construiește și îl publică cu `npx wrangler deploy`. Un hook de deploy apelat de GitHub Actions la **30 de minute** reîmprospătează partea live.

Repo public: [StudioBex/SuperPornVideo.com](https://github.com/StudioBex/SuperPornVideo.com). Domeniu: `superpornvideo.com`. Look: UltimaTube (ca `crazywebcams.com`): container alb pe fundal gri, bară de meniu închisă, linkuri albastre `#1263c7`, Roboto, sidebar stânga (Categories + Popular Tags), carduri 16:9 cu durată, filtre, paginare, footer cu Partners / 2257 / Privacy, buton „Live Cams” în loc de Login/Join Free. Temă întunecată (`#181818`) cu `SITE_THEME=dark`.

| Pagină | URL |
|---|---|
| Acasă: live acum + Featured Videos + Newest Cam Girl Videos | `/` , `/page/N/` |
| Filtre (pagini statice separate, fiindcă `?filter=` nu merge static) | `/longest/`, `/hd/` (+ `/best/`, `/most-viewed/` dacă datele au vizualizări/rating) și `…/page/N/` |
| **Video** | `/<categorie>/<titlu-curat>/` |
| Categorii / hub-uri | `/categories/`, `/category/<slug>/` (+ filtre și paginare) |
| Taguri / hub-uri | `/tags/`, `/tag/<slug>/` |
| **Modele** (videoclipuri + status live din feed) | `/cam-girls/`, `/cam-girls/<nume>/` |
| Live | `/live/`, `/live/<categorie>/` (+ `live.json` pentru statusul din pagini de video/model) |
| Căutare în browser | `/search/` + `search.json` |
| Legale (șabloane) | `/content-removal/`, `/18-usc-2257/`, `/privacy-policy/`, `/terms/` |
| SEO | `sitemap.xml` (cu `lastmod`), `robots.txt`, canonical, titluri/meta unice, JSON-LD `VideoObject` + `Person`/`ProfilePage` + `BreadcrumbList`, alt text descriptiv |

## 0. De unde vin datele (importer)

```bash
node scripts/import-videoporncam.js            # crawl politicos (300 ms între cereri, 2 în paralel), cache în /workspace/videoporncam-cache
AWE_VIDEO_KEY=… node scripts/import-videoporncam.js   # + îmbogățire din AWE Video API: durată, taguri, HD, țări în care clipul NU e disponibil
node scripts/import-videoporncam.js --limit=50 --out=/tmp/test --no-models    # probă rapidă
```

Ce citește (ambele site-uri au același motor PHP): `/videos.php?p=N` (carduri: slug + thumbnail + titlu + model), `/video.php?slug=…` (player AWE: `contentHash` = ID-ul video AWE), `/` (roster modele) și `/models/<Nume>-<sufix>/` (taguri profil). Scrie `data/videos.json`, `data/models.json`, `data/import-report.json` (număr per sursă, duplicate eliminate, psid-urile găsite).

**Deduplicare** (fiecare clip apare o singură dată): după ID-ul din thumbnail (primele 24 hex din ID-ul AWE) → după `contentHash` (ID-ul AWE complet) → după titlu normalizat + model.

**Titluri/descrieri**: nimic nu se copiază din sursă. `src/seo.js` scrie titlul (≈50–60 caractere, numele modelului + temă + categorie), meta description (140–160), un text de 80–150 de cuvinte și alt text, alegând între mai multe șabloane după un hash stabil (acelaşi clip → același text la fiecare rebuild). Hub-urile de categorie/tag și paginile de model au intro propriu.

**Link-uri**: toate link-urile de ieșire/embed se construiesc cu `psid=livejasminxxx` (`AWE_PSID` poate suprascrie). `scripts/verify.js` pică dacă găsește alt psid sau vreun link ImLive.

**Player**: iframe spre pagina noastră `/video-player/<ID>/` (Worker `src/worker/index.js`), care construiește pe server URL-ul AWE (`atwmcd.com/embed/tbplyr/`). `accessKey`-ul nu apare în niciun HTML, JSON-LD, sitemap sau asset public; `build.js` îl scrie în modulul generat, ignorat de git, `src/worker/config.gen.js`, pe care wrangler îl pune în bundle-ul Worker-ului. Setează `AWE_VIDEO_KEY` la **Build variables**. `embedUrl` din VideoObject și `player_loc` din sitemap-video-rich.xml arată spre aceeași adresă.

**Imagini AWE**: nicio adresă `galleryn*.vcmdiawe.com` nu mai apare în output. `write()` din `build.js` trece orice fișier text prin `src/imgproxy.js`, care o transformă în `/img/n<0-3>/<folder>/<hash>/<model>-live-cam-<L>x<H>.jpg` (Worker-ul o proxiază, cache 30 zile, content-type verificat). Worker-ul rulează doar pentru `/img/*` și `/video-player/*` (`assets.run_worker_first`), restul vine direct din fișierele statice (fără cereri Worker, fără fișiere noi).

**Țări**: videoclipurile care nu sunt disponibile într-o țară (scanare cu IP-uri RO, RU, CO, UA, BY, KZ, PH, MD) primesc `data-ban` și sunt ascunse acolo (ca modelele live).

**Indexare**: fără `SITE_INDEXABLE=1` la build, site-ul iese cu `noindex` și `robots.txt` `Disallow: /`. Pe producție această variabilă **trebuie** să rămână `1`, altfel un rebuild reintroduce noindex.

---

## 1. Cloudflare (Workers Builds)

Worker: `superpornvideo-com`. Comanda de build este **`node build.js`**, deploy-ul **`npx wrangler deploy`**, branch de producție **`main`**, root `/`. `package.json` nu are dependențe (`build.js` rulează pe Node 18+; Workers Builds are implicit Node 24). Opțional: `SKIP_DEPENDENCY_INSTALL=true` ca să sari peste instalarea automată de pachete.

Dacă schimbi aceste comenzi, `npx wrangler deploy` pe un `public/` gol publică un site gol.

### Variabile de build (Settings → Build → Build variables and secrets)

Acestea ajung în `process.env` **doar în timpul build-ului** (nu în runtime-ul Worker-ului — site-ul e static).

| Nume | Secret? | Obligatoriu | Descriere |
|---|---|---|---|
| `AWE_PSID` | nu | nu | implicit **`livejasminxxx`** (folosit în feed, linkuri afiliere, CTA) |
| `AWE_ACCESS_KEY` | da | da, pentru site-ul real | `accessKey` din dashboard-ul AWE (Model Feed) |
| `AWE_FEED_URL` | da | nu | URL complet de feed, dacă vrei să suprascrii construcția automată (poate conține `{category}`) |
| `SITE_DOMAIN` | nu | nu | implicit în cod: `superpornvideo.com` |
| `SITE_NAME` | nu | nu | implicit în cod: `SuperPornVideo` |
| `AWE_VIDEO_KEY` | da | da (player + îmbogățire) | `accessKey` Video Promotion API (embed player) |
| `AWE_VIDEO_API` | nu | nu | `1` = adaugă la fiecare build și catalogul din AWE Video API (sursă suplimentară opțională) |
| `SITE_INDEXABLE` | nu | **da, pe producție** | `1` ține site-ul `index,follow` și deschide `robots.txt`. Fără ea, un rebuild pune `noindex` |
| `SITE_THEME` | nu | nu | `light` (implicit, ca în capturile crazywebcams) sau `dark` (`#181818`) |
| `THUMB_BASE` | nu | nu | thumbnail-uri rehostate (ex. `https://thumbs.superpornvideo.com`): `/thumbs/videos/x.jpg` → `<base>/videos/x.jpg` |
| `VIDEO_PAGE_SIZE`, `FILTER_PAGES`, `FILE_BUDGET`, `MIN_TAG_VIDEOS`, `MAX_TAG_PAGES` | nu | nu | reglaje pentru numărul de fișiere (vezi secțiunea limite) |
| `CONTACT_EMAIL` | nu | nu | implicit `contact@<domeniu>` |
| `AWE_CAMPAIGN_ID` | nu | nu | ID campanie AWE |
| `AWE_PSPROGRAM` | nu | nu | `revs` (implicit), `pps` sau `cbrnd` |
| `AWE_PSTOOL` | nu | nu | implicit `213_1` |
| `AWE_SUBAFFID` | nu | nu | sub-affiliate id |

Fără `data/videos.json` (și fără AWE_VIDEO_API) site-ul se construiește cu **24 de videoclipuri de probă** (banner „PREVIEW BUILD”, `noindex`). Fără `AWE_ACCESS_KEY` partea live lipsește (sau e de probă dacă și videoclipurile sunt de probă).

> Important: pune cheile AWE la **Build variables and secrets**, nu la *Settings → Variables and Secrets* (alea sunt pentru runtime-ul Worker-ului; `build.js` nu le vede).

### Domeniu propriu

Workers & Pages → `superpornvideo-com` → **Settings → Domains & Routes** (sau *Custom domains*) → adaugă `superpornvideo.com` (și `www` dacă vrei). Dacă domeniul e deja în Cloudflare, activarea e aproape automată. Dacă `SITE_DOMAIN` rămâne pe implicit, canonical și sitemap folosesc deja `https://superpornvideo.com`. După ce `SITE_INDEXABLE=1` e setat și build-ul de producție a ieșit indexabil, trimite `https://superpornvideo.com/sitemap.xml` în Google Search Console.

---

## 2. Reconstruire la 30 de minute (fără commit-uri)

Workers Builds reconstruiește automat **doar la push pe Git**. Pentru actualizarea feed-ului AWE folosim un **Deploy Hook** oficial ([documentație](https://developers.cloudflare.com/workers/ci-cd/builds/deploy-hooks/)): un URL unic la care un POST pornește același build + deploy, cu aceleași variabile Cloudflare.

### Pași (o singură dată)

1. Cloudflare → Worker `superpornvideo-com` → **Settings → Builds → Deploy Hooks**.
2. Creează un hook (ex. nume `every-30-min`), branch **`main`** → copiază URL-ul (`https://api.cloudflare.com/client/v4/workers/builds/deploy_hooks/<ID>`).
3. GitHub → repo `StudioBex/SuperPornVideo.com` → **Settings → Secrets and variables → Actions → New repository secret**:
   - Nume: **`CF_DEPLOY_HOOK`**
   - Valoare: URL-ul complet al hook-ului.
4. Opțional: **Actions → rebuild → Run workflow** ca să testezi. Dacă secretul lipsește, workflow-ul **iese cu succes și sare peste apel** (nu eșuează la fiecare 30 de minute).

Nu e nevoie de `CLOUDFLARE_API_TOKEN` sau `CLOUDFLARE_ACCOUNT_ID` în GitHub: hook-ul este credențialul (păstrează-l secret; oricine are URL-ul poate porni un build).

Repo-ul e **public**, deci minutele GitHub Actions pe runner Linux standard sunt gratuite. Workflow-ul durează câteva secunde (un POST).

### Minute Cloudflare Workers Builds (atenție)

Planul **Free** de Workers Builds are **3.000 minute de build / lună**. Un cron la 30 de minute ≈ 1.440 rulări/lună. Dacă un build ține 1–2 minute facturate, ajungi la **~1.440–2.880 min**, aproape de plafon (fără card, build-urile se opresc când se termină cota, nu se taxează). Dacă vezi că build-urile țin peste 2 minute, treci cron-ul din `.github/workflows/rebuild.yml` la orar: `'7 * * * *'` (~720 rulări).

Cache-ul de modele offline (`data/roster.json`) **nu persistă** pe Workers Builds (cache-ul lor păstrează doar dependențe de pachete / foldere de framework, nu fișiere custom). Fără el, la fiecare rebuild apar doar modelele din feed-ul curent; paginile celor ieșiți de la live dispar până revin. E o degradare acceptată, nu o eroare.

---

## 3. Test local

```bash
node -v                 # Node 18+ (recomandat 22 sau 24)
node build.js           # fără chei AWE → date de probă în public/
node scripts/verify.js  # verifică link-uri, SEO, sitemap
node scripts/serve.js   # http://localhost:8080

# catalog din data/videos.json + feed live real + site indexabil:
AWE_ACCESS_KEY=... AWE_VIDEO_KEY=... SITE_INDEXABLE=1 node build.js
```

`SITE_DOMAIN` și `SITE_NAME` au deja valorile `superpornvideo.com` / `SuperPornVideo` dacă nu le suprascrii.

Pentru a valida config-ul Worker (fără a publica):

```bash
npx wrangler deploy --dry-run
```

(`public/` trebuie să existe deja, deci rulează întâi `node build.js`.)

---

## 4. Feed-ul AWE folosit

Documentație oficială: *Model Feed Tool* (https://resource.awempire.com/partners/Model_Feed_Tool_Documentation.pdf).

Cerere (una pentru fiecare categorie `girl, boy, couple, transgender, lesbian, gay, mature, fetish, group`):

```
GET https://atwmcd.com/api/model/feed
    ?siteId=jasmin&psId=<AWE_PSID>&psTool=213_1&psProgram=revs&accessKey=<AWE_ACCESS_KEY>
    &category=<categorie>&limit=150&showOffline=0&extendedDetails=1
    &imageSizes=320x180,896x504&imageType=erotic&responseFormat=json&legacyRedirect=1
    [&campaignId=..][&subAffId=..]
```

Răspuns așteptat: `{"status":"OK","errorCode":0,"data":{"models":[...]}}`.

* Parametrii `category, limit, showOffline, extendedDetails, imageSizes, imageType, responseFormat, siteId, psId, psProgram, campaignId, subAffId` sunt **documentați** în PDF-ul oficial (host-ul vechi: `promo.awempire.com/xml/feed/index.php`).
* `accessKey`, `psTool`, `legacyRedirect` și host-ul `atwmcd.com/api/model/feed` provin din dashboard-ul/URL-urile actuale AWE (nu sunt în PDF). Dacă AWE îți dă în dashboard un URL diferit, pune-l în variabila secretă de build `AWE_FEED_URL` (poți folosi `{category}`).
* Link-ul de afiliere: se folosește `chatRoomUrl` din feed (se scoate `lang=` dacă apare). Dacă lipsește, se construiește formatul din feed-ul real: `https://ctwmsg.com/?params[psid]=<PSID>&params[pstool]=213_1&params[psprogram]=revs&params[site]=jsm&categoryName=…&siteId=jsm&pageName=freechat&performerName=<ID>`.

### Țări interzise (obligatoriu la AWE)

AWE cere ca modelele să **nu** fie afișate vizitatorilor din țările din `bannedCountries`. Pe un site static: cardurile/linkurile/butoanele cu interdicții primesc `data-ban="DE,US:CA"` și sunt **ascunse implicit**; un script mic află țara vizitatorului (prin `/cdn-cgi/trace`, oferit de Cloudflare) și arată modelul doar dacă țara nu e interzisă. Fail-closed: dacă țara nu poate fi aflată, modelul rămâne ascuns. Cloudflare nu dă regiunea (stat) US, deci un model cu orice interdicție `US:xx` e ascuns pentru **toți** vizitatorii din SUA.

Dacă feed-ul eșuează sau întoarce < 5 modele, `build.js` iese cu eroare și **deploy-ul nu are loc** — site-ul deja publicat rămâne neschimbat.

Se omit modelele cu vârstă raportată < 18 sau cu cuvinte din lista de siguranță (minori etc.) în nume/bio/taguri.

---

## 5. De făcut înainte de lansare

1. Completează/verifică juridic `2257`, `privacy`, `terms`, `dmca` (text în `src/legal.js`; ai marcajele `[PLACEHOLDER]`, `[COMPANY NAME]`).
2. Pune email-ul real în `CONTACT_EMAIL`.
3. Verifică în contul AWE regulile pentru webmasteri (țări interzise, conținut, hot-linking imagini).
4. Pentru GDPR (trafic UE): dacă adaugi analytics/cookie-uri, adaugă și consimțământ.

## 6. Limite Cloudflare și numărul de fișiere

* Workers static assets: **20.000 fișiere / versiune pe planul Free** (100.000 pe plan plătit, Wrangler ≥ 4.34), **25 MiB / fișier**.
* `build.js` estimează numărul de fișiere **înainte** de scriere și, dacă depășește `FILE_BUDGET` (19.000), reduce automat: paginile de filtre (`FILTER_PAGES` 3→2→1), paginile de taguri, paginile de modele cu puține clipuri. Afișează estimarea în log (`[build] file plan`). Cu catalogul actual (~3.100 videoclipuri) build-ul local a ieșit la **~10.400 fișiere**, sub limita de 20.000 de pe planul Free.
* Thumbnail-urile **nu** sunt fișiere în Worker (link către `videoporncam.com/thumbs/…` sau AWE CDN). Dacă le muți (R2/CDN), setează `THUMB_BASE`; nu le pune în `public/` (ar adăuga 3.000+ fișiere și ~60 MB).
* Paginile video nu conțin date/ore de build, deci la fiecare rebuild (30 min) se schimbă doar acasă, `/live/…`, paginile modelelor din feed și `live.json`; restul nu se re-încarcă.

## Structură

```
build.js                      generatorul (citește process.env, inclusiv din Workers Builds)
wrangler.jsonc                Worker static-assets: name, public/, 404-page, auto-trailing-slash
src/config.js                 variabile de mediu (implicite: superpornvideo.com / SuperPornVideo / psid livejasminxxx)
src/videos.js                 încărcare + normalizare + indexuri (categorii, taguri, modele, sortări, related)
src/seo.js                    titluri, meta, texte, alt — originale, deterministe
src/category-map.js           taguri → categoriile din sidebar
src/awevideos.js              AWE Video API (build-time, opțional / pentru importer)
src/feed.js, src/models.js    feed live AWE, linkuri afiliere
src/mock*.js                  date de probă
src/render.js                 șabloane HTML (layout UltimaTube) + JSON-LD
src/legal.js                  texte legale (placeholder)
src/assets/                   style.css, app.js, fonts/roboto-latin.woff2 (self-hosted)
scripts/import-videoporncam.js  crawler/importer (videoporncam.com + pornchatcentral.com)
scripts/serve.js, verify.js   previzualizare locală, verificări (SEO, psid, linkuri, sitemap/robots)
data/                         videos.json, models.json, import-report.json (generate de importer)
.github/workflows/rebuild.yml cron 30 min → POST Deploy Hook (sare dacă lipsește secretul)
```


## SEO notes (model pages, sitemaps, photos)

* **Model page template**: `src/modelseo.js`. Title / H1 / meta / H2 sections / FAQ (+ FAQPage JSON-LD) / alt text / internal anchors use the modifiers found in `research/model-modifiers.csv` (see `research/README-model-modifiers.md`). A modifier is only used when the page has matching content (clips -> "porn videos", gallery -> "nude pics", profile age -> age, tags -> "what she does on cam"). Not targeted on purpose: leaked, onlyfans, instagram/twitter, real name, other cam platforms.
* **Photo gallery**: `data/model-photos.json` (optional) -> `{ "<model key>": [ { "f": "file.webp", "l": 0-3, "w": 1200, "h": 800 } ] }`; first photo = main photo (most revealing), URL = `IMG_BASE`/<key>/<f> (default `https://img.superpornvideo.com`). `l` = explicitness (3 explicit, 2 nude, 1 lingerie/topless, 0 clothed); it decides the alt text and whether the title says "Nude Pics". Photos are added to the image sitemap automatically.
* **Sitemaps**: `/sitemap.xml` is an index of `sitemap-pages.xml`, `sitemap-videos.xml`, `sitemap-models.xml` (split at 40,000 URLs) with `<image:image>` entries (video thumbnails, model photos).
* **Thin pages**: model pages with no clip, gallery, bio and fewer than 3 tags are built with `noindex,follow` and left out of the sitemap.
