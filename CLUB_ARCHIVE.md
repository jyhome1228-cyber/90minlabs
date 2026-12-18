# MY CLUB · Four-league club archive

The existing 90MIN LABS My Team Pick workflow now supports a dedicated four-league club browser and club-history details, without changing match/standings data or the existing local favorite-team save format.

## Scope and status (2026-12-18)

- Domestic scope: Premier League (`epl`, 20 clubs), LaLiga (`laliga`, 20), Serie A (`seriea`, 20) and Bundesliga (`bundesliga`, 18).
- `data/club-heritage.json`: 78 entries; 33 have starter editorial timelines, selected notable honors, rivalry links and notable former players. The other 45 have seeded club identifiers, names, location/stadium fields when present, and reference links. They are **not** completed histories.
- Registered teams reflect this project's current `2026/27` dataset, not an independently verified league-membership roster. Validate future promotion/relegation before adding/removing clubs.
- The existing `data/team-profiles.json` remains the primary club registry; match, ranking and squad sources are unchanged.
- No automatic official-title counter has been implemented. The `honours` array contains *selected historical highlights*, not complete all-time trophy counts.
- `editorialStatus: "draft"` indicates introductory, human-authored entries requiring additional source checks; `"metadata-only"` indicates no verified extended history.
- Project-collected `overviewKo` is reused only when already present; otherwise the original team page still offers an externally loaded Wikipedia introductory fallback and reference link when available. External material may be unavailable.

## User journey

1. Open **MY CLUB** in the main navigation, which leads to `mypage.html#myTeams`.
2. Switch among EPL, LaLiga, Serie A and Bundesliga. Club names open `team.html?team=<canonical name>&league=<league ID>`.
3. Use the Add/Following button, or the club-profile MY CLUB button. Both reuse `localStorage["90minlabs.myteams.v1"]`; the existing 18-club limit and saved selections are unchanged.
4. On a club profile, see the original overview, current team/manager data when available, the new historical archive, and recent matches.
5. The archive shows a timeline, selected historical results, related clubs' profile links, notable players, and links to further references. Sections with no verified content don't show invented facts.
6. The existing calendar and browser-notification behavior still has the same limitation: local browser saves and on-page notifications. Authentication and cross-device team-follow synchronization are **not** implied.

## Data shape

```json
{
  "clubs": {
    "epl:Arsenal": {
      "id": "epl:Arsenal",
      "league": "epl",
      "name": "Arsenal",
      "displayNameKo": "아스널 FC",
      "foundedYear": 1886,
      "cityKo": "런던",
      "stadium": "Emirates Stadium",
      "overviewKo": "...",
      "timeline": [{"year":"2003/04","title":"무패 리그 우승","detail":"..."}],
      "honours": [{"competition":"잉글랜드 최상위 리그","season":"2003/04","detail":"무패 우승"}],
      "rivalries": [{"clubKey":"epl:Tottenham","derby":"북런던 더비","description":"..."}],
      "legends": ["티에리 앙리"],
      "sources": [{"label":"...","url":"https://..."}],
      "editorialStatus": "draft"
    }
  }
}
```

## Editorial policy / next expansion

1. For every club, verify foundation dates, name changes and stadium moves against club and league official archives. Use Wikidata/Wikipedia as secondary lookups, not as automatic proof.
2. Add 2–5 dated historical milestones for each of the 45 metadata-only clubs. Keep specific club names, trophy competition names, and seasons accurate. Cite source links for claims.
3. Expand with stadium changes, famous managers, distinct rivalries and all-time honors as separately reviewed datasets. Do **not** infer total trophies or managers from unverified sources.
4. Source current squads, managers and active season standings from timestamped primary sources separately from stable historical milestones.
5. Before commercial publication, audit attribution/reuse permissions for text, photos and club crests; this project's externally linked logos are not an automatic license.
6. Validate with `node --test tests/*.test.cjs`, including `tests/club-archive.test.cjs` and the original My Teams tests.

## Source starting points

- Current project registry: `data/team-profiles.json`.
- Wikimedia structured open data: https://www.wikidata.org/wiki/Wikidata:Data_access
- Wikipedia article links: provided individually in `data/club-heritage.json`.
- Official club and competition websites should be attached per reviewed historical milestone during fact-checking.
