import { LEAGUES } from './leagues.mjs';
import { toGame } from './games.mjs';
import { loadUnrivaled } from './unrivaled.mjs';
import { loadTours } from './tours.mjs';
import { loadMinors } from './milb.mjs';

const BASE = 'https://site.api.espn.com/apis/site/v2/sports/';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function getJSON(url, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (err) {
      if (i === tries) throw new Error(`${url}: ${err.message}`);
      await sleep(1000 * 2 ** i);
    }
  }
}

// Several leagues share the European cups, so fetch each page once.
const pages = new Map();
function getPage(url) {
  if (!pages.has(url)) pages.set(url, getJSON(url));
  return pages.get(url);
}

// Last month through eleven months ahead, as YYYYMM.
export function months(now = new Date()) {
  return Array.from({ length: 13 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1 + i, 1));
    return d.toISOString().slice(0, 7).replace('-', '');
  });
}

export async function loadLeague(key, now = new Date()) {
  if (key === 'unrivaled') return loadUnrivaled(now);
  if (key === 'golf') return loadTours((path, m) => getPage(`${BASE}${path}/scoreboard?limit=1000&dates=${m}`), months(now));
  if (LEAGUES[key].minors) return loadMinors(getJSON, key, LEAGUES[key].minors, months(now));
  const { path, cups = {}, skip } = LEAGUES[key];
  const list = await getJSON(`${BASE}${path}/teams?limit=200`);
  const teams = (list.sports?.[0]?.leagues?.[0]?.teams ?? []).map(({ team: t }) => ({
    id: String(t.id), name: t.displayName, short: t.shortDisplayName || t.displayName,
    abbr: t.abbreviation, color: t.color || '444444',
  })).filter(t => !skip?.test(t.name));
  if (!teams.length) throw new Error(`${key}: ESPN returned no teams`);

  const ours = new Set(teams.map(t => t.id));
  const games = new Map();
  for (const [p, cup] of [[path, undefined], ...Object.entries(cups)]) {
    for (const m of months(now)) {
      const page = await getPage(`${BASE}${p}/scoreboard?limit=1000&dates=${m}`);
      if (!Array.isArray(page.events)) throw new Error(`${key} ${m}: unexpected response`);
      for (const e of page.events) {
        const g = toGame(e, key, cup);
        if (g && (ours.has(g.home.id) || ours.has(g.away.id))) games.set(g.id, g);
      }
    }
  }
  return { teams, games: [...games.values()].sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id)) };
}
