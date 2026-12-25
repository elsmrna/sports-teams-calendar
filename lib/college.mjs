// College leagues: which teams to list, and which days to ask ESPN about.

// Every day of `months` (YYYYMM) that falls in the season, as YYYYMMDD.
export function days(months, season) {
  return months.filter(m => season.includes(+m.slice(4))).flatMap(m =>
    Array.from({ length: new Date(Date.UTC(+m.slice(0, 4), +m.slice(4), 0)).getUTCDate() },
      (_, i) => m + String(i + 1).padStart(2, '0')));
}

// ESPN's college team lists include small schools and defunct programs. Its standings hold
// only the top division, by conference, but lack colors, so combine the two.
export function collegeTeams(standings, all) {
  const known = new Map(all.map(t => [t.id, t]));
  const teams = new Map();
  const walk = node => {
    for (const { team: t } of node.standings?.entries ?? []) {
      const id = String(t.id);
      teams.set(id, {
        ...(known.get(id) ?? { id, name: t.displayName, short: t.shortDisplayName || t.displayName,
          abbr: t.abbreviation || t.displayName, color: '444444' }),
        circuit: /^NCAA/.test(node.name) ? 'NCAA Division I' : node.name,
      });
    }
    node.children?.forEach(walk);
  };
  walk(standings);
  return [...teams.values()];
}
