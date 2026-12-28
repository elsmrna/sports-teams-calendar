// Turns ESPN's broadcast listings into "where do I watch this?"

// ESPN abbreviates; these are the names people recognise.
const FULL_NAMES = {
  'ESPN Unlmtd': 'ESPN Unlimited',
  'NFL Net': 'NFL Network',
  'NHL Net': 'NHL Network',
  'MLB Net': 'MLB Network',
  'USA Net': 'USA Network',
  'Tele': 'Telemundo',
  'Golf Chnl': 'Golf Channel',
  'CBSSN': 'CBS Sports Network',
  'BTN': 'Big Ten Network',
  'CW': 'The CW',
  'ACCNX': 'ACC Network Extra',
  'SECN+': 'SEC Network+',
  'beIn Sports': 'beIN Sports',
  'MNMT': 'Monumental Sports Network',
  'Spectrum Sports Net': 'Spectrum SportsNet',
  'Spectrum Sports Net +': 'Spectrum SportsNet+',
  'NBC Sports Phil +': 'NBC Sports Philadelphia+',
  'Marquee Sports Net': 'Marquee Sports Network',
  'NBC Sports BA': 'NBC Sports Bay Area',
  'NBC Sports CA': 'NBC Sports California',
  'NBC Sports BO': 'NBC Sports Boston',
  'NBC Sports Phil': 'NBC Sports Philadelphia',
};

// The app that streams each national channel. ESPN lists the channel but often
// not the app. Edit this table when rights move.
export const APP_FOR = {
  'NBC': 'Peacock', 'NBCSN': 'Peacock',
  'CBS': 'Paramount+',
  'Fox': 'Fox One', 'FOX': 'Fox One', 'FS1': 'Fox One', 'FS2': 'Fox One',
  'ESPN': 'ESPN app', 'ESPN2': 'ESPN app', 'ESPNU': 'ESPN app', 'ABC': 'ESPN app',
  'SEC Network': 'ESPN app', 'ACC Network': 'ESPN app', 'SECN+': 'ESPN app', 'ACCNX': 'ESPN app',
  'BTN': 'Fox One',
};
const APP_FOR_LEAGUE = { nhl: { 'TNT': 'HBO Max', 'truTV': 'HBO Max' } };

// Spanish-language channels, listed after the English ones.
const SPANISH = /^(Telemundo|Universo|ESPN Deportes|Univision|UniMás|TUDN|FOX Deportes|Fox Deportes)$/;
// Listed as the home team's, but anyone can stream them.
const OPEN_TO_ALL = { gleague: /^(NBA App|Samsung TV Plus)$/ };

const add = (list, name) => { if (name && !list.includes(name)) list.push(name); };

export function whereToWatch(competition, league) {
  const w = { national: [], apps: [], home: [], away: [], outOfMarket: [] };
  const geo = (competition.geoBroadcasts ?? [])
    .filter(b => b.media?.shortName && !/radio/i.test(b.type?.shortName ?? ''))
    .map(b => ({ name: b.media.shortName.trim(), market: (b.market?.type ?? 'National').toLowerCase() }));
  const radio = new Set((competition.geoBroadcasts ?? [])
    .filter(b => /radio/i.test(b.type?.shortName ?? '')).map(b => b.media?.shortName));
  const seen = new Set(geo.map(b => b.name));
  // The simpler `broadcasts` list sometimes has extras, e.g. League Pass.
  for (const b of competition.broadcasts ?? [])
    for (const name of b.names ?? [])
      if (!seen.has(name) && !radio.has(name)) geo.push({ name, market: b.market ?? 'national' });

  // In the NHL, ESPN+ is either a national exclusive (shared with Hulu/Disney+)
  // or just the out-of-market package.
  const espnNational = geo.some(b => b.market === 'national' && /^(Hulu|Disney\+|ESPN2?|ABC)$/.test(b.name));

  for (const { name, market } of geo) {
    const full = FULL_NAMES[name] ?? name;
    if (/League Pass$/.test(name) || name === 'MLB.TV' ||
        (league === 'nhl' && name === 'ESPN+' && !espnNational)) add(w.outOfMarket, full);
    else if (OPEN_TO_ALL[league]?.test(name)) add(w.national, full);
    else if (market === 'home') add(w.home, full);
    else if (market === 'away') add(w.away, full);
    else {
      add(w.national, full);
      add(w.apps, APP_FOR_LEAGUE[league]?.[name] ?? APP_FOR[name]);
    }
  }
  w.national.sort((a, b) => SPANISH.test(a) - SPANISH.test(b));
  w.apps = w.apps.filter(a => !w.national.includes(a));
  return w;
}

// Short label for the event title: the followed team's own channel first
// (if it has one), then the national channel and its app.
export function shortLabel(w, side) {
  const own = w[side];
  if (!own.length && !w.national.length && w.usual?.[side].length) return `usually ${w.usual[side][0]}`;
  const picks = own.length ? [own[0], w.national[0] ?? own[1]] : [w.national[0], w.apps[0] ?? w.national[1]];
  return picks.filter(Boolean).join(' / ');
}
