# Sports teams calendar

Pick a team, get its games in your calendar with where to watch each one.
Covers the NFL, NBA, MLB, NHL, WNBA, MLS and NWSL (plus MLS and NWSL cup games).

Twice a day, GitHub Actions reads ESPN's schedule feed, writes one calendar file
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
