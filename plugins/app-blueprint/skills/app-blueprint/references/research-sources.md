# Research sources

Use the **built-in browser** for JavaScript-heavy pages (Play Store, Mobbin, Dribbble). Read pages with `get_page_text` / `read_page`, and take screenshots only to look at visuals. Use subagents (WebSearch / web-fetch) for broad off-store research.

## 1. Store data and reviews

| What | Where / how |
|---|---|
| Play listing | `https://play.google.com/store/apps/details?id=<pkg>&hl=en&gl=US`: title, installs, rating, count, updated, size, IAP range, "About this app", What's new, Data safety, screenshots and video. |
| Play reviews | See **Play review recipe** below. Aim for 80+ per app: "Most relevant", plus a 1★ sample and a 5★ sample. |
| App Store twin | Search `apps.apple.com` for the same app. Reviews give a second view, and the screenshots are often better. |
| SDKs and libraries | AppBrain: `https://www.appbrain.com/app/<pkg>` (ad networks, libraries, install trend). |
| Trackers and permissions | Exodus Privacy: `https://reports.exodus-privacy.eu.org/en/reports/<pkg>/latest/` |
| Real flow on video | YouTube: "<app name> how to use / tutorial / review". Walkthrough videos show every screen, including the paywall and export. |
| Complaints and wishes | Reddit (`site:reddit.com "<app name>"`, "best invitation maker app" and so on), Trustpilot, X, forums. Look for "<app> alternative", "<app> watermark", "<app> refund". |
| Market size (optional) | Sensor Tower / AppMagic free pages give rough downloads and revenue. Mark these as estimates. |

### Play review recipe (tested)
Work in your own tab (`tabs_create`), because subagents may otherwise move the shared tab.
1. Open the listing.
   - `find "reviews for star rating"` gives the rating histogram.
   - `find "See all reviews"`, then `scroll_to` that ref and click it.
2. Load more reviews with **real wheel scrolls** on the dialog: `computer scroll` at the dialog's centre, `scroll_amount 10`, about 8–12 times. Setting `scrollTop` from JS does **not** load more. Each batch adds about 20.
3. Extract compactly with JS. For each `[role="img"][aria-label*="Rated"]` in `div[role="dialog"]`, climb to the ancestor whose text includes "Did you find this helpful". Then take:
   - the star count from the label;
   - the date line, matching `/^[A-Z][a-z]+ \d{1,2}, \d{4}$/`;
   - the line **right after** the date (the review body, not the developer's reply);
   - output it as `stars|date|first ~170 characters`.
4. Star filter:
   - open it with `find "Star rating"` → button; for the 1★ sample, `find "1-star"` (5★: `find "5-star"`) → menuitemradio, and click it;
   - then repeat the scrolls and the extraction.
   - Clicking coordinates on that menu is unreliable; use refs.
5. Save the counts and themes to `apps/<slug>/reviews.md` straight away, so the raw text doesn't stay in context.

**App Store data without scraping:** `https://itunes.apple.com/lookup?id=<id>&country=us` returns JSON with the rating, rating count, version, price, IAP hints and `screenshotUrls`. Those are direct, hotlinkable reference images of shipped screens.

**Review tagging.** Tag each review with 1–3 themes from: onboarding, templates (quality, quantity, relevance), editor usability, text/fonts, photos, export quality, watermark, ads, paywall/price, subscription trap, bugs/crashes, performance, sharing/RSVP, language support, support/refunds, sync/data loss, missing feature X. Count them, and report the top themes with % of negative (or positive) reviews sampled.

## 2. UI references (mobile)

Use **every free source on every run**, and **add the account sites the user ticked at kickoff**. Do the account sites yourself in your browser tab; the user signs in, you never type passwords. Free sources can go to a subagent using WebSearch/WebFetch only.

**Account sites (only if the user has an account; deepest shipped-app libraries):**
- **Mobbin** (mobbin.com): screens and full flows of shipped iOS and Android apps, searchable by screen type and app name.
- **Page Flows** (pageflows.com): recorded user journeys (onboarding, checkout, upgrade).
- **Refero** (refero.design): screens and flows searchable by pattern and element.
- **Screensdesign Pro** (screensdesign.com): full app captures and videos. The free tier shows some screens.
- **Dribbble / Behance Pro**: no extra content, only fewer limits. Use these sites free anyway.

**Free sources: shipped apps (highest weight: real products, real constraints):**
- **App Store screenshots** via `itunes.apple.com/lookup?id=<id>` (`screenshotUrls`) for category leaders, and **Play screenshots** from the listing (`play-lh.googleusercontent.com`).
- **Screensdesign** free pages (screensdesign.com/showcase/<app>, /apps/<app>): flow videos and screens.
- **Adapty paywall library** (adapty.io/paywall-library): real paywalls by app. **RevenueCat** blog / paywall examples.
- **Built for Mars** (builtformars.com): UX case studies with measured flows.
- **YouTube** walkthroughs and "app review" videos: the full flow, including paywall and export.
- **Google** image and web search: `"<category> app" UI`, `site:dribbble.com <query>`, `site:behance.net <query>`, `"<app name>" screenshots`.
- **Apple Design Awards** / **Google Play Best of** winners in the category: polish benchmarks.

**Free sources: concepts (only those with high likes or real UX research):**
- **Dribbble** (`dribbble.com/search/<query>`, also `/shots/popular`): check likes and views on the shot page.
- **Behance** (`behance.net/search/projects?search=<query>`): prefer case studies with research, personas and flows. WebFetch is often refused, so use Google `site:behance.net` or the browser.
- **Figma Community** (figma.com/community): UI kits and app files, often with real component structure.
- **Pinterest** and **Muzli** (muz.li): moodboards and trend scans only.
- **UI8 / Uplabs / Collect UI**: free previews only, for inspiration.

If a site refuses automated access (403/410), move on to the next source and note it in the assumptions; don't retry the same site.

### Access: which route works per platform (tested 2026-12-03)
| Platform | Built-in browser (your own tab) | WebFetch (subagents) | Notes |
|---|---|---|---|
| **Dribbble** search `dribbble.com/search/<query>` | ✅ no login: ~46 shots per search, `cdn.dribbble.com` images | ❌ search pages 403; shot pages sometimes OK | Read likes and views on the shot page |
| **Behance** search `behance.net/search/projects?search=<query>` | ✅ no login: ~48 projects with appreciations and views, `mir-s3-cdn-cf.behance.net` images | ❌ 403 | Appreciations count as proof |
| **Pinterest** search `pinterest.com/search/pins/?q=<query>` | ⚠️ Without login: a login popup with no close button (Escape does nothing). Only ~13 small thumbnails load behind it, with no titles, source links or save counts, and you can't scroll. **Never remove the login wall with scripts.** | ❌ | **Always used.** Preflight checks the login. If logged out, the kickoff asks the user to sign in in the pane (session remembered for later runs) with a **Skip** option. Only on Skip: pins come from Bing Images (pin page + image). When signed in, search `pinterest.com/search/pins/?q=<query>`, scroll 3–5 times, and collect pin image (`i.pinimg.com`, use the `736x` size), pin link, title and source site. |
| **Google** web search | — | ✅ via the **WebSearch** tool (incl. `site:dribbble.com`, `site:behance.net`) | |
| **Google Images** in the browser | ❌ "unusual traffic" CAPTCHA. **Never solve CAPTCHAs**; switch source. | — | Use Bing Images instead |
| **Bing Images** `bing.com/images/search?q=<query>` | ✅ ~35 results; each `a.iusc[m]` JSON holds `murl` (image) and `purl` (source page). Sources include Behance, Dribbble, Pinterest. | — | Good catch-all image search |
| **App Store** lookup API | — | ✅ `itunes.apple.com/lookup?id=` → `screenshotUrls` | Shipped screens with ratings |
| **Screensdesign**, **Adapty paywall library** | ✅ | ✅ | |
| **Mobbin / Page Flows / Refero** | ✅ only when the user is signed in | ❌ | Ask at kickoff |

**Routing rule:** do Dribbble, Behance, Bing Images and any signed-in site (Mobbin, Pinterest…) **yourself in your browser tab**. Give the UI-reference subagent only what WebSearch/WebFetch can reach: Google search, App Store lookup, Screensdesign, Adapty, Figma Community, articles. Use JS on a results page to collect the image URL, source URL and likes or appreciations in one call, instead of screenshotting.

**Evidence (for the rules section):** Nielsen Norman Group (nngroup.com), Laws of UX (lawsofux.com), Material 3 (m3.material.io), Apple HIG, Baymard (forms and checkout), Android core app quality guidelines, and academic or behavioural research where it fits the category.

**How to record a reference:** screen type · app or author · source link · image URL (hotlink the CDN image: `cdn.dribbble.com`, `mir-s3-cdn-cf.behance.net`, `is1-ssl.mzstatic.com`, `play-lh.googleusercontent.com`) · likes or proof · **what we take** (one line) · what we avoid.

**Search queries that work:** "<category> app", "<screen> mobile" (for example "invitation editor mobile", "template gallery app", "card maker app ui", "paywall app", "onboarding app"), plus the competitor names on Mobbin.

## 3. Avoid the "robotic" look
- Avoid default purple-blue gradients everywhere, identical card grids with emoji icons, everything centred, glassmorphism on every surface, lorem ipsum, and stock 3D blobs with no purpose.
- Do use real content (real names, dates, prices, templates); one focal point per screen; a clear type hierarchy (2–3 sizes per screen); one accent colour used for meaning; varied density (hero, then a list, then chips); platform conventions (Material 3 patterns on Android); generous but uneven rhythm; and real photography or illustration in content apps.
- Check each mockup: would a designer at a top app ship this? Does it look like the app's content, not like a template?

## 4. Icons
Use **one main family per UI**, at consistent weight and size (Compose: 24dp, stroke 1.5–2).

| Family | Iconify prefix | Style notes |
|---|---|---|
| Lucide | `lucide:` | Clean outline, 2px stroke, very complete |
| Hugeicons | `hugeicons:` | Stroke-rounded, friendly, large set |
| Solar | `solar:` | Variants by suffix: `-linear`, `-bold`, `-bold-duotone`, `-broken`, `-line-duotone` (for example `solar:home-2-bold-duotone`) |
| Phosphor | `ph:` | Weights by suffix: `-thin`, `-light`, (regular), `-bold`, `-fill`, `-duotone` (for example `ph:house-duotone`) |
| Material Symbols | `material-symbols:` | Native Android look; `-outline`, `-rounded`, `-outline-rounded` |
| Fluent UI System | `fluent:` | Microsoft, `-24-regular` / `-24-filled` |

- **SVG for the mockups:** run `node scripts/fetch_icons.js report/icons.json solar:bold,ph:fill` (any two families with a style hint).
  - It resolves 56 common UI icons per family locally, from the family's name list, with only 2 API calls per family. Everything is cached in `~/.cache/app-blueprint/icons/` (outside the plugin folder), so repeat runs are free.
  - The report kit inlines them as an SVG sprite, so the report works offline.
  - **Avoid** hammering `api.iconify.design/search`: it rate-limits (429) after about 60 calls.
  - For extra icons, pass `key=name1|name2` as the third argument.
- **3D icons and illustrations:**
  - **IconScout** connector: `search_assets` with `query`, `asset: "3d"` (or `"illustration"` / `"lottie"`) and `price: "free"` unless the user has premium. Use the preview URLs in the mockups, and call `download_asset` only for assets the user picks.
  - **Microsoft Fluent Emoji 3D** (MIT licence): `https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/<Name>/3D/<name>_3d.png`, for example `assets/Party%20popper/3D/party_popper_3d.png`. Browse at github.com/microsoft/fluentui-emoji.
- **In Compose:** convert the SVGs to `ImageVector` with the Valkyrie plugin (IntelliJ / Android Studio) or Android Studio's Vector Asset tool. For Material Symbols, use their vector drawables, or a font with the variable axes. Ship only the icons used.
