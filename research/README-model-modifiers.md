# Model-name modifier research (2026-12-05)

Goal: decide which words to put next to a model's name ("<Name> porn videos", "<Name> nude pics", ...) on /cam-girls/<name>/ pages.

## Method and honest limits
* **Autocomplete** was queried (Google for our own names; Google + Bing + DuckDuckGo for the curated names) for 2201 of our own model names (plain `<name> ` query; only 205 returned any suggestion, nearly all about non-adult people/things with similar names) and for 46 curated real cam names from the SERP research (`<name> ` + a..z, Google + Bing + DuckDuckGo; raw output: `autocomplete-curated-names.json`). Result: autocomplete is almost empty for niche cam names and **Google removes sexually explicit predictions**. In our 1,791-phrase generic cam autocomplete set the words porn, nude, naked, pics, xxx, onlyfans, leaked and anal appear 0 times, while live (703), cam (790), webcam (617), free (281), girl(s) and video appear often. The only adult-niche modifiers autocomplete does show are non-explicit ones: instagram/insta, real name, net worth, facebook.
* Because of that, explicit-modifier **frequency is measured from the titles and snippets of the top-5 organic results for 10 real cam models** (NayaJoyce, Acurlyblonde, busty_ema, AngelaCamModel, siswet19, kathyaiden, Lelu Love, Mia Nyx, x_brittany_x, sonya_kelsey), each searched with several modifiers (porn/sex/nude/pics/videos/live/instagram/...). Column `models_of_10...` = in how many of the 10 result sets a modifier appears in at least one top-5 title. It is a small sample: treat it as ranking evidence, not search volume.
* Competitor model pages that rank (Babepedia, BabeWiki, mybro.tv, Pornhub model pages, bodgirls, recording archives, LiveJasmin/Stripchat) all show the same blocks: age/birth facts, body facts, languages, tags/"what she does", photo gallery, video list, status/schedule, similar models.

## Decisions
* TARGET: videos, porn, sex, nude (conditional), cam/webcam, live, show, profile, bio, age (conditional), pics (conditional), free, chat.
* DO NOT TARGET (we cannot serve them honestly): onlyfans, leaked, instagram/twitter, real name/net worth, other platforms' names.
* Every targeted modifier is only used when the page has the matching real content (clips, gallery, age, bio, tags). See `src/modelseo.js`.
