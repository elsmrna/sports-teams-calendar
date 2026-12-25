// Minor league baseball isn't on ESPN's feed, so this reads MLB's own schedule
// service, which also covers rookie, Mexican, winter and summer college leagues.
import { LEAGUES } from './leagues.mjs';

const API = 'https://statsapi.mlb.com/api/v1/';
const eastern = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' });

// Only what the calendars use; the full reply is about seven times larger.
const FIELDS = 'dates,games,gamePk,gameType,gameDate,officialDate,status,detailedState,startTimeTBD,'
  + 'teams,home,away,team,id,name,venue,location,city,stateAbbrev,broadcasts,type,homeAway,gameNumber,doubleHeader';

// Every 2026 game at the four full-season levels streamed free here. MLB lists channels closer to the season, so
// until then this shows as "usually". Ignored from `until` on; refresh each winter.
// https://www.milb.com/wisconsin/fans/how-to-watch
const USUAL = { until: '2028-01-01', channel: 'Bally Sports Live' };
const EVERYWHERE = /^(Bally Sports Live|MiLB\.TV|MLB\.TV|MLB Network|AWRE TV)$/;
const NAMES = { MLBN: 'MLB Network' };
const NOT_A_CHANNEL = /^Pixellot$/; // the camera system some ballparks use

function channels(g, usual) {
  const w = { national: [], apps: [], home: [], away: [], outOfMarket: [], usual: { home: [], away: [] } };
  for (const b of g.broadcasts ?? []) {
    if (b.type !== 'TV' || NOT_A_CHANNEL.test(b.name)) continue;
    const name = NAMES[b.name] ?? b.name;
    const list = EVERYWHERE.test(name) ? w.national : w[b.homeAway] ?? w.national;
    if (!list.includes(name)) list.push(name);
  }
  if (usual && ![w.national, w.home, w.away].some(l => l.length))
    w.usual = { home: [USUAL.channel], away: [USUAL.channel] };
  return w;
}

// MLB lists no team colors, so each team wears its parent club's.
const PARENT_COLORS = {
  'Arizona Diamondbacks': 'aa182c', 'Athletics': '003831', 'Atlanta Braves': '0c2340',
  'Baltimore Orioles': 'df4601', 'Boston Red Sox': '0d2b56', 'Chicago Cubs': '0e3386',
  'Chicago White Sox': '000000', 'Cincinnati Reds': 'c6011f', 'Cleveland Guardians': '002b5c',
  'Colorado Rockies': '33006f', 'Detroit Tigers': '0a2240', 'Houston Astros': '002d62',
  'Kansas City Royals': '004687', 'Los Angeles Angels': 'ba0021', 'Los Angeles Dodgers': '005a9c',
  'Miami Marlins': '00a3e0', 'Milwaukee Brewers': '13294b', 'Minnesota Twins': '031f40',
  'New York Mets': '002d72', 'New York Yankees': '132448', 'Philadelphia Phillies': 'e81828',
  'Pittsburgh Pirates': '000000', 'San Diego Padres': '2f241d', 'San Francisco Giants': '000000',
  'Seattle Mariners': '005c5c', 'St. Louis Cardinals': 'be0a14', 'Tampa Bay Rays': '092c5c',
  'Texas Rangers': '003278', 'Toronto Blue Jays': '134a8e', 'Washington Nationals': 'ab0003',
};

// gameType codes that aren't the regular season.
const LABELS = { S: 'Preseason', E: 'Exhibition', A: 'All-Star Game',
  F: 'Playoffs', D: 'Playoffs', L: 'Playoffs', W: 'Playoffs', P: 'Playoffs', C: 'Playoffs' };

export const toTeam = (t, circuits) => ({
  circuit: circuits?.[t.league?.id],
  id: String(t.id), name: t.name, short: t.teamName || t.name, abbr: t.abbreviation || t.name,
  color: PARENT_COLORS[t.parentOrgName] ?? '444444',
  // Clubs outside the affiliated minors are listed under the commissioner's office.
  parent: PARENT_COLORS[t.parentOrgName] ? t.parentOrgName : undefined,
});

// One MLB schedule entry -> our game record. `teams` is a Map of id -> team.
export function toMinorGame(g, league, teams) {
  const status = g.status?.detailedState ?? '';
  if (/^Cancell?ed/.test(status)) return null;
  const team = side => {
    const { id, name } = g.teams[side].team;
    return { id: String(id), name, short: teams.get(String(id))?.short ?? name };
  };
  const start = new Date(g.gameDate).toISOString();
  const { city, stateAbbrev } = g.venue?.location ?? {};
  const label = LABELS[g.gameType] ?? '';
  return {
    id: String(g.gamePk), league, start,
    // With no confirmed time, only the official date is meaningful.
    allDay: g.status?.startTimeTBD ? g.officialDate ?? eastern.format(new Date(g.gameDate)) : null,
    home: team('home'), away: team('away'), neutral: false,
    postponed: /^Postponed/.test(status), label,
    note: [(teams.get(String(g.teams.home.team.id)) ?? teams.get(String(g.teams.away.team.id)))?.circuit,
      g.doubleHeader && g.doubleHeader !== 'N' && `Doubleheader, game ${g.gameNumber}`].filter(Boolean).join(' · '),
    venue: [g.venue?.name, city, stateAbbrev].filter(Boolean).join(', '),
    watch: channels(g, !LEAGUES[league].circuits && (!label || label === 'Playoffs') && start < USUAL.until),
    url: `https://www.milb.com/gameday/${g.gamePk}`,
  };
}

export function parseMinors(teamList, schedule, league) {
  const { circuits, skip } = LEAGUES[league];
  const teams = new Map((teamList.teams ?? []).filter(t => t.active !== false && !skip?.test(t.name))
    .map(t => [String(t.id), toTeam(t, circuits)]));
  if (!teams.size) throw new Error(`${league}: MLB returned no teams`);
  if (!Array.isArray(schedule.dates)) throw new Error(`${league}: unexpected schedule response`);
  const games = new Map();
  for (const entry of schedule.dates.flatMap(d => d.games)) {
    const g = toMinorGame(entry, league, teams);
    if (!g || !(teams.has(g.home.id) || teams.has(g.away.id))) continue;
    // A rescheduled game is listed on both dates under one id. Keep the live one.
    if (!games.has(g.id) || games.get(g.id).postponed) games.set(g.id, g);
  }
  return {
    teams: [...teams.values()],
    games: [...games.values()].sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id)),
  };
}

// `months` is a sorted list of YYYYMM; the schedule covers the first through the last.
export async function loadMinors(getJSON, league, months) {
  const { minors: sportId, circuits } = LEAGUES[league];
  const only = param => (circuits ? `&${param}=${Object.keys(circuits)}` : '');
  const day = (ym, offset, d) => new Date(Date.UTC(+ym.slice(0, 4), ym.slice(4) - 1 + offset, d)).toISOString().slice(0, 10);
  const from = day(months[0], 0, 1), to = day(months.at(-1), 1, 0);
  const [teams, schedule] = await Promise.all([
    getJSON(`${API}teams?sportId=${sportId}&activeStatus=Y${only('leagueIds')}`),
    getJSON(`${API}schedule?sportId=${sportId}${only('leagueId')}&startDate=${from}&endDate=${to}&hydrate=venue(location),broadcasts&fields=${FIELDS}`),
  ]);
  return parseMinors(teams, schedule, league);
}
