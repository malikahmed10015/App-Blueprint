# App Blueprint — Claude Code plugin

Research-to-plan kit for a **new app**. It tears down competitor apps from Play/App Store links and/or uploaded APKs, plans your app and delivers **one HTML report**:
- short per-app reports: features, reviews, pain points, strengths, content/editor approach, code overview
- opportunities and the app plan
- a full screen list and flow
- real UI references
- 1–3 UI directions (one per UI option you pick), with every key screen mocked up
- a Kotlin + Jetpack Compose build plan

Manual only: it runs when you type `/app-blueprint`, optionally followed by Play Store links or attached `.apk` / `.xapk` / `.apks` files.

## Install
**As a plugin (recommended):**
```
/plugin install app-blueprint --marketplace malikahmed10015/App-Blueprint
```
or from a terminal:
```bash
claude plugin marketplace add malikahmed10015/App-Blueprint
claude plugin install app-blueprint@app-blueprint
```
Update later with `claude plugin marketplace update app-blueprint`.

**claude.ai "My Uploads":** zip the `plugins/app-blueprint/` folder (with `.claude-plugin/` and `skills/` at the top of the zip) and upload it as a plugin. To update, **delete the old upload first**: claude.ai keeps both copies and syncs both to Claude Code, so `/app-blueprint` may load the old one.

**Requirements:**
- Node.js 18+ (for the scripts).
- Optional, offered at the start of each run if missing: Java + jadx (for deep APK decompiling), and the design skills `ui-ux-pro-max`, `ui-styling` and `design`.

## What a run does
1. **Preflight.** Reuses installed tools and skills, and checks the Pinterest login in Claude's browser pane.
2. **One multi-select question round:**
   - keep the APK flow;
   - which UI directions (match the APK and/or your own);
   - which reference APKs;
   - what to install;
   - Pinterest sign-in (or skip) and other design-site accounts.
3. **Teardown of each app.** Play data, tagged reviews, an APK scan (screens, SDKs, strings, endpoints, assets, Unity screens, bundled content) and jadx in the background. The real bundled content (packs, catalogues, templates, lessons) is opened and its formats recorded. Parallel research agents dig through off-store sources at full strength.
4. **Synthesis.** Feature matrix, pain-point heatmap and ranked opportunities.
5. **The plan.** Features, screen inventory, flow map, and a reference-mapping table.
6. **UI references.** Dribbble, Behance, Pinterest, Bing Images, App Store screenshots, Screensdesign, Adapty, plus Mobbin, Page Flows or Refero if you have accounts.
7. **The report.** Mockups use real icons (Lucide, Hugeicons, Solar, Phosphor, Material Symbols; 3D from Fluent Emoji 3D or IconScout), and the build plan is included, with a capability check (every feature has what it needs to be built). A consistency pass makes every section agree before the report is sent.

**Deep research, no wasted credits:** research depth is never cut (full-strength parallel agents, 80+ reviews per app, every key screen mocked up). Savings come only from mechanics:
- compact page extraction instead of reading via screenshots;
- grep instead of printing whole files;
- a reusable report kit;
- icons cached in `~/.cache/app-blueprint/icons` (a repeat fetch takes ~0.1 s);
- a ~95-token always-on footprint.

## Layout
| Path | What |
|---|---|
| `.claude-plugin/marketplace.json` | Marketplace listing this plugin |
| `plugins/app-blueprint/.claude-plugin/plugin.json` | Plugin manifest |
| `plugins/app-blueprint/skills/app-blueprint/SKILL.md` | The workflow Claude follows |
| `…/references/` | Research sources and access rules, APK analysis, Compose build plan, report template, lessons |
| `…/scripts/apk_scan.js` | Dependency-free APK/XAPK scanner (no Java) |
| `…/scripts/fetch_icons.js` | Icon SVGs from the jsDelivr/Iconify icon sets, cached |
| `…/scripts/report_kit.js`, `…/assets/report-kit/` | Reusable HTML report builder and example |

APKs are analysed for research only. Never reuse their code, assets, templates or copy.
