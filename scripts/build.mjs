// Writes docs/calendars/<league>/<teamId>.ics and docs/data.json.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { LEAGUES } from '../lib/leagues.mjs';
import { loadLeague } from '../lib/feed.mjs';
import { describe } from '../lib/games.mjs';
import { toICS } from '../lib/ics.mjs';

const OUT = new URL('../docs/', import.meta.url);
const read = p => readFile(new URL(p, OUT), 'utf8').catch(() => undefined);
const now = new Date();
const previous = JSON.parse((await read('data.json')) ?? '{"leagues":[]}');

async function buildLeague(key) {
  const { name, hours, noun, college } = LEAGUES[key];
  const before = previous.leagues.find(l => l.key === key);
  try {
    const { teams, games } = await loadLeague(key, now);
    if (!games.length && before?.teams.some(t => t.games)) throw new Error(`${key}: every game vanished`);
    await mkdir(new URL(`calendars/${key}/`, OUT), { recursive: true });
    const summary = [];
    for (const team of teams) {
      const file = `calendars/${key}/${team.id}.ics`;
      const events = games.filter(g => g.home.id === team.id || g.away.id === team.id).map(g => ({
        uid: `espn-${key}-${g.id}@sports-teams-calendar`, ...g, hours, ...(g.text ?? describe(g, team.id, name)),
      }));
      await writeFile(new URL(file, OUT), toICS(college ? `${team.name} ${college.sport}` : team.name, events, await read(file), now));
      const upcoming = events.filter(e => !e.postponed && Date.parse(e.lastDay ? e.lastDay + 'T00:00Z' : e.start) + (e.lastDay ? 32 : hours) * 3600e3 > now);
      summary.push({
        ...team, games: upcoming.length,
        next: upcoming.slice(0, 4).map(e => ({
          start: e.start, allDay: e.allDay, lastDay: e.lastDay, where: e.where,
          title: e.matchup,
        })),
      });
    }
    summary.sort((a, b) => a.name.localeCompare(b.name));
    console.log(`${name}: ${teams.length} teams, ${games.length} games`);
    return { key, name, noun, updated: now.toISOString(), teams: summary };
  } catch (err) {
    // Keep yesterday's calendars rather than publishing empty ones.
    console.log(`::warning::${name} was not updated. ${err.message}`);
    return before;
  }
}

const leagues = (await Promise.all(Object.keys(LEAGUES).map(buildLeague))).filter(Boolean);
if (!leagues.some(l => l.updated === now.toISOString())) {
  console.error('No league could be updated.');
  process.exit(1);
}
await writeFile(new URL('data.json', OUT), JSON.stringify({ updated: now.toISOString(), leagues }, null, 1) + '\n');
