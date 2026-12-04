# Lessons (hard rules from real runs)

Add a dated line after each run where the user corrects something. These rules override the other reference files.

## Standing rules (from the user's brief, 2026-12-03)
- Ask everything in ONE question round at the start, then don't stop until the report is finished. Every question is multi-select (the user wants to tick several options; a combination means "do both").
- Reuse what is already installed (skills, Node, Java/jadx in `~/tools`, icon cache). Only ask to install what is really missing, and list it in the kickoff round.
- Always ask which design-reference accounts the user has (Mobbin, Page Flows, Refero, Screensdesign…). Use them in the built-in browser *plus* all the free sources (Google, Dribbble, Behance, App Store screenshots, Screensdesign, Adapty, Figma Community…).
- Analyse the apps one by one, deeply, and note every point (features, reviews, pain points, strengths, frustrations, opportunities).
- The report is short and on point. Each app gets a short report; the plan is concrete.
- Always include the template and studio approach (or the core engine) and a short code overview per app, to help with coding later.
- UI must come from real references (shipped apps first) so it doesn't look robotic. Load `ui-ux-pro-max`, `ui-styling` and `design` before choosing a style.
- Icons: Lucide, Hugeicons, Solar, Phosphor or Material Symbols (one family per UI). 3D icons come from IconScout and Microsoft Fluent Emoji 3D.
- With APKs uploaded, ask about keeping their flow and UI. If yes: the flow is the top priority, the whole flow is covered, ~80% structural match, a better UX, our own visual identity.
- Stack: Kotlin + Jetpack Compose.

## Run log
<!-- 2026-xx-xx · <app> · lesson -->
- 2026-12-03 · music apps (Groovepad, Beat Maker Pro, BandLab) · Play reviews need real wheel scrolls and ref-based star filters. The recipe is now in `research-sources.md`.
- 2026-12-03 · Subagents can drive the same built-in browser tab. Do your own browser work in your own tab (`tabs_create`), and brief agents to use WebSearch/WebFetch only. Now in SKILL.md step 2.
- 2026-12-03 · Unity apps hide their screens in `global-metadata.dat`. FIXED: the scanner extracts them (`unity-screens.txt`; high confidence = has a Presenter or NavArgs class).
- 2026-12-03 · The scanner listed ad-SDK activities as app screens and counted only the exact package as app code. FIXED: SDK/ad filter, plus app code families from the first 2 package segments. Tested on Groovepad: 17 real screens, 1,005 app classes (was 2). BandLab: 1,618 app classes (was 36).
- 2026-12-03 · winget Temurin can hang on a hidden UAC prompt. Use the portable Adoptium JRE zip (sha256-verified) in `~/tools`. jadx takes 20+ minutes on large apps: start it right after the kickoff with `--no-res` in the background, and never block the report on it.
- 2026-12-03 · If Python isn't installed, `ui-ux-pro-max`'s `search.py` can't run. Read its `data/*.csv` directly (SKILL.md step 6).
- 2026-12-03 · The Iconify search API rate-limits (429) after about 60 calls. FIXED: `fetch_icons.js` uses the collection list + bulk JSON (2 calls per family), local name matching, a cache in `~/.cache/app-blueprint/icons/`, and 429 backoff.
- 2026-12-03 · The report builder was hand-written per run (~600 lines). FIXED: `scripts/report_kit.js` + `assets/report-kit/` (CSS, components, themes, tables, references gallery, page shell); start from `example_build.js`.
- 2026-12-03 · Mobbin, Page Flows and Refero need a login. The kickoff now asks about accounts, and the free sources are always used.
- 2026-12-03 · Tested reference access. Dribbble and Behance search work without login in the built-in browser but block WebFetch. Pinterest shows a login wall. Google Images in the browser shows a CAPTCHA (never solve it): use Bing Images, which returns source pages incl. Behance, Dribbble and Pinterest. Google text search works via the WebSearch tool. The routing table is in research-sources.md.
- 2026-12-03 · User: never leave Pinterest out. Preflight checks the Pinterest login in the pane; if logged out, the kickoff asks the user to sign in (with a Skip option). Re-check after they sign in. The user types their own credentials; never take or type passwords.
- 2026-12-03 · User: never compromise research depth to save credits. Agents keep the session model with no tool caps; reviews 80+ per app (until no new themes); every key screen gets a mockup. Save only on mechanics: compact page reading, grep instead of printing whole files, caching, the report kit, no duplicate work.
- 2026-12-04 · Re-run on the same 3 XAPKs (v2). Results: agents with full depth read ~900 off-store reviews (v1: ~210), 48 refs (v1: 34), 29 mockups (v1: 22), official rules found (BMP timing windows, BandLab free/Pro limits, GP lesson JSON). Lessons:
  - Several ticked flow options = **separate versions**, and the user's free-text answer pairs flows with UIs. FIXED in the SKILL kickoff rules.
  - Account checks: one site per call; concrete signed-in signals; Refero/Page Flows can hang a batch.
  - Dribbble hides likes when logged out; Behance degrades to a trending feed after a 403; Screensdesign avs-pr images are blurred Pro previews; Mobbin free has no niche apps (link only). All in the access table.
  - Best new sources: Apple RSS reviews, the Zendesk help-centre API, official app help sites. Now in the agent brief.
  - Play reviews: add Newest + Newest 1★ for trends; read raw lines; 5★ are low-information.
  - jadx: list the package folders, then grep the DTO JSON keys; never grep the whole tree on Windows.
- 2026-12-04 · User: per screen, research two separate things. (1) **What to add:** the feature checklist from similar apps, competitors and the reference APK code. (2) **How it looks:** design references from **any niche** that fit our app, searched by screen type. No likes, views or ratings needed for design references; record why each one fits. When the UX comes from the APK, go straight to design references. **No emulator:** screens are read from code (layouts, strings, Unity screens, navigation, DTOs).
- 2026-12-04 · First real per-screen run (BeatApp, 18 screens, 120 checklist items, 61 design refs). Cross-niche design search (screen type + "mobile ui dark") works well for generic screens (settings, paywall, onboarding, lists, recording, learning path, results). For domain-specific screens (pads, step sequencer, XY FX) it returns false matches (fitness "step tracker", crypto "launchpad"), so use music/domain references there. Code beats old reviews for the current state: Groovepad's code has a delete confirmation that 2019 reviews said was missing.
