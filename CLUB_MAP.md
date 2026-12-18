# 90MIN LABS · Club Map (2026/27)

Map page: [club-map.html](club-map.html) · club catalog: [data/club-map.json](data/club-map.json).

## Implemented

- 162 clubs in 8 domestic divisions: EPL (20), EFL Championship (24), LaLiga (20), Segunda División (22), Serie A (20), Serie B (20), Bundesliga (18), 2. Bundesliga (18).
- Club filter by league country (England/United Kingdom, Spain, Italy, Germany) and season division (1/2), searchable by Korean and Latin team names, cities and stadiums.
- Interactive Leaflet v1.9.4 map, marker clustering with Leaflet.markercluster, selection from map or searchable list, club crest when a verified image can be resolved, stadium/city info, shareable club URL.
- Existing `team.html` opens for the 78 first-division clubs. Second-division club detail cards stay **on the map** until individual historical profiles are built; the detail link is deliberately unavailable rather than leading to a blank page.
- `MY CLUB` follow/unfollow persists using the original 18-team local storage record `90minlabs.myteams.v1`. `mypage.html#myTeams` now allows both divisions for all 4 countries. Browsing a second-division team links back to its map detail until its history page is available.
- Existing match/standing files were not modified; 2nd-division live fixtures are not claimed when no schedule exists.

## Coordinate precision

- **20 EPL teams**: stadium-approx coordinate pair based on community CSV at https://github.com/KunAh25med/premier-league-atlass/blob/main/clubs.csv. This is third-party, *not* a certified official stadium location.
- **142 other clubs**: `city-approx` latitude/longitude representing an approximate urban/city reference location. These are not the club's stadium coordinates. Multiple clubs in one city may share a reference point and will cluster/spiderfy.
- No map marker is described as a verified stadium entrance, navigation endpoint or travel route.
- No runtime public geocoding calls are made. This prevents an accidental bulk geocoder load and keeps rendering fast.
- Country filter is by the **league system**, not always physical country. Welsh Championship sides are correctly grouped under England's league system; FC Andorra remains in Spanish division 2 while `countryCode` is `AD`.
- Canary Islands, Ceuta and Andorra have their own geographically true approximate positions. Spain's default view centers the mainland; select an island club in the sidebar to zoom to it.

## Source pointers / editorial validation

- Original 1st-division names, stadiums, and crests: [data/team-profiles.json](data/team-profiles.json) and [CLUB_ARCHIVE.md](CLUB_ARCHIVE.md).
- Championship participants: https://www.paramountplus.com/sneak-peak/how-to-watch-efl-championship/
- Championship cities and stadiums: https://sporgazeteleri.com/en/england/2026-2027/championship/
- Segunda official participants: https://rfef.es/es/competiciones/segunda-division
- Segunda cities/grounds: https://www.laligaschedule.com/blog/la-liga-2-teams-map-2026-27
- Serie B participants: https://sport.sky.it/calcio/serie-b/2026/07/22/calendario-serie-b-2026-2027-giornate-partite
- Serie B city/ground references: https://sporgazeteleri.com/en/italy/2026-2027/serie-b/
- 2. Bundesliga official club list and stadiums: https://www.bundesliga.com/en/2bundesliga/clubs

For future seasons: treat `id` (country + normalized club name) as a planned stable map identifier and `legacyKey` as the compatibility key with the current My Team Pick storage and fixture engine. Future promotions/relegations need a reviewed stable-ID migration before changing `legacyKey` so saved follows do not disappear. For team relocations, collect official stadium coordinates with verified sources before changing location precision to `stadium-verified` (not currently used). Periodically audit coordinates and venues against official club sources.

## Infrastructure and license

- Leaflet v1.9.4: https://leafletjs.com/examples-v1/quick-start/
- OpenStreetMap tiles: https://tile.openstreetmap.org/{z}/{x}/{y}.png and visible attribution on map.
- Review tile usage obligations before scaling traffic: https://operations.osmfoundation.org/policies/tiles/ (no bulk tile prefetching, visible attribution, normal browser referrer, honor caching).
- Leaflet.markercluster v1.5.3: loaded from unpkg. If it fails, the app uses Leaflet's basic layer group.
- When Leaflet or tiles fail, the club list stays accessible.

## QA

```sh
node --check assets/club-map.js
node --check assets/my-teams.js
node --test tests/club-map.test.cjs tests/site-layout.test.cjs tests/club-archive.test.cjs
node --test tests/*.test.cjs
```

The repository Quality Gate checks JavaScript syntax and regression suites. Browser visual QA, map tiles and external crest-CDN success require separate deployment/network checks.
