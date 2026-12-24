// Unrivaled isn't on ESPN's feed, so this reads the league's own schedule page.
// Anything unexpected throws, which keeps the last good calendars in place.
export const URL_SCHEDULE = 'https://www.unrivaled.basketball/schedule';

const NAMES = { '&#x27;': "'", '&#39;': "'", '&amp;': '&', '&quot;': '"' };
const text = s => s.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '')
  .replace(/&(#x27|#39|amp|quot);/g, m => NAMES[m]).trim();
const slug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

// The page shows times in the visitor's zone, so this depends on where the build runs.
const ZONES = { E: 'America/New_York', C: 'America/Chicago', M: 'America/Denver', P: 'America/Los_Angeles' };
// "2027-01-08", "4:00 PM", "PT" -> UTC ISO string.
export function toUTC(day, clock, zone) {
  const local = new Intl.DateTimeFormat('en-US', {
    timeZone: ZONES[zone[0]], hourCycle: 'h23',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  });
  const [, h, m, half] = clock.match(/^(\d+):(\d\d) ([AP])M$/);
  const wanted = Date.parse(`${day}T00:00:00Z`) + ((h % 12) + (half === 'P' ? 12 : 0)) * 3600e3 + m * 60e3;
  const p = Object.fromEntries(local.formatToParts(wanted).map(x => [x.type, +x.value]));
  const offset = wanted - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return new Date(wanted + offset).toISOString();
}

export function parseUnrivaled(html, now = new Date()) {
  const teams = new Map(), games = [];
  const team = name => {
    const id = slug(name);
    if (!teams.has(id)) teams.set(id, { id, name, short: name, abbr: name, color: '444444' });
    return { id, name, short: name };
  };
  const tomorrow = new Date(+now + 864e5).toISOString().slice(0, 10);
  for (const night of html.split('<article ').slice(1)) {
    const day = night.match(/<time dateTime="(\d{4}-\d\d-\d\d)"/)?.[1];
    if (!day) throw new Error('unrivaled: a game night has no date');
    const venue = text(night.match(/__venue">([\s\S]*?)<\/div>/)?.[1].replace(/<\/span><span/g, '</span>, <span') ?? '');
    const title = text(night.match(/__name">([\s\S]*?)<\/h3>/)?.[1] ?? '');
    const channels = [...new Set([...night.matchAll(/alt="([^"]+)" class="[^"]*__mark/g)].map(m => m[1]))];
    for (const block of night.split(/(?=<a [^>]*__gameLink)/).slice(1)) {
      const link = block.match(/^<a [^>]*>/)[0];
      const label = text(link.match(/aria-label="([^"]*)"/)?.[1] ?? '');
      const g = label.match(/^(.+) vs (.+), (\d+:\d\d [AP]M) ([ECMP][SD]?T)$/);
      const path = link.match(/href="(\/game\/([^"/]+))"/);
      if (!g || !path) {
        // Finished games may read differently; upcoming ones must be readable.
        if (day > tomorrow) throw new Error(`unrivaled: can't read "${label}" on ${day}`);
        continue;
      }
      const start = toUTC(day, g[3], g[4]);
      // Away from the visitor's zone, the page also gives the venue's time. They must agree.
      const there = block.match(/__venueTime">(\d+:\d\d [AP]M) ([ECMP][SD]?T)</);
      if (there && toUTC(day, there[1], there[2]) !== start) throw new Error(`unrivaled: times disagree for "${label}" on ${day}`);
      const streams = channels.filter(c => c === 'HBO Max');
      games.push({
        id: path[2], league: 'unrivaled', start, allDay: null,
        away: team(g[1]), home: team(g[2]), neutral: true, postponed: false, label: '',
        note: / is Unrivaled$/.test(title) ? `Tour stop: ${title}` : '',
        venue: / is Unrivaled$/.test(title) ? venue : [title, venue].filter(Boolean).join(', '),
        watch: {
          national: channels.filter(c => c !== 'HBO Max'), apps: streams,
          home: [], away: [], outOfMarket: [], usual: { home: [], away: [] },
        },
        url: 'https://www.unrivaled.basketball' + path[1],
      });
    }
  }
  if (!games.length) throw new Error('unrivaled: no games found on the schedule page');
  return { teams: [...teams.values()], games: games.sort((a, b) => a.start.localeCompare(b.start)) };
}

export async function loadUnrivaled(now) {
  const r = await fetch(URL_SCHEDULE, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`${URL_SCHEDULE}: HTTP ${r.status}`);
  return parseUnrivaled(await r.text(), now);
}
