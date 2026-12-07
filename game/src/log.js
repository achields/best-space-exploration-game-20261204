// The discovery log: every survey, salvage and warning the mission records, newest last,
// capped so the panel never grows past the screen. The renderer shows the last few lines;
// the log is also the game's memory of what was found.
export function createLog() {
  const entries = [];

  function add(kind, text) {
    entries.push({ kind, text, at: Date.now() });
    if (entries.length > 40) entries.shift();
    return entries[entries.length - 1];
  }

  function info(text) {
    return add('info', text);
  }

  function found(text) {
    return add('found', text);
  }

  function warn(text) {
    return add('warn', text);
  }

  function last(count) {
    return entries.slice(-count);
  }

  function clear() {
    entries.length = 0;
  }

  return { entries, add, info, found, warn, last, clear };
}
