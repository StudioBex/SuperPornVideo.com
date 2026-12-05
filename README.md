# SuperPornVideo.com — site static de afiliere cam (AWE / LiveJasmin) pe Cloudflare Workers

Generator de site **100 % static**: `build.js` citește feed-ul de modele AWE (A.W. Empire / LiveJasmin), scrie HTML în `public/`, iar Cloudflare **Workers Builds** (proiectul Git-conectat `superpornvideo-com`) îl construiește și îl publică cu `npx wrangler deploy`. Un hook de deploy, apelat de GitHub Actions la **30 de minute**, reconstruiește site-ul fără commit-uri noi.

Repo public: [StudioBex/SuperPornVideo.com](https://github.com/StudioBex/SuperPornVideo.com). Worker: `superpornvideo-com`. Domeniu implicit: `superpornvideo.com`.

Ce primești:

| Pagină | URL |
|---|---|
| Acasă (grilă de modele LIVE) | `/` |
| Categorii (+ paginare) | `/women/`, `/men/`, `/couples/`, `/trans/`, `/lesbian/`, `/gay/`, `/mature/`, `/fetish/`, `/group/` |
| Live acum / Top evaluate | `/live/`, `/top/` |
| Taguri (generate automat din profilurile modelelor) | `/tags/`, `/tag/<tag>/` |
| Director A–Z | `/models/` |
| **Pagină de model** | `/models/<NumeModel>-<cuvânt>/` (ex. `/models/AriaVale-tonight/`) |
| Căutare (în browser, fără server) | `/search/` + `search.json` |
| Legale (șabloane, de completat) | `/2257/`, `/privacy/`, `/terms/`, `/dmca/` |
| SEO | `sitemap.xml`, `robots.txt`, canonical, meta title/description, Open Graph, JSON-LD, etichetă RTA |

Fiecare card și fiecare pagină de model are buton **„Watch live”** cu link de afiliere (`rel="nofollow sponsored noopener"`). Tema este dark, responsive, cu poartă de vârstă 18+ și footer 2257.

---

## 1. Ce trebuie schimbat acum în Cloudflare

Build-ul a eșuat la „Cloning repository” pentru că repo-ul era gol. După acest push, Cloudflare va putea clona `main`. **Trebuie să schimbi comanda de build** — altfel `npx wrangler deploy` rulează pe un `public/` gol.

În dashboard: **Workers & Pages → `superpornvideo-com` → Settings → Build**:

| Setare | Valoare curentă (înainte de acest push) | Valoare corectă |
|---|---|---|
| **Build command** | None (gol) | **`node build.js`** (echivalent: `npm run build`) |
| **Deploy command** | `npx wrangler deploy` | lasă neschimbat: **`npx wrangler deploy`** |
| **Root directory** | `/` | lasă `/` |
| **Production branch** | `main` | lasă `main` |
| **Worker name** | `superpornvideo-com` | trebuie să coincidă cu `name` din `wrangler.jsonc` |

Nu e nevoie de `npm install`: `package.json` nu are dependențe, iar `build.js` folosește doar Node 18+ (Workers Builds are implicit Node 24). Dacă vrei să sari peste instalarea automată de pachete, poți seta variabila de build `SKIP_DEPENDENCY_INSTALL` = `true`.

După ce salvezi **Build command** = `node build.js`, poți da **Retry** pe build-ul eșuat sau aștepta un rebuild automat la push.

### Variabile de build (Settings → Build → Build variables and secrets)

Acestea ajung în `process.env` **doar în timpul build-ului** (nu în runtime-ul Worker-ului — site-ul e static).

| Nume | Secret? | Obligatoriu | Descriere |
|---|---|---|---|
| `AWE_PSID` | da | da, pentru site-ul real | ID-ul tău de webmaster din awempire.com |
| `AWE_ACCESS_KEY` | da | da, pentru site-ul real | `accessKey` din dashboard-ul AWE (Model Feed) |
| `AWE_FEED_URL` | da | nu | URL complet de feed, dacă vrei să suprascrii construcția automată (poate conține `{category}`) |
| `SITE_DOMAIN` | nu | nu | implicit în cod: `superpornvideo.com` |
| `SITE_NAME` | nu | nu | implicit în cod: `SuperPornVideo` |
| `SITE_LANG` | nu | nu | `en` (implicit) sau `ro` |
| `CONTACT_EMAIL` | nu | nu | implicit `contact@<domeniu>` |
| `AWE_CAMPAIGN_ID` | nu | nu | ID campanie AWE |
| `AWE_PSPROGRAM` | nu | nu | `revs` (implicit), `pps` sau `cbrnd` |
| `AWE_PSTOOL` | nu | nu | implicit `213_1` |
| `AWE_SUBAFFID` | nu | nu | sub-affiliate id |

**Fără `AWE_PSID` + `AWE_ACCESS_KEY`** (sau `AWE_FEED_URL`), `build.js` generează un site de **probă**: nume fictive, imagini SVG, banner roșu „PREVIEW BUILD”, `noindex` și `robots.txt` cu `Disallow: /`. E în regulă pentru primul deploy; adaugă cheile AWE când le ai și reconstruiește.

> Important: pune cheile AWE la **Build variables and secrets**, nu la *Settings → Variables and Secrets* (alea sunt pentru runtime-ul Worker-ului; `build.js` nu le vede).

### Domeniu propriu

Workers & Pages → `superpornvideo-com` → **Settings → Domains & Routes** (sau *Custom domains*) → adaugă `superpornvideo.com` (și `www` dacă vrei). Dacă domeniul e deja în Cloudflare, activarea e aproape automată. Dacă `SITE_DOMAIN` rămâne pe implicit, canonical și sitemap folosesc deja `https://superpornvideo.com`. Trimite `https://superpornvideo.com/sitemap.xml` în Google Search Console **doar după** ce ai cheile AWE (varianta de probă e `noindex`).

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

# cu feed real:
AWE_PSID=... AWE_ACCESS_KEY=... node build.js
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
GET https://pt.potawe.com/api/model/feed
    ?siteId=jasmin&psId=<AWE_PSID>&psTool=213_1&psProgram=revs&accessKey=<AWE_ACCESS_KEY>
    &category=<categorie>&limit=150&showOffline=0&extendedDetails=1
    &imageSizes=320x240,800x600&imageType=erotic&responseFormat=json&legacyRedirect=1
    [&campaignId=..][&subAffId=..]
```

Răspuns așteptat: `{"status":"OK","errorCode":0,"data":{"models":[...]}}`.

* Parametrii `category, limit, showOffline, extendedDetails, imageSizes, imageType, responseFormat, siteId, psId, psProgram, campaignId, subAffId` sunt **documentați** în PDF-ul oficial (host-ul vechi: `promo.awempire.com/xml/feed/index.php`).
* `accessKey`, `psTool`, `legacyRedirect` și host-ul `pt.potawe.com/api/model/feed` provin din dashboard-ul/URL-urile actuale AWE (nu sunt în PDF). Dacă AWE îți dă în dashboard un URL diferit, pune-l în variabila secretă de build `AWE_FEED_URL` (poți folosi `{category}`).
* Link-ul de afiliere: se folosește `chatRoomUrl` din feed. Dacă lipsește, se construiește linkul documentat: `https://ptosrd.com/?siteId=jasmin&categoryName=…&pageName=freechat&performerName=<ID>&prm[psid]=<PSID>&prm[pstool]=205_1&prm[psprogram]=revs`.

### Țări interzise (obligatoriu la AWE)

AWE cere ca modelele să **nu** fie afișate vizitatorilor din țările din `bannedCountries`. Pe un site static: cardurile/linkurile/butoanele cu interdicții primesc `data-ban="DE,US:CA"` și sunt **ascunse implicit**; un script mic află țara vizitatorului (prin `/cdn-cgi/trace`, oferit de Cloudflare) și arată modelul doar dacă țara nu e interzisă. Fail-closed: dacă țara nu poate fi aflată, modelul rămâne ascuns. Cloudflare nu dă regiunea (stat) US, deci un model cu orice interdicție `US:xx` e ascuns pentru **toți** vizitatorii din SUA.

Dacă feed-ul eșuează sau întoarce < 5 modele, `build.js` iese cu eroare și **deploy-ul nu are loc** — site-ul deja publicat rămâne neschimbat.

Se omit modelele cu vârstă raportată < 18 sau cu cuvinte din lista de siguranță (minori etc.) în nume/bio/taguri.

---

## 5. De făcut înainte de lansare

1. Completează/verifică juridic `2257`, `privacy`, `terms`, `dmca` (text în `src/i18n.js`, secțiunea `legal`; ai marcajele `[PLACEHOLDER]`, `[COMPANY NAME]`).
2. Pune email-ul real în `CONTACT_EMAIL`.
3. Verifică în contul AWE regulile pentru webmasteri (țări interzise, conținut, hot-linking imagini).
4. Pentru GDPR (trafic UE): dacă adaugi analytics/cookie-uri, adaugă și consimțământ.

## Structură

```
build.js                      generatorul (citește process.env, inclusiv din Workers Builds)
wrangler.jsonc                Worker static-assets: name, public/, 404-page, auto-trailing-slash
src/config.js                 variabile de mediu (implicite: superpornvideo.com / SuperPornVideo)
src/feed.js                   client feed AWE
src/models.js                 normalizare, roster offline (dacă există), linkuri afiliere
src/mock.js                   date de probă (doar fără chei)
src/render.js                 șabloane HTML + SEO + JSON-LD
src/i18n.js                   texte (en implicit, ro)
src/assets/                   style.css, app.js (poartă 18+, geo-filtru, căutare)
scripts/                      serve.js, verify.js, fake-feed.js
.github/workflows/rebuild.yml cron 30 min → POST Deploy Hook (sare dacă lipsește secretul)
```
