import type {CalendarEvent, FocusSession} from '../types';

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function unescapeIcsText(text: string): string {
  return text
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');
}

function toIcsDate(dateKey: string): string {
  return dateKey.replace(/-/g, '');
}

function toIcsDateTime(dateKey: string, timeHHMM: string): string {
  const [h = '09', m = '00'] = timeHHMM.split(':');
  return `${toIcsDate(dateKey)}T${h.padStart(2, '0')}${m.padStart(2, '0')}00`;
}

function addOneDayIcs(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + 1);
  return `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, '0')}${String(dt.getDate()).padStart(2, '0')}`;
}

export function generateIcsContent(
  events: CalendarEvent[],
  focusSessions: FocusSession[] = [],
  includeFocusSessions = true,
): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DevLog//Offline Local Diary//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:DevLog Local Calendar',
  ];

  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');

  events.forEach((event) => {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${event.uid || `${event.id}@devlog.local`}`);
    lines.push(`DTSTAMP:${stamp}`);
    if (event.allDay || !event.startTime) {
      lines.push(`DTSTART;VALUE=DATE:${toIcsDate(event.date)}`);
      lines.push(`DTEND;VALUE=DATE:${addOneDayIcs(event.date)}`);
    } else {
      lines.push(`DTSTART:${toIcsDateTime(event.date, event.startTime)}`);
      lines.push(
        `DTEND:${toIcsDateTime(event.date, event.endTime || event.startTime)}`,
      );
    }
    lines.push(`SUMMARY:${escapeIcsText(event.title)}`);
    if (event.description) {
      lines.push(`DESCRIPTION:${escapeIcsText(event.description)}`);
    }
    lines.push('END:VEVENT');
  });

  if (includeFocusSessions) {
    focusSessions
      .filter((s) => s.completed)
      .forEach((session) => {
        lines.push('BEGIN:VEVENT');
        lines.push(`UID:focus-${session.id}@devlog.local`);
        lines.push(`DTSTAMP:${stamp}`);
        lines.push(`DTSTART:${toIcsDateTime(session.date, session.startTime)}`);
        lines.push(`DTEND:${toIcsDateTime(session.date, session.endTime)}`);
        const title = session.taskTitle
          ? `Focus (${session.durationMinutes}m): ${session.taskTitle}`
          : `Focus Session (${session.durationMinutes}m)`;
        lines.push(`SUMMARY:${escapeIcsText(title)}`);
        if (session.note) {
          lines.push(`DESCRIPTION:${escapeIcsText(session.note)}`);
        }
        lines.push('CATEGORIES:Focus');
        lines.push('END:VEVENT');
      });
  }

  lines.push('END:VCALENDAR', '');
  return lines.join('\r\n');
}

function parseIcsDateValue(raw: string): {
  date: string;
  time?: string;
  allDay: boolean;
} | null {
  const cleaned = raw.trim();
  const dateOnlyMatch = cleaned.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    return {date: `${y}-${m}-${d}`, allDay: true};
  }

  const dtMatch = cleaned.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
  if (dtMatch) {
    const [, y, m, d, hh, mm, ss, isUtc] = dtMatch;
    if (isUtc === 'Z') {
      const dt = new Date(
        Date.UTC(
          Number(y),
          Number(m) - 1,
          Number(d),
          Number(hh),
          Number(mm),
          Number(ss || 0),
        ),
      );
      return {
        date: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`,
        time: `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`,
        allDay: false,
      };
    }
    return {
      date: `${y}-${m}-${d}`,
      time: `${hh}:${mm}`,
      allDay: false,
    };
  }
  return null;
}

export function parseIcsContent(icsText: string): CalendarEvent[] {
  // Unfold RFC 5545 folded lines
  const unfolded = icsText.replace(/\r?\n[ \t]/g, '');
  const rawLines = unfolded.split(/\r?\n/);

  const events: CalendarEvent[] = [];
  let inEvent = false;
  let current: {
    uid?: string;
    title?: string;
    description?: string;
    start?: {date: string; time?: string; allDay: boolean};
    end?: {date: string; time?: string; allDay: boolean};
  } = {};

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (trimmed === 'BEGIN:VEVENT') {
      inEvent = true;
      current = {};
      continue;
    }
    if (trimmed === 'END:VEVENT') {
      if (inEvent && current.start) {
        const title = current.title ? unescapeIcsText(current.title) : 'Untitled Event';
        const description = current.description
          ? unescapeIcsText(current.description)
          : '';
        events.push({
          id: `ics-${current.uid || crypto.randomUUID()}`,
          uid: current.uid,
          title,
          date: current.start.date,
          startTime: current.start.time,
          endTime: current.end?.time,
          allDay: current.start.allDay,
          description,
          source: 'ics-import',
        });
      }
      inEvent = false;
      current = {};
      continue;
    }
    if (!inEvent) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const keyPart = line.slice(0, colonIdx).toUpperCase();
    const valPart = line.slice(colonIdx + 1);
    const baseKey = keyPart.split(';')[0];

    if (baseKey === 'UID') current.uid = valPart.trim();
    else if (baseKey === 'SUMMARY') current.title = valPart;
    else if (baseKey === 'DESCRIPTION') current.description = valPart;
    else if (baseKey === 'DTSTART') {
      const parsed = parseIcsDateValue(valPart);
      if (parsed) current.start = parsed;
    } else if (baseKey === 'DTEND') {
      const parsed = parseIcsDateValue(valPart);
      if (parsed) current.end = parsed;
    }
  }

  return events;
}
