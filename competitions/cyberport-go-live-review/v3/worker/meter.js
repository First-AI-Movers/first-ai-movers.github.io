// Counts for one day: AI calls, and readings for each visitor in a day and in a minute. A visitor is a scrambled code of the network
// address. The code uses a random value of that day, and both are deleted after midnight UTC. No sentence comes here.
const day = (t) => new Date(t).toISOString().slice(0, 10);
// Home networks hand out many IPv6 addresses to one visitor, so the first half of the address counts as one visitor.
export function network(ip) {
  if (!ip.includes(':')) return ip; const [a, b = ''] = ip.split('::'); const left = a ? a.split(':') : []; const right = b ? b.split(':') : [];
  const all = ip.includes('::') ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right] : left; return all.slice(0, 4).map((x) => parseInt(x, 16).toString(16)).join(':');
}
export function meter(storage, limits, now = Date.now) {
  const { sql } = storage; const make = () => sql.exec('CREATE TABLE IF NOT EXISTS used (day TEXT, name TEXT, n INTEGER NOT NULL, PRIMARY KEY (day, name))');
  const used = (name) => { make(); return sql.exec('SELECT n FROM used WHERE day = ? AND name = ?', day(now()), name).toArray()[0]?.n || 0; };
  const add = (name, n) => { make(); const today = day(now()); sql.exec('DELETE FROM used WHERE day <> ?', today); sql.exec('INSERT INTO used VALUES (?, ?, ?) ON CONFLICT(day, name) DO UPDATE SET n = n + excluded.n', today, name, n); storage.setAlarm(Date.parse(`${today}T00:00:00Z`) + 86400000 + 1000); };
  const left = (name) => limits[name] - used(name);
  const take = (name) => { if (left(name) <= 0) return false; add(name, 1); return true; };
  let salt = null;
  async function visitor(ip) {
    const today = day(now()); if (salt?.day !== today) { make(); const old = sql.exec('SELECT name FROM used WHERE day = ? AND name LIKE ?', today, 'salt:%').toArray()[0]?.name; salt = { day: today, value: old || `salt:${crypto.randomUUID()}` }; if (!old) add(salt.value, 0); }
    const code = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt.value}${ip}`)))].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
    const name = `v:${code}`; const minute = `m:${Math.floor(now() / 60000)}:${code}`;
    if (used(minute) >= limits.minute || used(name) >= limits.visitor) return false; add(minute, 1); add(name, 1); return true;
  }
  return { left, take, visitor };
}
