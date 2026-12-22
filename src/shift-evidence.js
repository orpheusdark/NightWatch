export const MAX_UNOBSERVED_MS = 15 * 60_000;

export function inspectShiftIntegrity(text, state) {
  const records = text.split(/\r?\n/).flatMap(line => {
    try {
      const event = JSON.parse(line);
      return event?.shiftId === state.id && Number.isFinite(Date.parse(event.at)) ? [event] : [];
    } catch { return []; }
  });
  const elapsed = records.filter(event => Number.isFinite(event.activeMs));
  let countedGapMs = 0, longestGapMs = 0, interruptions = 0;
  for (let index = 1; index < elapsed.length; index++) {
    const delta = elapsed[index].activeMs - elapsed[index - 1].activeMs;
    const wallGap = Date.parse(elapsed[index].at) - Date.parse(elapsed[index - 1].at);
    if (delta > MAX_UNOBSERVED_MS && wallGap > MAX_UNOBSERVED_MS) {
      countedGapMs += delta;
      longestGapMs = Math.max(longestGapMs, wallGap);
      interruptions++;
    }
  }
  for (const event of records.filter(item => item.type === 'clock_gap')) {
    if (!Number.isFinite(event.excludedMs) || event.excludedMs <= 0) continue;
    interruptions++;
    longestGapMs = Math.max(longestGapMs, event.excludedMs);
  }
  return {
    status: elapsed.length < 2 ? 'unavailable' : interruptions ? 'interrupted' : 'observed',
    interruptions, longestGapMs, countedGapMs,
    creditedActiveMs: Math.max(0, state.activeMs - countedGapMs)
  };
}