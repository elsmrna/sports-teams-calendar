import test from 'node:test';
import assert from 'node:assert/strict';
import { toGame, describe } from '../lib/games.mjs';
import { toICS } from '../lib/ics.mjs';
import { months } from '../lib/months.mjs';
import { loadHockey, toHockeyGame } from '../lib/hockeytech.mjs';
import { toTournament, toTimedEvents } from '../lib/tours.mjs';
import { collegeTeams, days } from '../lib/college.mjs';
import { parseMinors } from '../lib/milb.mjs';
import { parseLovb } from '../lib/lovb.mjs';
import { parseUnrivaled, toUTC } from '../lib/unrivaled.mjs';

const cast = (name, market = 'National', type = 'TV') => ({ type: { shortName: type }, market: { type: market }, media: { shortName: name } });
const event = (over = {}, comp = {}) => ({
  id: '1', date: '2026-12-26T18:00Z', season: { slug: 'regular-season' },
  competitions: [{
    timeValid: true, status: { type: { name: 'STATUS_SCHEDULED' } },
    venue: { fullName: 'Capital One Arena', address: { city: 'Washington', state: 'DC' } },
    competitors: [
      { homeAway: 'home', team: { id: '27', displayName: 'Washington Wizards', shortDisplayName: 'Wizards' } },
      { homeAway: 'away', team: { id: '22', displayName: 'Portland Trail Blazers', shortDisplayName: 'Trail Blazers' } },
    ],
    broadcasts: [{ market: 'away', names: ['NBA League Pass', 'KUNP 16', 'BlazerVision'] }, { market: 'home', names: ['MNMT'] }],
    geoBroadcasts: [cast('KUNP 16', 'Away'), cast('BlazerVision', 'Away', 'Streaming'), cast('MNMT', 'Home')],
    ...comp,
  }], ...over,
});
const only = (...geoBroadcasts) => ({ broadcasts: [], geoBroadcasts });

test('each team sees its own channel first', () => {
  const g = toGame(event(), 'nba');
  assert.equal(describe(g, '22', 'NBA').title, 'Trail Blazers @ Wizards (KUNP 16 / BlazerVision)');
  assert.equal(describe(g, '27', 'NBA').title, 'Wizards vs Trail Blazers (Monumental Sports Network)');
  assert.match(describe(g, '27', 'NBA').description, /Outside both teams' local areas: NBA League Pass/);
});
test('national games name the streaming app', () => {
  assert.equal(describe(toGame(event({}, only(cast('NBC'))), 'nba'), '27', 'NBA').title, 'Wizards vs Trail Blazers (NBC / Peacock)');
});
test('NHL ESPN+ is national only alongside Hulu or Disney+', () => {
  assert.deepEqual(toGame(event({}, only(cast('ESPN+'), cast('MSG', 'Home'))), 'nhl').watch.outOfMarket, ['ESPN+']);
  assert.deepEqual(toGame(event({}, only(cast('ESPN+'), cast('Hulu'))), 'nhl').watch.national, ['ESPN+', 'Hulu']);
});
test('a missing local channel falls back to the usual one, marked as such', () => {
  const g = toGame(event({}, only()), 'nba');
  const d = describe(g, '27', 'NBA');
  assert.equal(d.title, 'Wizards vs Trail Blazers (usually Monumental Sports Network)');
  assert.match(d.description, /not confirmed for this game/);
  // Not for exclusive national games, playoffs, or once the list has expired.
  assert.deepEqual(toGame(event({}, only(cast('NBC'))), 'nba').watch.usual.home, []);
  assert.deepEqual(toGame(event({ season: { slug: 'post-season' } }, only()), 'nba').watch.usual.home, []);
  assert.deepEqual(toGame(event({ date: '2027-10-26T18:00Z' }, only()), 'nba').watch.usual.home, []);
});
test('radio is ignored; missing channels are stated', () => {
  const g = toGame(event({}, { broadcasts: [{ market: 'national', names: ['ESPN Radio'] }], geoBroadcasts: [cast('ESPN Radio', 'National', 'Radio')] }), 'wnba');
  const d = describe(g, '27', 'WNBA');
  assert.equal(d.title, 'Wizards vs Trail Blazers');
  assert.match(d.description, /Channels not announced yet/);
});
test('undecided times become all-day events on the US date', () => {
  const g = toGame(event({ date: '2027-01-10T05:00Z' }, { timeValid: false }), 'nfl');
  assert.equal(g.allDay, '2027-01-10');
  const ics = toICS('X', [{ uid: 'a', hours: 3, ...g, ...describe(g, '27', 'NFL') }]);
  assert.match(ics, /DTSTART;VALUE=DATE:20270110\r\nDTEND;VALUE=DATE:20270111/);
});
test('canceled games are dropped, postponed ones flagged', () => {
  assert.equal(toGame(event({}, { status: { type: { name: 'STATUS_CANCELED' } } }), 'nba'), null);
  const g = toGame(event({}, { status: { type: { name: 'STATUS_POSTPONED' } } }), 'nba');
  assert.equal(describe(g, '27', 'NBA').title, 'Postponed: Wizards vs Trail Blazers');
});
test('files are valid, and timestamps move only when a game changes', () => {
  const g = toGame(event(), 'nba');
  const e = { uid: 'a', hours: 2.5, ...g, ...describe(g, '27', 'NBA') };
  const first = toICS('Wizards', [e], undefined, new Date('2026-01-01'));
  for (const l of first.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, l);
  assert.ok(!/[^\r]\n/.test(first));
  assert.match(first, /DTSTART:20261226T180000Z\r\nDTEND:20261226T203000Z/);
  assert.equal(toICS('Wizards', [e], first, new Date('2026-02-01')), first);
  assert.match(toICS('Wizards', [{ ...e, start: '2026-12-26T19:00:00.000Z' }], first, new Date('2026-02-01')), /DTSTAMP:20260201/);
});
test('month window crosses the year', () => {
  const m = months(new Date('2026-12-24'));
  assert.deepEqual([m[0], m[1], m[2], m.at(-1)], ['202611', '202612', '202701', '202711']);
});

test('PWHL and NLL games name their league-wide stream until the list expires', () => {
  const at = (league, over = {}) => toGame(event(over, only()), league).watch.national;
  assert.deepEqual(at('pwhl'), ['PWHL on YouTube']);
  assert.deepEqual(at('nll'), ['FloSports']);
  assert.deepEqual(at('pwhl', { season: { slug: 'post-season' } }), []);
  assert.deepEqual(at('nll', { season: { slug: 'post-season' } }), ['FloSports']);
  assert.deepEqual(at('bundesliga'), ['USA Network or Fandango']);
  assert.deepEqual(toGame(event({}, only(cast('Fandango'))), 'bundesliga').watch.national, ['Fandango']);
  assert.deepEqual(at('nll', { date: '2027-12-01T18:00Z' }), []);
});
test('G League app streams show for both teams; Spanish channels come last', () => {
  const g = toGame(event({}, only(cast('NBA App', 'Home', 'Streaming'))), 'gleague');
  assert.equal(describe(g, '22', 'G').title, 'Trail Blazers @ Wizards (NBA App)');
  assert.deepEqual(toGame(event({}, only(cast('Tele'), cast('USA Net'))), 'epl').watch.national, ['USA Network', 'Telemundo']);
});
const night = (day, label) => `<article id="x"><time dateTime="${day}"></time><h3 class="a__name">Sephora Arena</h3>
  <span class="a__venue"><span class="a__venuePlace">Miami, FL</span></span></div>
  <img alt="TNT" class="a__mark"/><img alt="HBO Max" class="a__mark a__markHbo"/>
  <a class="a__gameLink" aria-label="${label}" href="/game/abc"></a></article>`;
test('Unrivaled games are read from the schedule page', () => {
  const now = new Date('2026-12-24');
  const { teams, games: [g] } = parseUnrivaled(night('2027-01-19', 'Vinyl vs Lunar Owls, 4:30 PM PT'), now);
  assert.equal(g.start, '2027-01-20T00:30:00.000Z');
  assert.equal(g.venue, 'Sephora Arena, Miami, FL');
  assert.deepEqual(teams.map(t => t.id), ['vinyl', 'lunar-owls']);
  assert.equal(describe(g, 'vinyl', 'Unrivaled').title, 'Vinyl vs Lunar Owls (TNT / HBO Max)');
  assert.equal(toUTC('2027-07-01', '12:00 PM', 'PT'), '2027-07-01T19:00:00.000Z');
  // The page uses the visitor's time zone; the result must not depend on it.
  for (const time of ['7:30 PM ET', '6:30 PM CT', '5:30 PM MST'])
    assert.equal(parseUnrivaled(night('2027-01-19', `Vinyl vs Mist, ${time}`), now).games[0].start, g.start);
  const clash = night('2027-01-19', 'Vinyl vs Mist, 4:30 PM PT').replace('</a>', '</a><span class="a__venueTime">9:30 PM ET</span>');
  assert.throws(() => parseUnrivaled(clash, now), /disagree/);
  // An unreadable upcoming game, or an empty page, must not wipe the calendars.
  assert.throws(() => parseUnrivaled(night('2027-01-19', 'Something new'), now));
  assert.throws(() => parseUnrivaled('<html></html>', now));
});

const lovbPage = (...matches) => {
  const text = `80:["$",{"games":${JSON.stringify(matches)}}]`;
  // The site splits its data across several script tags, at any point.
  return [text.slice(0, 90), text.slice(90)].map(s => `<script>self.__next_f.push([1,${JSON.stringify(s)}])</script>`).join('');
};
const lovbMatch = (over = {}) => ({
  id: '157', game_id: 157, gameSlug: '261216-neb-atx', gamePageSlug: '261216-neb-atx', host: { name: 'Austin' }, guest: { name: 'Los Angeles' },
  startDate: '2026-12-17T01:00:00.000Z', display_time: true, game_status: 'scheduled', game_type: 'regular',
  special_event_description: '$undefined', venue: { name: 'The "Box" {1}', city: 'Austin, TX' },
  watch_platforms: [{ label: 'YouTube' }],
  restrictions: [{ type: 'stream', countryCodes: ['US'], watchPlatforms: [{ label: 'ESPNU' }] },
    { type: 'vod', countryCodes: ['US'], watchPlatforms: [{ label: 'ESPN+' }] }],
  ...over,
});
test('League One Volleyball matches are read from the schedule page', () => {
  const read = over => parseLovb(lovbPage(lovbMatch(over))).games[0];
  const { teams, games: [g] } = parseLovb(lovbPage(lovbMatch()));
  assert.deepEqual(teams.map(t => [t.id, t.name]), [['austin', 'LOVB Austin'], ['los-angeles', 'Los Angeles Orbit']]);
  assert.equal(g.start, '2026-12-17T01:00:00.000Z');
  assert.equal(g.venue, 'The "Box" {1}, Austin, TX');
  assert.equal(g.note, '');
  assert.equal(g.url, 'https://www.lovb.com/2027/schedule/261216-neb-atx');
  // The US channel for the live match, not the replay or the stream for other countries.
  assert.equal(describe(g, 'los-angeles', 'LOVB').title, 'Los Angeles Orbit @ LOVB Austin (ESPNU / ESPN app)');
  assert.deepEqual(read({ restrictions: '$undefined' }).watch.national, ['YouTube']);
  assert.equal(read({ display_time: false }).allDay, '2026-12-16');
  assert.equal(read({ game_status: 'postponed' }).postponed, true);
  assert.equal(read({ game_type: 'semifinal' }).label, 'Playoffs');
  // All-star, canceled and undecided playoff matches are left out; unreadable ones must not wipe the calendars.
  const others = [{ game_type: 'allStar' }, { game_status: 'canceled' }, { game_type: 'final', host: '$undefined' }];
  assert.equal(parseLovb(lovbPage(lovbMatch(), ...others.map((o, i) => lovbMatch({ game_id: i, ...o })))).games.length, 1);
  assert.throws(() => read({ host: '$undefined' }));
  assert.throws(() => read({ startDate: 'soon' }));
  assert.throws(() => parseLovb('<html></html>'));
});

test('golf tournaments are one multi-day event, with the usual channel marked', () => {
  const e = (name, names = []) => ({ id: '9', name, date: '2027-03-11T05:00Z', endDate: '2027-03-14T05:00Z',
    status: { type: { name: 'STATUS_SCHEDULED' } }, competitions: [{ broadcasts: [{ market: 'national', names }] }] });
  const tour = { id: 'lpga', name: 'LPGA Tour', usual: 'Golf Channel' };
  const g = toTournament(e('THE PLAYERS', ['NBC', 'Golf Chnl', 'Peacock']), { id: 'pga', name: 'PGA Tour' });
  assert.equal(g.text.title, 'THE PLAYERS (NBC / Golf Channel)');
  assert.match(toICS('X', [{ uid: 'a', hours: 24, ...g, ...g.text }]), /DTSTART;VALUE=DATE:20270311\r\nDTEND;VALUE=DATE:20270315/);
  assert.equal(toTournament(e('Nanea Cup'), tour).text.title, 'Nanea Cup (usually Golf Channel)');
  assert.equal(toTournament(e("U.S. Women's Open"), tour).text.title, "U.S. Women's Open");
  // Events ESPN lists without a competition, like the Ryder Cup.
  assert.equal(toTournament({ ...e('Ryder Cup'), competitions: undefined }, tour).text.title, 'Ryder Cup');
});

test('minor league games come from MLB, with parent clubs and channels', () => {
  const list = { teams: [
    { id: 512, name: 'Toledo Mud Hens', teamName: 'Mud Hens', abbreviation: 'TOL', parentOrgName: 'Detroit Tigers', active: true },
    { id: 422, name: 'Buffalo Bisons', teamName: 'Bisons', abbreviation: 'BUF', parentOrgName: 'Toronto Blue Jays', active: true }] };
  const game = (over = {}) => ({ gamePk: 7, gameType: 'R', gameDate: '2027-04-16T01:05:00Z', officialDate: '2027-04-15',
    status: { detailedState: 'Scheduled', startTimeTBD: false }, gameNumber: 1, doubleHeader: 'N',
    teams: { home: { team: { id: 422, name: 'Buffalo Bisons' } }, away: { team: { id: 512, name: 'Toledo Mud Hens' } } },
    venue: { name: 'Sahlen Field', location: { city: 'Buffalo', stateAbbrev: 'NY' } }, ...over });
  const parse = (...games) => parseMinors(list, { dates: [{ games }] }, 'aaa');
  const title = g => describe(g, '512', 'Triple-A Baseball').title;
  const tv = (name, homeAway) => ({ type: 'TV', name, homeAway });

  const { teams, games: [g] } = parse(game());
  assert.equal(teams[0].parent, 'Detroit Tigers');
  assert.equal(teams[0].color, '0a2240');
  assert.equal(g.venue, 'Sahlen Field, Buffalo, NY');
  assert.equal(title(g), 'Mud Hens @ Bisons (usually Bally Sports Live)');
  // Listed channels replace the usual one; radio is ignored.
  const listed = parse(game({ broadcasts: [tv('Bally Sports Live', 'home'), tv('Bally Sports Live', 'away'), tv('MiLB.TV', 'home'), { type: 'AM', name: 'WXYZ' }] })).games[0];
  assert.equal(title(listed), 'Mud Hens @ Bisons (Bally Sports Live / MiLB.TV)');
  assert.equal(title(parse(game({ gameType: 'E' })).games[0]), 'Mud Hens @ Bisons');
  assert.equal(title(parse(game({ gameDate: '2028-04-16T01:05:00Z' })).games[0]), 'Mud Hens @ Bisons');
  // A makeup keeps its id, so only the new date is shown; its time may be open.
  const off = game({ status: { detailedState: 'Postponed' } });
  const makeup = game({ gameDate: '2027-04-17T00:35:00Z', officialDate: '2027-04-16', status: { detailedState: 'Scheduled', startTimeTBD: true }, doubleHeader: 'Y', gameNumber: 2 });
  const moved = parse(off, makeup).games;
  assert.deepEqual(moved.map(m => [m.allDay, m.postponed, m.note]), [['2027-04-16', false, 'Doubleheader, game 2']]);
  assert.equal(title(parse(off).games[0]), 'Postponed: Mud Hens @ Bisons');
  assert.equal(parse(game({ status: { detailedState: 'Cancelled' } })).games.length, 0);
  assert.throws(() => parseMinors({ teams: [] }, { dates: [] }, 'aaa'));
  assert.throws(() => parseMinors(list, {}, 'aaa'));
});

test('winter and summer baseball teams name their league, not a parent club', () => {
  const office = 'Office of the Commissioner';
  const list = { teams: [
    { id: 672, name: 'Tigres del Licey', teamName: 'Tigres', abbreviation: 'LIC', parentOrgName: office, league: { id: 131 } },
    { id: 671, name: 'Leones del Escogido', teamName: 'Leones', abbreviation: 'ESC', parentOrgName: office, league: { id: 131 } }] };
  const game = names => ({ gamePk: 8, gameType: 'R', gameDate: '2027-01-08T23:30:00Z', officialDate: '2027-01-08',
    status: { detailedState: 'Scheduled' }, teams: { home: { team: { id: 672 } }, away: { team: { id: 671 } } },
    broadcasts: names.map(name => ({ type: 'TV', name, homeAway: 'home' })) });
  const parse = (...names) => parseMinors(list, { dates: [{ games: [game(names)] }] }, 'winter');
  const { teams, games: [g] } = parse('MLB.TV');
  assert.deepEqual([teams[0].circuit, teams[0].parent], ['Dominican Winter League', undefined]);
  const d = describe(g, '671', 'Winter Baseball');
  assert.equal(d.title, 'Leones @ Tigres (MLB.TV)');
  assert.match(d.description, /Winter Baseball · Dominican Winter League/);
  assert.deepEqual(parse('MLBN', 'Pixellot').games[0].watch.national, ['MLB Network']);
  // The minor leagues' usual stream doesn't cover these leagues.
  assert.equal(describe(parse().games[0], '671', 'Winter Baseball').title, 'Leones @ Tigres');
  // Touring national sides in the Draft League don't get calendars of their own.
  assert.throws(() => parseMinors({ teams: [{ id: 2578, name: 'Canada' }] }, { dates: [] }, 'summer'), /no teams/);
});

test('college teams come from the standings, with colors from the team list', () => {
  const standings = { name: 'NCAA', children: [
    { name: 'Big Ten Conference', standings: { entries: [{ team: { id: '194', displayName: 'Ohio State Buckeyes' } }] } },
    { name: 'NCAA Women’s Hockey', standings: { entries: [{ team: { id: 7, displayName: 'New U Owls' } }] } }] };
  const all = [{ id: '194', name: 'Ohio State Buckeyes', color: 'ba0c2f' }, { id: '11', name: 'Colorado Mesa Mavericks' }];
  const teams = collegeTeams(standings, all);
  assert.deepEqual(teams.map(t => [t.id, t.color, t.circuit]),
    [['194', 'ba0c2f', 'Big Ten Conference'], ['7', '444444', 'NCAA Division I']]);
  const d = days(['202701', '202702', '202707'], [1, 2]);
  assert.deepEqual([d.length, d[0], d.at(-1)], [59, '20270101', '20270228']);
  assert.equal(toGame(event({ season: { slug: 'post-season' } }), 'ncaaf').label, 'Postseason');
});

test('races keep the race and sprint, and open times become all-day', () => {
  const tv = names => [{ market: 'national', names }];
  const f1 = toTimedEvents({ id: '5', name: 'Bahrain GP', date: '2027-03-12T11:30Z', links: [{ href: 'https://www.espn.com/f1/race/_/id/5' }],
    competitions: [['FP1', '2027-03-12T11:30Z'], ['SR', '2027-03-13T12:00Z'], ['Race', '2027-03-14T04:00Z']]
      .map(([abbreviation, date]) => ({ type: { abbreviation }, date, broadcasts: tv(['Apple TV']) })) }, { id: 'f1', name: 'Formula 1' });
  assert.deepEqual(f1.map(e => [e.id, e.text.title, e.allDay]),
    [['5-sprint', 'Bahrain GP: Sprint (Apple TV)', null], ['5', 'Bahrain GP (Apple TV)', null]]);
  const cup = date => toTimedEvents({ id: '6', name: 'Bristol', date, links: [{ href: 'https://www.vividseats.com/x' }],
    competitions: [{ date, timeValid: true, broadcasts: tv(['Fox']) }] }, { id: 'nascar', name: 'Cup', site: 'https://www.espn.com/racing/schedule' })[0];
  assert.equal(cup('2027-04-11T04:00Z').allDay, '2027-04-11');
  assert.equal(cup('2027-04-11T19:00Z').allDay, null);
  assert.equal(cup('2027-04-11T19:00Z').url, 'https://www.espn.com/racing/schedule');
  const card = toTimedEvents({ id: '8', name: 'UFC 1', date: '2027-01-16T22:00Z',
    competitions: ['2027-01-16T22:00Z', '2027-01-17T01:00Z'].map(date => ({ date })) }, { id: 'ufc', name: 'UFC', card: true });
  assert.equal(card.length, 1);
  assert.match(card[0].text.description, /main card starts about 3 hours after/);
});

test('AHL games use the true offset, name FloHockey, and keep to the calendar window', async () => {
  const game = (over = {}) => ({ game_id: '9', date_played: '2026-12-28', date_time_played: '2026-12-28T18:30:00Z',
    GameDateISO8601: '2026-12-28T18:30:00-05:00', time_tbd: '0', date_tbd: '0', game_status: '6:30 pm EST', schedule_notes: '',
    home_team: '373', home_team_name: 'Cleveland Monsters', home_team_nickname: 'Monsters',
    visiting_team: '384', visiting_team_name: 'Charlotte Checkers', visiting_team_nickname: 'Checkers',
    venue_name: 'Rocket Arena', venue_location: 'Cleveland, OH', flo_core_event_id: '160', if_necessary: '0', ...over });
  const g = toHockeyGame(game(), 'ahl');
  assert.equal(g.start, '2026-12-28T23:30:00.000Z');
  assert.equal(describe(g, '384', 'AHL').title, 'Checkers @ Monsters (FloHockey)');
  assert.equal(g.url, 'https://www.flohockey.tv/events/160');
  assert.equal(toHockeyGame(game({ time_tbd: '1' }), 'ahl').allDay, '2026-12-28');
  assert.equal(toHockeyGame(game({ game_status: 'Postponed' }), 'ahl').postponed, true);
  assert.equal(toHockeyGame(game({ game_status: 'Cancelled' }), 'ahl'), null);
  assert.equal(toHockeyGame(game({ schedule_notes: '*rescheduled from 10/23/26' }), 'ahl').note, 'rescheduled from 10/23/26');
  assert.equal(toHockeyGame(game({ schedule_notes: 'P1 Start 7:02PM' }), 'echl').note, '');

  const season = (season_id, season_name, start_date, end_date, playoff = '0') => ({ season_id, season_name, start_date, end_date, playoff });
  const replies = {
    seasons: { Seasons: [season('3', '2026-27 Regular Season', '2026-10-01', '2027-04-11'), season('2', '2027 All-Star Challenge', '2027-02-07', '2027-02-08'),
      season('1', '2026 Calder Cup Playoffs', '2026-04-20', '2026-06-20', '1')] },
    teamsbyseason: { Teamsbyseason: [{ id: '373', name: 'Cleveland Monsters', nickname: 'Monsters', code: 'CLE' }] },
    schedule: { Schedule: [game(), game({ game_id: '8', date_played: '2026-10-09' })] },
  };
  const asked = [];
  const get = async url => { const q = new URL(url).searchParams; asked.push(q.get('view') + (q.get('season_id') ?? '')); return { SiteKit: replies[q.get('view')] }; };
  const { teams, games } = await loadHockey(get, 'ahl', new Date('2026-12-26'));
  assert.deepEqual(asked, ['seasons', 'teamsbyseason3', 'schedule3']);
  assert.equal(teams[0].parent, 'Columbus Blue Jackets');
  assert.deepEqual(games.map(x => x.id), ['9']);
  await assert.rejects(loadHockey(async () => ({ error: 'bad key' }), 'ahl', new Date()), /unexpected/);
});
