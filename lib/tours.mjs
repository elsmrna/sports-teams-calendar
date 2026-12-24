// Golf tours: one calendar per tour, one multi-day event per tournament.
import { whereToWatch, shortLabel } from './watch.mjs';

// `usual` is the tour's regular US channel, shown as "usually" until ESPN lists one.
// Majors and team events are left out of it because their channels differ.
// Refresh each winter: `usual` is ignored from UNTIL on.
const UNTIL = '2028-01-01';
const SPECIAL = /Chevron Championship|U\.S\. (Women's|Senior) Open|(Women's|Senior) PGA Championship|Evian|AIG Women's Open|ISPS HANDA Senior Open|\b(Crown|Team Cup|Ryder Cup)\b/;
const TOURS = [
  { id: 'pga', path: 'golf/pga', name: 'PGA Tour', color: '003865' },
  { id: 'lpga', path: 'golf/lpga', name: 'LPGA Tour', color: '0a5cab', usual: 'Golf Channel' },
  { id: 'champions', path: 'golf/champions-tour', name: 'PGA Tour Champions', color: '7a1f2b', usual: 'Golf Channel' },
  { id: 'dpworld', path: 'golf/eur', name: 'DP World Tour', color: '1f5f4a', usual: 'Golf Channel' },
];

const eastern = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' });

export function toTournament(event, tour) {
  const c = event.competitions?.[0] ?? {};
  const status = event.status?.type?.name ?? c.status?.type?.name ?? '';
  if (/CANCEL/.test(status)) return null;
  const postponed = /POSTPONED/.test(status);
  const w = whereToWatch(c, 'golf');
  // ESPN sends midnight Eastern on the first and last day.
  const allDay = eastern.format(new Date(event.date));
  const lastDay = eastern.format(new Date(event.endDate ?? event.date));
  const usual = !w.national.length && tour.usual && allDay < UNTIL && !SPECIAL.test(event.name) ? tour.usual : '';
  const where = usual ? `usually ${usual}` : shortLabel(w, 'home');
  const lines = usual ? [`Usually ${usual} (not confirmed for this event)`]
    : w.national.length ? [`National: ${w.national.join(', ')}`] : ['Channels not announced yet'];
  if (w.apps.length) lines.push(`Streaming app: ${w.apps.join(', ')}`);
  const url = event.links?.[0]?.href ?? 'https://www.espn.com/golf/schedule';
  return {
    id: String(event.id), start: new Date(event.date).toISOString(), allDay, lastDay, postponed,
    home: { id: tour.id }, away: { id: tour.id }, venue: '', url,
    text: {
      matchup: event.name, where,
      title: (postponed ? 'Postponed: ' : '') + event.name + (where && !postponed ? ` (${where})` : ''),
      description: ['WHERE TO WATCH', ...lines, 'Early and late rounds are often on different channels.', '', tour.name, url].join('\n'),
    },
  };
}

// `getMonth(path, month)` returns one month of ESPN's scoreboard.
export async function loadTours(getMonth, months) {
  const games = new Map();
  await Promise.all(TOURS.map(async tour => {
    for (const m of months) {
      const page = await getMonth(tour.path, m);
      if (!Array.isArray(page.events)) throw new Error(`${tour.name} ${m}: unexpected response`);
      for (const e of page.events) {
        const g = toTournament(e, tour);
        if (g) games.set(`${tour.id}-${g.id}`, g);
      }
    }
  }));
  return {
    teams: TOURS.map(({ id, name, color }) => ({ id, name, short: name, abbr: name, color })),
    games: [...games.values()].sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id)),
  };
}
