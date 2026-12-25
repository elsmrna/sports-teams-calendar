# Sports teams calendar

Pick a team, get its games in your calendar with where to watch each one.
Covers the NFL, NBA, MLB, NHL, WNBA, MLS, NWSL, Unrivaled, PWHL, TGL, NBA G League,
minor league baseball (Triple-A, Double-A, High-A and Single-A), NLL, Premier Lacrosse League, UFL, Premier League, Women's Super League, La Liga,
Serie A and Bundesliga, plus the PGA, LPGA, Champions and DP World golf tours. Soccer teams' calendars include the main cups they play in.

Twice a day, GitHub Actions reads ESPN's schedule feed (plus MLB's for the minor leagues, and Unrivaled's website), writes one calendar file
per team into `docs/`, and publishes `docs/` as a website. There is no server.

## Where it runs

The site is at <https://elsmrna.github.io/sports-teams-calendar/>. The schedule is in
`.github/workflows/update.yml`; to update right away, open the **Actions** tab, pick
**Update calendars** and choose **Run workflow**.

To host your own copy, push it to a public GitHub repository and set
**Settings > Pages > Source** to **GitHub Actions**.

## Keep it working

- **Local channels:** ESPN leaves some teams' local channels blank. `lib/usual.mjs`
  fills those in, marked "usually". The list is for 2026-27 and stops applying on
  July 1, 2027, so refresh it each fall.
- **Leagues with one streaming home:** ESPN lists no channels for the PWHL or NLL.
  `EVERY_GAME` in `lib/usual.mjs` fills them in, and expires on the same date.
- **Unrivaled** isn't on ESPN, so `lib/unrivaled.mjs` reads its schedule page. If the
  page is redesigned, its calendars stay as they were until that file is updated.
- **Minor league baseball:** `lib/milb.mjs` reads MLB's schedule service, which is as
  unofficial as ESPN's. Its "usually Bally Sports Live" labels, used until MLB lists a
  game's channels, stop applying on January 1, 2028.
- **Golf tours:** `lib/tours.mjs` gives each tour one calendar. Its "usually Golf
  Channel" labels stop applying on January 1, 2028.
- **Adding a league:** add it to `lib/leagues.mjs`, if ESPN lists its games and channels.
- **Streaming apps:** `lib/watch.mjs` maps channels to apps (NBC to Peacock, and so
  on). Edit it when rights move.
- **If ESPN is down:** a league that fails keeps its last good calendars, and the page
  shows its last update date once it is three days old. If every league fails, the
  run fails.
- **The feed is unofficial.** ESPN doesn't document or support it, so it could change.

## Run it yourself

Needs Node 22 or newer, and nothing else to install.

```sh
npm test
npm run build
npx serve docs
```
