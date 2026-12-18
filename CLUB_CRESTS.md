# Local club crests · 2026/27

90MIN LABS now includes exactly **162 individually stored SVG club crests** under `assets/club-crests/`.

- 44 England league-system clubs, 42 Spain, 40 Italy, 36 Germany.
- All 162 map entries are linked by stable `clubId` in `data/club-crest-manifest.json`, preserving the existing season and MY CLUB save IDs.
- Source artwork: [JoseArroyave/football-logos](https://github.com/JoseArroyave/football-logos), which provides the original SVG files (some contain references to football-logos.cc). The upstream repository declares an [MIT license](https://github.com/JoseArroyave/football-logos/blob/main/LICENSE); **club and competition crest trademarks remain the property of their respective owners**. This repository does not claim affiliation or sponsorship.
- Files were copied byte-for-byte from the recorded `sourcePath`, as verified against `sourceSha`. The two reserve sides Celta Fortuna and Real Sociedad B use their parent team's published club badge, with this reuse documented in the manifest.

## Performance

`assets/club-logos.js` contains a static local index of all 162 club names. The map, MY CLUB, league pages, match pages, and team details use these same-origin SVG files *before* any external logos or remote lookup endpoints.

- Known local URLs start loading immediately without waiting for the old IntersectionObserver or SportsDB/Wikipedia searches.
- The logos near the viewport use eager/high-priority image loading. Distant list rows use native browser lazy loading so the browser does not transfer all 6 MB of artwork on initial paint.
- Each SVG has a permanent local URL and benefits from normal browser caching. Failed requests retain fallback logic rather than displaying a different club's badge.
- The 162 source SVG files sum to approximately **6.0 MB uncompressed**; this is the entire catalog, **not** the initial bytes downloaded for an ordinary list view.
- Any meaningful image-load guarantee still depends on network and browser cache; some large detailed vector SVGs may take longer to decode than simple crests.

## Validation

The `tests/local-club-crests.test.cjs` suite verifies every catalog entry and local SVG, checks Git blob checksums against the original source, validates safe SVG content, verifies first-attempt local URLs without remote API calls, and checks that the key pages load the current club-logo module.

Do not rename local files or change the 162-name lookup silently. When a club changes its official crest or promotion changes season rosters, update the manifest, the local source file and the exact-name index together. Re-run `node --test tests/*.test.cjs` and validate on GitHub Pages.

For commercial production, review club crest trademark rights, upstream asset rights and attribution requirements separately.

## Lightweight UI versions (2026-12-19)

The original 162 SVG files are retained for archival quality. The user interface now prefers the separately generated 128px WebP images under `assets/club-crests-96/`, produced deterministically by `scripts/build-small-crests.py` and the workflow `.github/workflows/optimize-crests.yml`. The entire WebP set is ~1.03 MB versus ~5.98 MB for the SVG originals. The browser only requests thumbnails visible in/near the viewport; high-resolution source SVG remains the fallback on image decode or network failure. The map also shows a club badge in its pin for sufficiently close zooms.

The SVG conversion workflow runs when the source manifest/SVGs or conversion script changes, then commits the generated thumbnails. Verify the status of that workflow if a new team logo has not appeared on the published site.
