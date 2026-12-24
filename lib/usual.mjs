// Each team's regular local channel, used only when ESPN lists none for a game.
// Keys are ESPN team ids. Rights change every summer: after `until`, a league's
// entries are ignored. Refresh them from the source and move the date.
const PEACOCK = 'Peacock add-on';
export const USUAL = {
  nba: { // https://www.nba.com/news/local-viewing-options (2026-27)
    until: '2027-07-01',
    outOfMarket: 'NBA League Pass',
    teams: {
      1:  ['Atlanta News First', 'Peachtree TV', 'Prime Video'],
      2:  ['NBC Sports Boston', PEACOCK],
      3:  ['GCSEN', 'Pelicans+'],
      4:  ['Chicago Sports Network'],
      5:  ['DAZN'],
      6:  ['KFAA 29', 'MavsTV+'],
      7:  ['Altitude Sports', 'Altitude+', 'KTVD 20'],
      8:  ['TV 20 Detroit', 'DAZN'],
      9:  ['NBC Sports Bay Area', PEACOCK],
      10: ['Space City Home Network', 'SCHN+'],
      11: ['DAZN'],
      12: ['ClipperVision'],
      13: ['Spectrum SportsNet', 'Spectrum SportsNet+'],
      14: ['Local 10 Miami', 'Local10+ Platinum'],
      15: ['MY24 Milwaukee', 'Bucks+'],
      16: ['DAZN'],
      17: ['YES Network', 'DAZN'],
      18: ['MSG Network', 'DAZN'],
      19: ['MagicTV 27', 'DAZN'],
      20: ['NBC Sports Philadelphia', PEACOCK],
      21: ["Arizona's Family 3TV", 'Suns+'],
      22: ['Rip City Television Network', 'BlazerVision'],
      23: ['NBC Sports California', 'Kings+', PEACOCK],
      24: ['DAZN'],
      25: ['KSBI 52', 'Thunder+'],
      26: ['KJZZ 14', 'Jazz+'],
      27: ['Monumental Sports Network', 'Monumental+'],
      28: ['Sportsnet', 'TSN'],
      29: ['DAZN'],
      30: ['TV 64 Charlotte', 'DAZN'],
    },
  },
  nhl: { // https://www.nhl.com/info/watch-nhl-zipcode-blackout-lookup (teams ESPN leaves blank)
    until: '2027-07-01',
    outOfMarket: 'ESPN+',
    teams: {
      3:  ['Sportsnet West'],
      6:  ['Sportsnet West'],
      10: ['TSN2', 'RDS'],
      14: ['TSN5', 'RDS'],
      16: ['SportsNet Pittsburgh'],
      21: ['TSN4', 'Sportsnet Ontario'],
      22: ['Sportsnet Pacific'],
      28: ['TSN3'],
    },
  },
};

// Networks whose games also air on each team's local channel.
const SHARED = /^(NBA TV|NHL Network|MLB Network)$/;

export function addUsual(watch, league, homeId, awayId, start) {
  watch.usual = { home: [], away: [] };
  const u = USUAL[league];
  if (!u || start >= u.until || watch.national.some(n => !SHARED.test(n))) return watch;
  if (!watch.home.length) watch.usual.home = u.teams[homeId] ?? [];
  if (!watch.away.length) watch.usual.away = u.teams[awayId] ?? [];
  if (!watch.outOfMarket.length && !watch.national.length) watch.outOfMarket.push(u.outOfMarket);
  return watch;
}

// Leagues whose US home is known for every game, though ESPN lists no channel.
// `ifBlank` entries give way to whatever ESPN lists once it does.
// Refresh with the season, like the lists above.
export const EVERY_GAME = {
  // https://www.directv.com/insider/boston-fleet-schedule/ (and each team's own release)
  pwhl: { until: '2027-07-01', channel: 'PWHL on YouTube', playoffs: false },
  // https://www.flolacrosse.com/articles/16247951-how-to-watch-nll-flolacrosse-2026-27
  nll:  { until: '2027-07-01', channel: 'FloSports', playoffs: true },
  // https://www.sportsvideo.org/2026/07/15/usa-sports-and-bundesliga-announce-exclusive-multi-year-u-s-media-rights-agreement/
  bundesliga: { until: '2027-07-01', channel: 'USA Network or Fandango', playoffs: false, ifBlank: true },
};
export function addEveryGame(watch, league, label, start) {
  const e = EVERY_GAME[league];
  if (e && start < e.until && (!label || (label === 'Playoffs' && e.playoffs)) && !(e.ifBlank && watch.national.length))
    watch.national.push(e.channel);
  return watch;
}
