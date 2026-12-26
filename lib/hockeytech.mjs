// The AHL and ECHL aren't on ESPN's feed, so this reads HockeyTech, the service behind
// both leagues' own schedule pages. The keys are the public ones those pages use.
import { months } from './months.mjs';

const API = 'https://lscluster.hockeytech.com/feed/index.php?feed=modulekit&fmt=json&lang=en';
const SOURCES = {
  ahl: { key: 'ccb91f29d6744675', site: 'https://theahl.com/stats/schedule' },
  echl: { key: '2c2b89ea7345cae8', site: 'https://echl.com' },
};

const COLORS = {
  'Anaheim Ducks': 'fc4c02', 'Boston Bruins': '231f20', 'Buffalo Sabres': '00468b', 'Calgary Flames': 'dd1a32',
  'Carolina Hurricanes': 'e30426', 'Chicago Blackhawks': 'e31937', 'Colorado Avalanche': '860038',
  'Columbus Blue Jackets': '002d62', 'Dallas Stars': '20864c', 'Detroit Red Wings': 'e30526',
  'Edmonton Oilers': '00205b', 'Florida Panthers': 'e51937', 'Los Angeles Kings': '121212',
  'Minnesota Wild': '124734', 'Montreal Canadiens': 'c41230', 'Nashville Predators': 'fdba31',
  'New Jersey Devils': 'e30b2b', 'New York Islanders': '00529b', 'New York Rangers': '0056ae',
  'Ottawa Senators': 'dd1a32', 'Philadelphia Flyers': 'fe5823', 'Pittsburgh Penguins': '000000',
  'San Jose Sharks': '00788a', 'Seattle Kraken': '000d33', 'St. Louis Blues': '0070b9',
  'Tampa Bay Lightning': '003e7e', 'Toronto Maple Leafs': '003e7e', 'Utah Mammoth': '000000',
  'Vancouver Canucks': '003e7e', 'Vegas Golden Knights': '344043', 'Washington Capitals': 'd71830',
  'Winnipeg Jets': '002d62',
};
// The feed has no parent clubs or colors, so each team wears its NHL affiliate's colors.
// 2026-27 affiliations; a few change every summer.
// https://en.wikipedia.org/wiki/American_Hockey_League and https://en.wikipedia.org/wiki/ECHL
const PARENTS = {
  ahl: {
    'Abbotsford Canucks': 'Vancouver Canucks', 'Bakersfield Condors': 'Edmonton Oilers',
    'Belleville Senators': 'Ottawa Senators', 'Calgary Wranglers': 'Calgary Flames',
    'Charlotte Checkers': 'Florida Panthers', 'Chicago Wolves': 'Carolina Hurricanes',
    'Cleveland Monsters': 'Columbus Blue Jackets', 'Coachella Valley Firebirds': 'Seattle Kraken',
    'Colorado Eagles': 'Colorado Avalanche', 'Grand Rapids Griffins': 'Detroit Red Wings',
    'Hamilton Hammers': 'New York Islanders', 'Hartford Wolf Pack': 'New York Rangers',
    'Henderson Silver Knights': 'Vegas Golden Knights', 'Hershey Bears': 'Washington Capitals',
    'Iowa Wild': 'Minnesota Wild', 'Laval Rocket': 'Montreal Canadiens',
    'Lehigh Valley Phantoms': 'Philadelphia Flyers', 'Manitoba Moose': 'Winnipeg Jets',
    'Milwaukee Admirals': 'Nashville Predators', 'Ontario Reign': 'Los Angeles Kings',
    'Providence Bruins': 'Boston Bruins', 'Rochester Americans': 'Buffalo Sabres',
    'Rockford IceHogs': 'Chicago Blackhawks', 'San Diego Gulls': 'Anaheim Ducks',
    'San Jose Barracuda': 'San Jose Sharks', 'Springfield Thunderbirds': 'St. Louis Blues',
    'Syracuse Crunch': 'Tampa Bay Lightning', 'Texas Stars': 'Dallas Stars',
    'Toronto Marlies': 'Toronto Maple Leafs', 'Tucson Roadrunners': 'Utah Mammoth',
    'Utica Comets': 'New Jersey Devils', 'Wilkes-Barre/Scranton Penguins': 'Pittsburgh Penguins',
  },
  echl: { // the Norfolk Admirals have none
    'Adirondack Thunder': 'New Jersey Devils', 'Allen Americans': 'Ottawa Senators',
    'Atlanta Gladiators': 'Nashville Predators', 'Bloomington Bison': 'Winnipeg Jets',
    'Cincinnati Cyclones': 'Toronto Maple Leafs', 'Florida Everblades': 'Pittsburgh Penguins',
    'Fort Wayne Komets': 'Edmonton Oilers', 'Greensboro Gargoyles': 'Carolina Hurricanes',
    'Greenville Swamp Rabbits': 'Los Angeles Kings', 'Idaho Steelheads': 'Dallas Stars',
    'Indy Fuel': 'Chicago Blackhawks', 'Jacksonville Icemen': 'Minnesota Wild',
    'Kalamazoo Wings': 'Vancouver Canucks', 'Kansas City Mavericks': 'Seattle Kraken',
    'Maine Mariners': 'Boston Bruins', 'New Mexico Goatheads': 'Colorado Avalanche',
    'Orlando Solar Bears': 'Tampa Bay Lightning', 'Rapid City Rush': 'Calgary Flames',
    'Reading Royals': 'Philadelphia Flyers', 'Savannah Ghost Pirates': 'Florida Panthers',
    'South Carolina Stingrays': 'Washington Capitals', 'Tahoe Knight Monsters': 'Vegas Golden Knights',
    'Toledo Walleye': 'Detroit Red Wings', 'Trenton Ironhawks': 'New York Islanders',
    'Trois-Rivières Lions': 'Montreal Canadiens', 'Tulsa Oilers': 'Anaheim Ducks',
    'Wheeling Nailers': 'Columbus Blue Jackets', 'Wichita Thunder': 'San Jose Sharks',
    'Worcester Railers': 'St. Louis Blues',
  },
};

export const toTeam = (t, league) => {
  const parent = PARENTS[league][t.name];
  return { id: String(t.id), name: t.name, short: t.nickname || t.name, abbr: t.code || t.name,
    color: COLORS[parent] ?? '444444', parent };
};

// One HockeyTech schedule entry -> our game record.
export function toHockeyGame(g, league, label = '') {
  if (/cancel/i.test(g.game_status)) return null;
  const team = side => ({ id: String(g[`${side}_team`]), name: g[`${side}_team_name`],
    short: g[`${side}_team_nickname`] || g[`${side}_team_name`] });
  // `date_time_played` ends in Z but is really local time; this field has the true offset.
  const start = new Date(g.GameDateISO8601).toISOString();
  // Both leagues stream on FloHockey, and each game carries its event number there.
  const flo = g.flo_core_event_id;
  // After a game, the ECHL's notes hold the scorer's log. Keep only "Game 3" and "rescheduled from ...".
  const note = /^(Game \d|\*?rescheduled[^\n]{0,60})$/i.test(g.schedule_notes ?? '') ? g.schedule_notes.replace(/^\*/, '') : '';
  return {
    id: String(g.game_id), league, start,
    allDay: g.time_tbd === '1' || g.date_tbd === '1' ? g.date_played : null,
    home: team('home'), away: team('visiting'), neutral: false,
    postponed: /postponed/i.test(g.game_status), label,
    note: [note, g.if_necessary === '1' && 'If necessary'].filter(Boolean).join(' · '),
    venue: [g.venue_name, g.venue_location].filter(Boolean).join(', '),
    watch: { national: flo ? ['FloHockey'] : [], apps: [], home: [], away: [], outOfMarket: [], usual: { home: [], away: [] } },
    url: flo ? `https://www.flohockey.tv/events/${flo}` : SOURCES[league].site,
  };
}

// The seasons that overlap the calendar's months, without all-star events.
export function seasonsFor(seasons, from, to) {
  return seasons.filter(s => s.end_date >= from && s.start_date <= to && !/all-?star/i.test(s.season_name));
}

const labelFor = s => s.playoff === '1' ? 'Playoffs' : /pre-?season|exhibition/i.test(s.season_name) ? 'Preseason' : '';

export async function loadHockey(getJSON, league, now) {
  const get = async (view, part) => {
    const kit = (await getJSON(`${API}&client_code=${league}&key=${SOURCES[league].key}&view=${view}`)).SiteKit;
    if (!Array.isArray(kit?.[part])) throw new Error(`${league}: unexpected ${view} response`);
    return kit[part];
  };
  const window = months(now);
  const from = `${window[0].slice(0, 4)}-${window[0].slice(4)}-01`;
  const to = `${window.at(-1).slice(0, 4)}-${window.at(-1).slice(4)}-31`;
  const seasons = await get('seasons', 'Seasons');
  // Newest first; the latest regular season has the current teams.
  const regular = seasons.find(s => s.playoff === '0' && /regular/i.test(s.season_name));
  if (!regular) throw new Error(`${league}: no regular season listed`);
  const teams = (await get(`teamsbyseason&season_id=${regular.season_id}`, 'Teamsbyseason')).map(t => toTeam(t, league));
  if (!teams.length) throw new Error(`${league}: HockeyTech returned no teams`);
  const games = new Map();
  for (const s of seasonsFor(seasons, from, to))
    for (const entry of await get(`schedule&season_id=${s.season_id}`, 'Schedule')) {
      const g = entry.date_played >= from && entry.date_played <= to && toHockeyGame(entry, league, labelFor(s));
      if (g) games.set(g.id, g);
    }
  return { teams, games: [...games.values()].sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id)) };
}
