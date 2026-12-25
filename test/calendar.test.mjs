import test from 'node:test';
import assert from 'node:assert/strict';
import { toGame, describe } from '../lib/games.mjs';
import { toICS } from '../lib/ics.mjs';
import { months } from '../lib/feed.mjs';
import { toTournament } from '../lib/tours.mjs';
import { parseMinors } from '../lib/milb.mjs';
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
