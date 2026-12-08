// Canvas assignments: fetches your Canvas calendar feed (through /api/canvas)
// and keeps the due dates in this browser.
const Canvas = (() => {
  const KEY = 'sleepytime-canvas';

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
  const save = data => localStorage.setItem(KEY, JSON.stringify(data));
  const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  // --- tiny .ics reader ---
  function parseICS(text) {
    const lines = text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n'); // unfold
    const events = [];
    let ev = null;
    for (const line of lines) {
      if (line === 'BEGIN:VEVENT') { ev = {}; continue; }
      if (line === 'END:VEVENT') { if (ev) events.push(ev); ev = null; continue; }
      if (!ev) continue;
      const i = line.indexOf(':');
      if (i < 0) continue;
      const [name, ...params] = line.slice(0, i).split(';');
      ev[name] = { value: line.slice(i + 1), params: params.join(';') };
    }
    return events.map(toItem).filter(Boolean);
  }

  const unescape = s => s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();

  function parseDate(prop) {
    if (!prop) return null;
    const v = prop.value;
    const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
    if (!m) return null;
    const [, y, mo, d, h, mi, s, z] = m;
    if (!h) return { date: new Date(+y, mo - 1, +d), allDay: true };
    const date = z ? new Date(Date.UTC(+y, mo - 1, +d, +h, +mi, +s)) : new Date(+y, mo - 1, +d, +h, +mi, +s);
    return { date, allDay: false };
  }

  function toItem(ev) {
    const start = parseDate(ev.DTSTART);
    if (!start || !ev.SUMMARY) return null;
    let title = unescape(ev.SUMMARY.value);
    let course = '';
    const c = title.match(/\s*\[([^\]]+)\]\s*$/); // Canvas adds "[Course]" at the end
    if (c) { course = c[1]; title = title.slice(0, c.index); }
    const uid = ev.UID ? ev.UID.value : '';
    return {
      title,
      course,
      due: start.date.toISOString(),
      allDay: start.allDay,
      link: ev.URL ? ev.URL.value : '',
      assignment: /assignment/i.test(uid)
    };
  }

  async function sync(url) {
    const res = await fetch('/api/canvas?url=' + encodeURIComponent(url));
    const body = await res.text();
    if (!res.ok) throw new Error(body || 'Could not load your Canvas feed.');
    // keep assignments only (the feed also has regular calendar events)
    const items = parseICS(body).filter(it => it.assignment).sort((a, b) => a.due.localeCompare(b.due));
    const data = { url, items, synced: new Date().toISOString() };
    save(data);
    return data;
  }

  function byDay() {
    const data = load();
    const map = {};
    (data?.items || []).forEach(it => {
      const k = dayKey(new Date(it.due));
      (map[k] = map[k] || []).push(it);
    });
    return map;
  }

  function upcoming(days) {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const end = new Date(start); end.setDate(end.getDate() + days);
    return (load()?.items || []).filter(it => {
      const d = new Date(it.due);
      // timed items count until their due time passes; all-day items count for the whole day
      return (it.allDay ? d >= start : d >= now) && d < end;
    });
  }

  function timeLabel(it) {
    if (it.allDay) return 'All day';
    return new Date(it.due).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }

  return {
    load, sync, byDay, upcoming, timeLabel, dayKey,
    disconnect: () => localStorage.removeItem(KEY)
  };
})();
