import { whereToWatch, shortLabel } from './watch.mjs';
import { addUsual, addEveryGame } from './usual.mjs';
import { LEAGUES } from './leagues.mjs';

const easternDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' });

// One ESPN event -> our game record. Returns null for games not worth showing.
export function toGame(event, league, cupName) {
  const c = event.competitions?.[0];
  const home = c?.competitors?.find(t => t.homeAway === 'home');
  const away = c?.competitors?.find(t => t.homeAway === 'away');
  const status = c?.status?.type?.name ?? '';
  if (!home || !away || /CANCEL/.test(status)) return null;
  const team = t => ({
    id: String(t.team.id),
    name: t.team.displayName,
    short: (t.team.shortDisplayName || t.team.displayName).trim(),
  });
  const v = c.venue;
  const label = cupName ?? ({ 'preseason': 'Preseason', 'post-season': LEAGUES[league]?.college ? 'Postseason' : 'Playoffs' }[event.season?.slug]
    ?? (/playoff/.test(event.season?.slug ?? '') ? 'Playoffs' : ''));
  const start = new Date(event.date).toISOString();
  const watch = whereToWatch(c, league);
  // Playoff and preseason channels don't follow the usual pattern.
  addUsual(watch, label ? null : league, home.team.id, away.team.id, start);
  addEveryGame(watch, cupName ? null : league, label, start);
  return {
    id: String(event.id),
    league,
    start,
    // With no confirmed time, ESPN sends a placeholder; only the US date is meaningful.
    allDay: c.timeValid === false ? easternDate.format(new Date(event.date)) : null,
    home: team(home),
    away: team(away),
    neutral: !!(c.neutralSite || LEAGUES[league]?.neutral),
    postponed: /POSTPONED/.test(status),
    label,
    note: (c.notes ?? []).map(n => n.headline).filter(Boolean).join('; '),
    venue: [v?.fullName, v?.address?.city, v?.address?.state].filter(Boolean).join(', '),
    watch,
    url: league === 'mls' || league === 'nwsl'
      ? `https://www.espn.com/soccer/match/_/gameId/${event.id}`
      : LEAGUES[league]?.site ?? (/^(nfl|nba|mlb|nhl|wnba)$/.test(league) ? undefined : event.links?.[0]?.href)
        ?? `https://www.espn.com/${league}/game/_/gameId/${event.id}`,
  };
}

// How a game reads in one team's calendar.
export function describe(game, teamId, leagueName) {
  const side = game.home.id === teamId ? 'home' : 'away';
  const us = game[side], them = game[side === 'home' ? 'away' : 'home'];
  const w = game.watch;
  const where = shortLabel(w, side);
  const matchup = `${us.short} ${side === 'home' || game.neutral ? 'vs' : '@'} ${them.short}`;
  const title = (game.postponed ? 'Postponed: ' : '') + matchup + (where && !game.postponed ? ` (${where})` : '');

  const lines = [];
  if (w.national.length) lines.push(`National: ${w.national.join(', ')}`);
  if (w.apps.length) lines.push(`Streaming app: ${w.apps.join(', ')}`);
  for (const [s, team] of [[side, us], [side === 'home' ? 'away' : 'home', them]]) {
    if (w[s].length) lines.push(`${team.short} broadcast: ${w[s].join(', ')}`);
    else if (w.usual[s].length) lines.push(`${team.short} broadcast: usually ${w.usual[s].join(', ')} (not confirmed for this game)`);
  }
  if (w.outOfMarket.length) lines.push(`Outside both teams' local areas: ${w.outOfMarket.join(', ')}`);
  if (!lines.length) lines.push('Channels not announced yet');
  if (game.league === 'nfl' && game.label === '' && w.national.some(n => /^(CBS|Fox)$/i.test(n)))
    lines.push('CBS and Fox afternoon games are often regional. If yours is not on locally, it is on NFL Sunday Ticket.');

  const about = [leagueName, game.label, game.note].filter(Boolean).join(' · ');
  if (game.allDay) lines.push('', 'Start time not set yet');
  return {
    title, matchup, where,
    description: ['WHERE TO WATCH', ...lines, '', about, game.url].join('\n'),
  };
}
