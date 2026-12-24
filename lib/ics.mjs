// Minimal iCalendar (RFC 5545) writer.
const esc = s => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const stamp = d => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, '');
const bytes = new TextEncoder();

// Lines may be at most 75 bytes; longer ones continue after a leading space.
function fold(line) {
  const out = [];
  let cur = '', size = 0;
  for (const ch of line) {
    const n = bytes.encode(ch).length;
    if (size + n > 75) { out.push(cur); cur = ' '; size = 1; }
    cur += ch; size += n;
  }
  out.push(cur);
  return out.join('\r\n');
}

const nextDay = ymd => {
  const d = new Date(ymd + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

function eventLines(e) {
  const when = e.allDay
    ? [`DTSTART;VALUE=DATE:${e.allDay.replaceAll('-', '')}`, `DTEND;VALUE=DATE:${nextDay(e.lastDay ?? e.allDay).replaceAll('-', '')}`]
    : [`DTSTART:${stamp(e.start)}`, `DTEND:${stamp(Date.parse(e.start) + e.hours * 3600e3)}`];
  return [
    `UID:${e.uid}`, ...when,
    `SUMMARY:${esc(e.title)}`,
    ...(e.venue ? [`LOCATION:${esc(e.venue)}`] : []),
    `DESCRIPTION:${esc(e.description)}`,
    `URL:${e.url}`,
    'TRANSP:TRANSPARENT', // don't mark the person as busy
  ].map(fold).join('\r\n');
}

// uid -> { stamp, body } from a file written earlier.
function previousEvents(ics = '') {
  const map = new Map();
  for (const m of ics.matchAll(/BEGIN:VEVENT\r\nDTSTAMP:(\S+)\r\n([\s\S]*?)\r\nEND:VEVENT/g))
    map.set(m[2].match(/^UID:(\S+)/)[1], { stamp: m[1], body: m[2] });
  return map;
}

// Unchanged events keep their old timestamp, so files only change when games do.
export function toICS(calendarName, events, previous, now = new Date()) {
  const old = previousEvents(previous);
  const blocks = events.map(e => {
    const body = eventLines(e);
    const before = old.get(e.uid);
    const when = before?.body === body ? before.stamp : stamp(now);
    return `BEGIN:VEVENT\r\nDTSTAMP:${when}\r\n${body}\r\nEND:VEVENT`;
  });
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//sports-teams-calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    fold(`X-WR-CALNAME:${esc(calendarName)}`),
    'REFRESH-INTERVAL;VALUE=DURATION:PT12H', 'X-PUBLISHED-TTL:PT12H',
    ...blocks, 'END:VCALENDAR', '',
  ].join('\r\n');
}
