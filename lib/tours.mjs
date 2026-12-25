// Sports followed by tour or series rather than by team, one calendar each. Golf and tennis
// tournaments are multi-day events; races and UFC cards have a start time.
import { whereToWatch, shortLabel } from './watch.mjs';

// `usual` is the tour's regular US channel, shown as "usually" until ESPN lists one.
// Majors and team events are left out of it because their channels differ.
// Refresh each winter: `usual` is ignored from UNTIL on.
const UNTIL = '2028-01-01';
const SPECIAL = /Chevron Championship|U\.S\. (Women's|Senior) Open|(Women's|Senior) PGA Championship|Evian|AIG Women's Open|ISPS HANDA Senior Open|\b(Crown|Team Cup|Ryder Cup)\b/;
export const TOURS = { golf: [
  { id: 'pga', path: 'golf/pga', name: 'PGA Tour', color: '003865' },
  { id: 'lpga', path: 'golf/lpga', name: 'LPGA Tour', color: '0a5cab', usual: 'Golf Channel' },
  { id: 'champions', path: 'golf/champions-tour', name: 'PGA Tour Champions', color: '7a1f2b', usual: 'Golf Channel' },
  { id: 'dpworld', path: 'golf/eur', name: 'DP World Tour', color: '1f5f4a', usual: 'Golf Channel' },
  { id: 'kornferry', path: 'golf/ntw', name: 'Korn Ferry Tour', color: '2b2f36' },
], racing: [
  { id: 'f1', path: 'racing/f1', name: 'Formula 1', color: 'e10600', timed: true, site: 'https://www.espn.com/f1/schedule' },
  { id: 'nascar', path: 'racing/nascar-premier', name: 'NASCAR Cup Series', color: 'ffd659', timed: true, site: 'https://www.espn.com/racing/schedule' },
  { id: 'oreilly', path: 'racing/nascar-secondary', name: 'NASCAR O’Reilly Auto Parts Series', color: '00843d', timed: true, site: 'https://www.espn.com/racing/schedule/_/series/xfinity' },
  { id: 'trucks', path: 'racing/nascar-truck', name: 'NASCAR Truck Series', color: 'b5121b', timed: true, site: 'https://www.espn.com/racing/schedule/_/series/camping' },
  { id: 'indycar', path: 'racing/irl', name: 'IndyCar Series', color: '0086bf', timed: true, site: 'https://www.espn.com/racing/schedule/_/series/indycar' },
], tennis: [
  { id: 'atp', path: 'tennis/atp', name: 'ATP Tour', color: '002865', site: 'https://www.espn.com/tennis/schedule' },
  { id: 'wta', path: 'tennis/wta', name: 'WTA Tour', color: '4b0082', site: 'https://www.espn.com/tennis/schedule/_/type/wta' },
], ufc: [
  { id: 'ufc', path: 'mma/ufc', name: 'UFC', color: 'd20a0a', timed: true, card: true, site: 'https://www.espn.com/mma/schedule/_/league/ufc' },
] };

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
  const url = event.links?.[0]?.href ?? tour.site ?? 'https://www.espn.com/golf/schedule';
  return {
    id: String(event.id), start: new Date(event.date).toISOString(), allDay, lastDay, postponed,
    home: { id: tour.id }, away: { id: tour.id }, venue: '', url,
    text: {
      matchup: event.name, where,
      title: (postponed ? 'Postponed: ' : '') + event.name + (where && !postponed ? ` (${where})` : ''),
      description: ['WHERE TO WATCH', ...lines, ...(tour.path?.startsWith('golf/') ? ['Early and late rounds are often on different channels.'] : []), '', tour.name, url].join('\n'),
    },
  };
}

const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' });

// Races and fight cards. Formula 1 lists every session; only the race and the sprint are kept.
export function toTimedEvents(event, tour) {
  const all = event.competitions ?? [];
  const sessions = all.filter(c => /^(Race|SR)$/.test(c.type?.abbreviation ?? ''));
  return (sessions.length ? sessions : all.slice(0, 1)).flatMap(c => {
    const status = c.status?.type?.name ?? event.status?.type?.name ?? '';
    if (/CANCEL/.test(status)) return [];
    const sprint = c.type?.abbreviation === 'SR';
    const postponed = /POSTPONED/.test(status);
    const start = new Date(tour.card ? event.date : c.date ?? event.date).toISOString();
    // Without a session list, midnight Eastern means ESPN has no time yet.
    const open = c.timeValid === false || (!sessions.length && /^(00|24):00$/.test(clock.format(new Date(start))));
    const w = whereToWatch(c, tour.id);
    const where = shortLabel(w, 'home');
    const lines = [w.national.length ? `National: ${w.national.join(', ')}` : 'Channels not announced yet'];
    if (w.apps.length) lines.push(`Streaming app: ${w.apps.join(', ')}`);
    const main = tour.card ? (Math.max(...all.map(x => Date.parse(x.date))) - Date.parse(start)) / 3600e3 : 0;
    if (main > 0) lines.push(`The main card starts about ${main} hour${main === 1 ? '' : 's'} after the first fights.`);
    if (open) lines.push('', 'Start time not set yet');
    const name = event.name + (sprint ? ': Sprint' : '');
    const link = event.links?.[0]?.href ?? '';
    const url = link.startsWith('https://www.espn.com/') ? link : tour.site; // some are ticket sellers
    const v = c.venue ?? event.circuit;
    return [{
      id: event.id + (sprint ? '-sprint' : ''), start, allDay: open ? eastern.format(new Date(start)) : null, postponed,
      home: { id: tour.id }, away: { id: tour.id }, url,
      venue: [v?.fullName, v?.address?.city, v?.address?.state ?? v?.address?.country].filter(Boolean).join(', '),
      text: {
        matchup: name, where,
        title: (postponed ? 'Postponed: ' : '') + name + (where && !postponed ? ` (${where})` : ''),
        description: ['WHERE TO WATCH', ...lines, '', tour.name, url].join('\n'),
      },
    }];
  });
}

// `getMonth(path, month)` returns one month of ESPN's scoreboard.
export async function loadTours(key, getMonth, months) {
  const games = new Map();
  await Promise.all(TOURS[key].map(async tour => {
    for (const m of months) {
      const page = await getMonth(tour.path, m);
      if (!Array.isArray(page.events)) throw new Error(`${tour.name} ${m}: unexpected response`);
      for (const e of page.events) {
        for (const g of tour.timed ? toTimedEvents(e, tour) : [toTournament(e, tour)].filter(Boolean)) games.set(`${tour.id}-${g.id}`, g);
      }
    }
  }));
  return {
    teams: TOURS[key].map(({ id, name, color }) => ({ id, name, short: name, abbr: name, color })),
    games: [...games.values()].sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id)),
  };
}
