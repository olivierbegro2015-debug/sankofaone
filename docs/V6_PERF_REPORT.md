# Sankofa One V6 — performance lot 1 report (14 Nov 2026, not published)

## Initial audit
| Slowness | Technical cause | Impact | Priority |
|---|---|---|---|
| Client space "/" — real visitors p75 FCP 4.5 s, LCP 7.5 s (27 visits, under the 30-visit threshold) | OneApp bundled every business module (103 KB gz chunk; 334 KB gz in total on top of the shell) | Slow opening on 3G/4G | P1 |
| Workspace read | select('*') on 4 tables, 200 history events sent on every opening (≈84 KB of the ≈118 KB payload for the largest company) | Data volume and parse time | P1 |
| Sequential start-up | session → workspace requested only after the client-space code finished downloading | Extra round trip | P2 |
| Montserrat font stylesheet (Google Fonts, blocks rendering) | Third-party CSS in the root head | FCP on every page | Open |
| Public pages /pays/xx | p75 LCP 1.1 s, FCP 2.4 s (≥76 visits) | Acceptable LCP | — |

## Changes
- src/one/OneApp.tsx, src/one/moduleLoaders.ts: 26 modules loaded on demand, one Suspense boundary under the shell, startTransition navigation, preload on navigation, idle prefetch of likely modules (skipped on data saver/2G).
- src/routes/index.tsx: session + first company read started while the code downloads (in-memory merge only).
- src/one/engine.server.ts, src/one/workspacePaging.ts: explicit columns (storage_path no longer sent), history removed from the workspace read, new paged endpoint `businesses/:id/activity/:beforeSeq` (50 per page).
- src/one/SettingsView.tsx: activity screen reads pages and offers « Charger les événements plus anciens ».
- SEO: src/lib/seo.ts + __root.tsx canonical, Organization/WebSite JSON-LD on country pages.

## Before / after (measured)
| Measure | Before | After |
|---|---|---|
| JS to display the signed-in client space (gzip) | 544 KB | 330 KB (−39 %) |
| Client-space code beyond the shell (gzip) | 334 KB | 118 KB (−65 %) |
| OneApp chunk (gzip) | 103 KB | 16 KB |
| Workspace payload, largest company | ≈118 KB | ≈31 KB (−74 %) |
Real-visitor Web Vitals after publication still to be measured (needs publication + 30 visits).

## Not changed on purpose
- Records, documents and journal are still read completely: formation status, deadlines, treasury, VAT and bankability are computed over them; capping them would silently change results. Next step: move those aggregations to SQL, then paginate.
- No new database index: tables hold under 300 rows; plans would not use them yet.

## Tests
- New: seo-canonical, workspacePaging, moduleLoaders tests. Full suite 107 files / 805 tests passing.
- Browser (signed in as the owner): home, Créer, Mes dossiers, Journal (50 → 100+ after « plus anciens »), Paramètres, Gérer, Djeli, Assistance displayed without console errors.

## Rollback
All changes are code-only (no migration). Reverting the listed files restores the previous behaviour; the old client tolerates `audit: []`.

## Deployment
Not published. Publication requires the owner's explicit validation.
