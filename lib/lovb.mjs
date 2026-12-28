// League One Volleyball isn't on ESPN's feed, so this reads the league's own schedule page.
// The page carries its data as JSON. Anything unexpected throws, which keeps the last good calendars.
import { APP_FOR } from './watch.mjs';

const SITE = 'https://www.lovb.com';
export const LOVB_SCHEDULE = `${SITE}/schedule`; // redirects to the current season

// Keyed by the city the page uses. A new team works without an entry, but in gray.
const TEAMS = {
  'Atlanta': { color: 'ff50b9' }, 'Austin': { color: '866dff' }, 'Houston': { color: '3281f7' },
  'Los Angeles': { name: 'Los Angeles Orbit', color: 'ff7f41' }, 'Madison': { color: '00ddfb' },
  'Miami': { color: '70d8c1' }, 'Minnesota': { color: 'b665d6' }, 'Nebraska': { color: '00ec6d' },
  'Salt Lake': { color: 'fff500' }, 'San Francisco': { name: 'San Francisco Signal', color: 'ed2637' },
};
const CHANNELS = { 'Yahoo! Sports': 'Yahoo Sports Network' };

const toTeam = city => {
  const name = TEAMS[city]?.name ?? `LOVB ${city}`;
  return { id: city.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, short: name, abbr: name, color: TEAMS[city]?.color ?? '444444' };
};
// The page writes missing values as "$undefined".
const value = v => (v === '$undefined' ? undefined : v ?? undefined);

// The JSON objects in `text` that begin at each match of `pattern`.
function objectsAt(text, pattern) {
  return [...text.matchAll(pattern)].map(({ index }) => {
    let depth = 0;
    for (const t of text.slice(index).matchAll(/"(?:[^"\\]|\\.)*"|[{}]/g)) {
      if (t[0] === '{') depth++;
      else if (t[0] === '}' && !--depth) return JSON.parse(text.slice(index, index + t.index + 1));
    }
    throw new Error('lovb: a match is cut off');
  });
}

function whereInUS(g) {
  const labels = (rules, type) => rules.filter(r => type.test(r.type) && r.countryCodes?.includes('US'))
    .flatMap(r => r.watchPlatforms.map(p => p.label));
  // In the US a match is live only on the partner's channel, and on YouTube later. "vod" is the replay.
  const live = labels(value(g.restrictions) ?? [], /^stream$/);
  const found = live.length ? live : (value(g.watch_platforms) ?? []).map(p => p.label);
  const national = [...new Set(found.map(c => CHANNELS[c] ?? c))];
  const apps = [...new Set(national.map(c => APP_FOR[c]).filter(Boolean))];
  return { national, apps, home: [], away: [], outOfMarket: [], usual: { home: [], away: [] } };
}

export function parseLovb(html) {
  const data = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)].map(m => JSON.parse(m[1])).join('');
  const teams = new Map(), games = new Map();
  for (const g of objectsAt(data, /\{"id":"[^"]*","game_id":/g)) {
    if (g.game_type === 'allStar' || /cancel/i.test(g.game_status)) continue;
    const regular = g.game_type === 'regular';
    const [home, away] = [g.host, g.guest].map(t => value(value(t)?.name));
    if (!regular && !(home && away)) continue; // a playoff match whose teams aren't known yet
    const start = new Date(g.startDate);
    const day = g.gameSlug?.match(/^(\d\d)(\d\d)(\d\d)-/);
    if (!home || !away || isNaN(start) || !day) throw new Error(`lovb: can't read match ${g.game_id}`);
    const [h, a] = [home, away].map(toTeam);
    for (const t of [h, a]) teams.set(t.id, t);
    const page = value(g.gamePageSlug);
    games.set(g.game_id, {
      id: String(g.game_id), league: 'lovb', start: start.toISOString(),
      allDay: g.display_time ? null : `20${day[1]}-${day[2]}-${day[3]}`,
      home: { id: h.id, name: h.name, short: h.short }, away: { id: a.id, name: a.name, short: a.short },
      neutral: false, postponed: /postpone/i.test(g.game_status), label: regular ? '' : 'Playoffs',
      note: value(g.special_event_description) ?? '',
      venue: [value(g.venue?.name), value(g.venue?.city)].filter(Boolean).join(', '),
      watch: whereInUS(g),
      url: page ? `${SITE}/20${day[2] >= '09' ? +day[1] + 1 : day[1]}/schedule/${page}` : LOVB_SCHEDULE,
    });
  }
  if (!games.size) throw new Error('lovb: no matches found on the schedule page');
  return { teams: [...teams.values()], games: [...games.values()].sort((a, b) => a.start.localeCompare(b.start)) };
}

export async function loadLovb() {
  const r = await fetch(LOVB_SCHEDULE, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`${LOVB_SCHEDULE}: HTTP ${r.status}`);
  return parseLovb(await r.text());
}
