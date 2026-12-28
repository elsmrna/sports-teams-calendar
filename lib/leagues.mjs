// Each league's path on ESPN's scoreboard feed, in the order the page shows them.
// `cups` are extra competitions its teams play in; `hours` is a typical game length.
// `skip` hides entries that aren't regular teams; `neutral` means no home side.
// `site` is the game link when ESPN has no page for the league.
const EUROPE = {
  'soccer/uefa.champions': 'Champions League',
  'soccer/uefa.europa': 'Europa League',
  'soccer/uefa.europa.conf': 'Conference League',
};
// `college` leagues are too big for ESPN's monthly pages, so they're read day by day during
// `season` (months of the year) unless `monthly`. `group` is ESPN's id for the top division.
// The teams are those in ESPN's standings; `sport` goes in the calendar's name.
export const LEAGUES = {
  nfl:  { name: 'NFL',  path: 'football/nfl',    hours: 3.25 },
  nba:  { name: 'NBA',  path: 'basketball/nba',  hours: 2.5 },
  mlb:  { name: 'MLB',  path: 'baseball/mlb',    hours: 3 },
  nhl:  { name: 'NHL',  path: 'hockey/nhl',      hours: 2.75 },
  ncaaf: { name: 'College football', path: 'football/college-football', hours: 3.5,
           college: { sport: 'football', group: 80, season: [8, 9, 10, 11, 12, 1] } },
  ncaam: { name: 'Men’s college basketball', path: 'basketball/mens-college-basketball', hours: 2.25,
           college: { sport: 'men’s basketball', group: 50, season: [11, 12, 1, 2, 3, 4] } },
  ncaaw: { name: 'Women’s college basketball', path: 'basketball/womens-college-basketball', hours: 2.25,
           college: { sport: 'women’s basketball', group: 50, season: [11, 12, 1, 2, 3, 4] } },
  wnba: { name: 'WNBA', path: 'basketball/wnba', hours: 2.25 },
  mls:  { name: 'MLS',  path: 'soccer/usa.1',    hours: 2,
          cups: { 'soccer/concacaf.leagues.cup': 'Leagues Cup',
                  'soccer/concacaf.champions': 'Concacaf Champions Cup',
                  'soccer/usa.open': 'U.S. Open Cup' } },
  nwsl: { name: 'NWSL', path: 'soccer/usa.nwsl', hours: 2,
          cups: { 'soccer/usa.nwsl.cup': 'NWSL Challenge Cup' } },
  unrivaled: { name: 'Unrivaled', hours: 1.5, neutral: true }, // read by unrivaled.mjs, not from ESPN
  lovb: { name: 'League One Volleyball (LOVB)', hours: 2.25, noun: 'match' }, // read by lovb.mjs, not from ESPN
  pwhl: { name: 'PWHL', path: 'hockey/pwhl', hours: 2.5, site: 'https://www.thepwhl.com/en/schedule' },
  tgl:  { name: 'TGL', path: 'golf/tgl', hours: 2, neutral: true },
  golf: { name: 'Golf tours', hours: 24, noun: 'tournament' }, // one calendar per tour, from tours.mjs
  racing: { name: 'Auto racing', hours: 3, noun: 'race' }, // one calendar per series, from tours.mjs
  tennis: { name: 'Tennis tours', hours: 24, noun: 'tournament' }, // likewise
  ufc:  { name: 'UFC', hours: 6, noun: 'event' }, // likewise
  gleague: { name: 'NBA G League', path: 'basketball/nba-development', hours: 2.25,
             skip: /Ignite|G League United|MEGA/ },
  // Minor league baseball, read by milb.mjs, not from ESPN. `minors` is MLB's id for the level.
  aaa:   { name: 'Triple-A Baseball', minors: 11, hours: 3 },
  aa:    { name: 'Double-A Baseball', minors: 12, hours: 3 },
  higha: { name: 'High-A Baseball', minors: 13, hours: 3 },
  a:     { name: 'Single-A Baseball', minors: 14, hours: 3 },
  // Baseball groups made of several leagues. `circuits` picks them by MLB's league id.
  rookie: { name: 'Rookie Baseball', minors: 16, hours: 3,
            circuits: { 121: 'Arizona Complex League', 124: 'Florida Complex League' } },
  lmb:    { name: 'Mexican League Baseball', minors: 23, hours: 3, circuits: { 125: 'Mexican League' } },
  winter: { name: 'Winter Baseball', minors: 17, hours: 3,
            circuits: { 131: 'Dominican Winter League', 132: 'Mexican Pacific League', 133: 'Puerto Rican Winter League',
                        135: 'Venezuelan Winter League', 595: 'Australian Baseball League',
                        119: 'Arizona Fall League', 162: 'Caribbean Series' } },
  summer: { name: 'Summer College Baseball', minors: 22, hours: 3,
            circuits: { 565: 'Cape Cod Baseball League', 120: 'Appalachian League', 5536: 'MLB Draft League' },
            skip: /^(Canada|Mexico)$/ }, // visiting sides that play a few Draft League games
  // Minor league hockey, read by hockeytech.mjs, not from ESPN.
  ahl:  { name: 'AHL', hours: 2.5, hockeytech: true },
  echl: { name: 'ECHL', hours: 2.5, hockeytech: true },
  ncaabase: { name: 'College baseball', path: 'baseball/college-baseball', hours: 3,
              college: { sport: 'baseball', season: [2, 3, 4, 5, 6] },
              site: 'https://www.espn.com/college-baseball/scoreboard' },
  ncaamh: { name: 'Men’s college hockey', path: 'hockey/mens-college-hockey', hours: 2.5,
            college: { sport: 'men’s hockey', monthly: true },
            site: 'https://www.espn.com/mens-college-hockey/scoreboard' },
  ncaawh: { name: 'Women’s college hockey', path: 'hockey/womens-college-hockey', hours: 2.5,
            college: { sport: 'women’s hockey', monthly: true },
            site: 'https://www.espn.com/womens-college-hockey/scoreboard' },
  nll:  { name: 'NLL', path: 'lacrosse/nll', hours: 2.5,
          skip: /^(Ottawa Black Bears|Philadelphia Wings)$/, // no games in 2026-27
          site: 'https://www.nll.com/schedule/full-schedule/' },
  pll:  { name: 'Premier Lacrosse League', path: 'lacrosse/pll', hours: 2, neutral: true,
          skip: /\((M|W)\)$|^(East|West)$|^Team /, site: 'https://premierlacrosseleague.com/schedule' },
  ufl:  { name: 'UFL', path: 'football/ufl', hours: 3 },
  uslc: { name: 'USL Championship', path: 'soccer/usa.usl.1', hours: 2,
          cups: { 'soccer/usa.open': 'U.S. Open Cup', 'soccer/usa.usl.l1.cup': 'USL Cup' } },
  usl1: { name: 'USL League One', path: 'soccer/usa.usl.l1', hours: 2,
          cups: { 'soccer/usa.open': 'U.S. Open Cup', 'soccer/usa.usl.l1.cup': 'USL Cup' } },
  uslw: { name: 'USL Super League', path: 'soccer/usa.w.usl.1', hours: 2 },
  ligamx: { name: 'Liga MX', path: 'soccer/mex.1', hours: 2,
            cups: { 'soccer/concacaf.leagues.cup': 'Leagues Cup',
                    'soccer/concacaf.champions': 'Concacaf Champions Cup' } },
  epl:  { name: 'Premier League', path: 'soccer/eng.1', hours: 2,
          cups: { ...EUROPE, 'soccer/eng.fa': 'FA Cup', 'soccer/eng.league_cup': 'League Cup' } },
  championship: { name: 'EFL Championship', path: 'soccer/eng.2', hours: 2,
                  cups: { 'soccer/eng.fa': 'FA Cup', 'soccer/eng.league_cup': 'League Cup' } },
  wsl:  { name: 'Women’s Super League', path: 'soccer/eng.w.1', hours: 2,
          cups: { 'soccer/uefa.wchampions': 'Women’s Champions League' } },
  laliga: { name: 'La Liga', path: 'soccer/esp.1', hours: 2,
            cups: { ...EUROPE, 'soccer/esp.copa_del_rey': 'Copa del Rey' } },
  seriea: { name: 'Serie A', path: 'soccer/ita.1', hours: 2,
            cups: { ...EUROPE, 'soccer/ita.coppa_italia': 'Coppa Italia' } },
  bundesliga: { name: 'Bundesliga', path: 'soccer/ger.1', hours: 2, cups: EUROPE },
  ligue1: { name: 'Ligue 1', path: 'soccer/fra.1', hours: 2,
            cups: { ...EUROPE, 'soccer/fra.coupe_de_france': 'Coupe de France' } },
};
