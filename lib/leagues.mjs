// Each league's path on ESPN's scoreboard feed, in the order the page shows them.
// `cups` are extra competitions its teams play in; `hours` is a typical game length.
// `skip` hides entries that aren't regular teams; `neutral` means no home side.
// `site` is the game link when ESPN has no page for the league.
const EUROPE = {
  'soccer/uefa.champions': 'Champions League',
  'soccer/uefa.europa': 'Europa League',
  'soccer/uefa.europa.conf': 'Conference League',
};
export const LEAGUES = {
  nfl:  { name: 'NFL',  path: 'football/nfl',    hours: 3.25 },
  nba:  { name: 'NBA',  path: 'basketball/nba',  hours: 2.5 },
  mlb:  { name: 'MLB',  path: 'baseball/mlb',    hours: 3 },
  nhl:  { name: 'NHL',  path: 'hockey/nhl',      hours: 2.75 },
  wnba: { name: 'WNBA', path: 'basketball/wnba', hours: 2.25 },
  mls:  { name: 'MLS',  path: 'soccer/usa.1',    hours: 2,
          cups: { 'soccer/concacaf.leagues.cup': 'Leagues Cup',
                  'soccer/concacaf.champions': 'Concacaf Champions Cup',
                  'soccer/usa.open': 'U.S. Open Cup' } },
  nwsl: { name: 'NWSL', path: 'soccer/usa.nwsl', hours: 2,
          cups: { 'soccer/usa.nwsl.cup': 'NWSL Challenge Cup' } },
  unrivaled: { name: 'Unrivaled', hours: 1.5, neutral: true }, // read by unrivaled.mjs, not from ESPN
  pwhl: { name: 'PWHL', path: 'hockey/pwhl', hours: 2.5, site: 'https://www.thepwhl.com/en/schedule' },
  tgl:  { name: 'TGL', path: 'golf/tgl', hours: 2, neutral: true },
  golf: { name: 'Golf tours', hours: 24, noun: 'tournament' }, // one calendar per tour, from tours.mjs
  gleague: { name: 'NBA G League', path: 'basketball/nba-development', hours: 2.25,
             skip: /Ignite|G League United|MEGA/ },
  // Minor league baseball, read by milb.mjs, not from ESPN. `minors` is MLB's id for the level.
  aaa:   { name: 'Triple-A Baseball', minors: 11, hours: 3 },
  aa:    { name: 'Double-A Baseball', minors: 12, hours: 3 },
  higha: { name: 'High-A Baseball', minors: 13, hours: 3 },
  a:     { name: 'Single-A Baseball', minors: 14, hours: 3 },
  nll:  { name: 'NLL', path: 'lacrosse/nll', hours: 2.5,
          skip: /^(Ottawa Black Bears|Philadelphia Wings)$/, // no games in 2026-27
          site: 'https://www.nll.com/schedule/full-schedule/' },
  pll:  { name: 'Premier Lacrosse League', path: 'lacrosse/pll', hours: 2, neutral: true,
          skip: /\((M|W)\)$|^(East|West)$|^Team /, site: 'https://premierlacrosseleague.com/schedule' },
  ufl:  { name: 'UFL', path: 'football/ufl', hours: 3 },
  epl:  { name: 'Premier League', path: 'soccer/eng.1', hours: 2,
          cups: { ...EUROPE, 'soccer/eng.fa': 'FA Cup', 'soccer/eng.league_cup': 'League Cup' } },
  wsl:  { name: 'Women’s Super League', path: 'soccer/eng.w.1', hours: 2,
          cups: { 'soccer/uefa.wchampions': 'Women’s Champions League' } },
  laliga: { name: 'La Liga', path: 'soccer/esp.1', hours: 2,
            cups: { ...EUROPE, 'soccer/esp.copa_del_rey': 'Copa del Rey' } },
  seriea: { name: 'Serie A', path: 'soccer/ita.1', hours: 2,
            cups: { ...EUROPE, 'soccer/ita.coppa_italia': 'Coppa Italia' } },
  bundesliga: { name: 'Bundesliga', path: 'soccer/ger.1', hours: 2, cups: EUROPE },
};
