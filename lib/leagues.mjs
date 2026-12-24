// Each league's path on ESPN's scoreboard feed.
// `cups` are extra competitions its teams play in; `hours` is a typical game length.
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
};
