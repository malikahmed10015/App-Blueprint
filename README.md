# App Blueprint — Claude Code skill

Research-to-plan kit for a **new app**. It tears down competitor apps from Play/App Store links and/or uploaded APKs, plans your app and delivers **one HTML report**:
- short per-app reports: features, reviews, pain points, strengths, content/editor approach, code overview
- opportunities and the app plan
- a full screen list and flow
- real UI references
- 2–3 UI directions with every key screen mocked up
- a Kotlin + Jetpack Compose build plan

Manual only: it runs when you type `/app-blueprint`, optionally followed by Play Store links or attached `.apk` / `.xapk` / `.apks` files.

## Install
```bash
git clone https://github.com/malikahmed10015/App-Blueprint.git ~/.claude/skills/app-blueprint
```
On Windows (PowerShell):
```powershell
git clone https://github.com/malikahmed10015/App-Blueprint.git "$HOME\.claude\skills\app-blueprint"
```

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
3. **Teardown of each app.** Play data, 80+ tagged reviews, an APK scan (screens, SDKs, strings, endpoints, assets, Unity screens) and jadx in the background. Research agents handle off-store sources.
4. **Synthesis.** Feature matrix, pain-point heatmap and ranked opportunities.
5. **The plan.** Features, screen inventory, flow map, and a reference-mapping table.
6. **UI references.** Dribbble, Behance, Pinterest, Bing Images, App Store screenshots, Screensdesign, Adapty, plus Mobbin, Page Flows or Refero if you have accounts.
7. **The report.** Mockups use real icons (Lucide, Hugeicons, Solar, Phosphor, Material Symbols; Fluent Emoji 3D), and the build plan is included.

## Layout
| Path | What |
|---|---|
| `SKILL.md` | The workflow Claude follows |
| `references/` | Research sources and access rules, APK analysis, Compose build plan, report template, lessons |
| `scripts/apk_scan.js` | Dependency-free APK/XAPK scanner (no Java) |
| `scripts/fetch_icons.js` | Icon SVGs via the jsDelivr/Iconify icon sets, cached in `assets/icon-cache/` |
| `scripts/report_kit.js`, `assets/report-kit/` | Reusable HTML report builder and example |

APKs are analysed for research only. Never reuse their code, assets, templates or copy.
