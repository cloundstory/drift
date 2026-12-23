# Bangkok–Ayutthaya · existing pencil style with TMD 3 km weather

2026-10-08. User requested a visual study using the existing drawing style and TMD's native 3 km weather for Bangkok–Ayutthaya. Previous visual direction was rejected; this study awaits new feedback. No production integration or deployment.

## Data

- WRFDA Domain 2, run `2026100800` (8 Oct 07:00 Thailand time), documented 3 km spacing.
- Explicit capture from the public TMD download listing and three CSV files: U/V wind at 10 m and hourly accumulated precipitation. 4 HTTP requests, 223,018,654 CSV bytes streamed; retain only bounds 13.0–15.1 N, 99.5–101.6 E, not the full nationwide files.
- Local fixture: `tools/fixtures/tmd-bangkok-ayutthaya.json`, 5,850 native nodes, 11,396 triangles, 72 aligned hourly timestamps, approximately 6.2 MB uncompressed. These are model forecasts, not rain/wind observations at every location.
- Wind displayed in km/h after m/s conversion. Official meteogram client reports wind speed in m/s and converts to knots for presentation; saved source `tools/tmd-meteogram-client.js`.
- Gust and cloud cover were not captured. No additional gust amplification, cloud shading or weather data invented. Unknown flags preserved; rain shading comes from precipitation.
- Capture script uses saved fixture without network unless explicitly refreshed. Viewer loads only same-origin files, never calls a weather provider while animating/changing time.

Primary sources: https://hpc.tmd.go.th/about and https://hpc.tmd.go.th/download

## Drawing behavior

Default route Bangkok (13.756, 100.501) to Ayutthaya (14.353, 100.568), approximately 67 km. Existing globe coastlines, pencil strokes, paper mesh, camera composition and motion preserved. No visible grid, new illustration style, symbolic foreground diagram or enlarged fake route.

Original native grid coordinates retained: infer row/column adjacency from source order, triangulate neighboring cells, index triangles in bounded spatial bins, then barycentrically interpolate U/V and precipitation. No resampling into a fabricated latitude–longitude lattice. Outside the captured mesh returns no weather; no old-provider context blend.

Pencil wind geometry, regional rain shading/hatching/falling marks and paper glide read the same prepared sampler at the selected forecast hour. Existing A is the native wide view using TMD-derived route records; B shows the existing nearby regional composition with the full local mesh. Study position slider holds the selected forecast instant; it does not simulate 12 hours of changing weather. Night remains a lighting comparison with weather held fixed.

Default time is the capture hour (17:00 local on 8 Oct). Choose **8 Oct 14:00** for a wetter comparison and **07:00** for a dry comparison, without changing/inventing forecast values. Rain accumulations are interpreted visually, not literal raindrop counts.

## Validation

- `tools/test_tmd_study.cjs`: 421,200 original native node-hour checks, U/V conversion, triangle interpolation, hourly interpolation, spatial/time bounds, full route coverage, dry rain stays zero, missing gust/cloud flags, immutable capture. Passed.
- Existing weather/layout regressions passed (old fixtures remain for regression only).
- `TMD_THAILAND_BROWSER_QA.json`: 7 cases passed: default, dry, wet, night/reduced, original A, near arrival and fixed-width 390 px. No provider attempts or captured page errors. This is desktop browser verification, not a physical phone performance claim.
- Screenshots in `tools/tmd-bangkok-ayutthaya-{day,rain,night,mobile}.png`.

## Before production

Public download access does not establish a quota or redistribution/commercial licence. Confirm those before integration. Add scheduled/shared server cache and delivery of compressed regional subsets; do not download 223 MB per phone/letter. Need model-run discovery/freshness, retries, missing-value conventions/units and end-to-end device checks. Current fixture is dated and intentionally has no automatic refresh.
