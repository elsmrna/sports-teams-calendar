import { LEAGUES } from './leagues.mjs';
import { toGame } from './games.mjs';
import { loadUnrivaled } from './unrivaled.mjs';
import { loadTours, TOURS } from './tours.mjs';
import { loadMinors } from './milb.mjs';
import { collegeTeams, days } from './college.mjs';

const BASE = 'https://site.api.espn.com/apis/site/v2/sports/';
const STANDINGS = 'https://site.api.espn.com/apis/v2/sports/';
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
  if (TOURS[key]) return loadTours(key, (path, m) => getPage(`${BASE}${path}/scoreboard?limit=1000&dates=${m}`), months(now));
  if (LEAGUES[key].minors) return loadMinors(getJSON, key, months(now));
  const { path, cups = {}, skip, college } = LEAGUES[key];
  const list = await getJSON(`${BASE}${path}/teams?limit=1000`);
  let teams = (list.sports?.[0]?.leagues?.[0]?.teams ?? []).map(({ team: t }) => ({
    id: String(t.id), name: t.displayName, short: t.shortDisplayName || t.displayName,
    abbr: t.abbreviation, color: t.color || '444444',
  })).filter(t => !skip?.test(t.name));
  if (college) {
    // The hockey list has no colors, but the same schools' basketball list does.
    const other = await getPage(`${BASE}basketball/mens-college-basketball/teams?limit=1000`);
    const colors = new Map((other.sports?.[0]?.leagues?.[0]?.teams ?? []).map(({ team: t }) => [String(t.id), t.color]));
    teams = teams.map(t => ({ ...t, color: t.color === '444444' ? colors.get(t.id) || t.color : t.color }));
    teams = collegeTeams(await getJSON(`${STANDINGS}${path}/standings${college.group ? `?group=${college.group}` : ''}`), teams);
  }
  if (!teams.length) throw new Error(`${key}: ESPN returned no teams`);

  const ours = new Set(teams.map(t => t.id));
  const games = new Map();
  for (const [p, cup] of [[path, undefined], ...Object.entries(cups)]) {
    // College football's feed ignores limits much above 500, so days ask for fewer.
    const daily = college && !college.monthly;
    const dates = daily ? days(months(now), college.season) : months(now);
    const query = daily ? `limit=400${college.group ? `&groups=${college.group}` : ''}` : 'limit=1000';
    const step = daily ? 8 : 1; // requests at a time
    for (let i = 0; i < dates.length; i += step) {
      const batch = dates.slice(i, i + step);
      const got = await Promise.all(batch.map(d => getPage(`${BASE}${p}/scoreboard?${query}&dates=${d}`)));
      got.forEach((page, n) => {
        if (!Array.isArray(page.events)) throw new Error(`${key} ${batch[n]}: unexpected response`);
        for (const e of page.events) {
          const g = toGame(e, key, cup);
          if (g && (ours.has(g.home.id) || ours.has(g.away.id))) games.set(g.id, g);
        }
      });
    }
  }
  return { teams, games: [...games.values()].sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id)) };
}
