# Sports teams calendar

Pick a team, get its games in your calendar with where to watch each one.
Covers the NFL, NBA, MLB, NHL, college football, basketball, baseball and hockey, WNBA, MLS, NWSL, Unrivaled, League One Volleyball, PWHL, TGL, NBA G League, AHL, ECHL,
minor league baseball (Triple-A down to the rookie complex leagues), the Mexican League,
winter baseball (Dominican, Mexican Pacific, Puerto Rican, Venezuelan, Australian, Arizona Fall and
Caribbean Series), summer college baseball (Cape Cod, Appalachian and MLB Draft League), NLL, Premier Lacrosse League, UFL, USL Championship,
USL League One, USL Super League, Liga MX, Premier League, EFL Championship, Women's Super League, La Liga,
Serie A, Bundesliga and Ligue 1. Also golf tours (PGA, LPGA, Champions, DP World, Korn Ferry),
auto racing (Formula 1, NASCAR's three series, IndyCar), the ATP and WTA tennis tours, and UFC. Soccer teams' calendars include the main cups they play in.

Twice a day, GitHub Actions reads ESPN's schedule feed (plus MLB's for baseball outside MLB, HockeyTech's for the AHL and ECHL, and the Unrivaled and League One Volleyball websites), writes one calendar file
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
- **League One Volleyball** isn't on ESPN either, so `lib/lovb.mjs` reads the data inside its schedule
  page. The channels are the US ones. New teams show in gray until they're added to `TEAMS` there.
- **Minor league baseball:** `lib/milb.mjs` reads MLB's schedule service, which is as
  unofficial as ESPN's. Its "usually Bally Sports Live" labels, used until MLB lists a
  game's channels, stop applying on January 1, 2028. Groups of small leagues list theirs
  under `circuits` in `lib/leagues.mjs`.
- **Golf, racing, tennis and UFC:** `lib/tours.mjs` gives each tour or series one calendar. Its "usually Golf
  Channel" labels stop applying on January 1, 2028.
- **College teams:** `lib/college.mjs` lists the schools in ESPN's top-division standings.
  For baseball that is only the bigger conferences.
- **Not covered, because ESPN's feed has no games for them:** the CFL and LIV Golf (2027).
- **AHL and ECHL:** `lib/hockeytech.mjs` reads the service behind the leagues' own schedule pages,
  which is unofficial too. Its list of NHL affiliates is for 2026-27; refresh it each fall.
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
