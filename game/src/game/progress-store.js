// Local progress for Lantern Lake: best scores and star ratings for the three skills drills, and
// the three-night Lantern Tour (lit lanterns for each beaten Ravens skip, scores, and cups won).
// Stored only in the browser's localStorage so the game stays completely offline and static; when
// storage is unavailable (headless Node tests, private sandboxes), everything stays in memory.

const STORAGE_KEY = 'lantern-lake.progress.v1';
export const TOUR_NIGHT_COUNT = 3;

export function emptyProgress() {
  return {
    drills: {},
    tour: {
      wins: [false, false, false],
      results: [null, null, null],
      cups: 0,
    },
  };
}

function getStorage() {
  try {
    return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

function cleanDrill(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const best = Number.isFinite(raw.best) ? Math.max(0, Math.min(32, Math.floor(raw.best))) : 0;
  const stars = Number.isFinite(raw.stars) ? Math.max(0, Math.min(3, Math.floor(raw.stars))) : 0;
  return { best, stars };
}

function cleanResult(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!Number.isFinite(raw.loons) || !Number.isFinite(raw.ravens)) return null;
  return { loons: Math.max(0, Math.floor(raw.loons)), ravens: Math.max(0, Math.floor(raw.ravens)), won: Boolean(raw.won) };
}

export function normalizeProgress(raw) {
  const fresh = emptyProgress();
  if (!raw || typeof raw !== 'object') return fresh;
  if (raw.drills && typeof raw.drills === 'object') {
    for (const [key, entry] of Object.entries(raw.drills)) {
      const cleaned = cleanDrill(entry);
      if (cleaned) fresh.drills[key] = cleaned;
    }
  }
  if (raw.tour && typeof raw.tour === 'object') {
    for (let i = 0; i < TOUR_NIGHT_COUNT; i += 1) {
      fresh.tour.wins[i] = Boolean(raw.tour.wins?.[i]);
      fresh.tour.results[i] = cleanResult(raw.tour.results?.[i]);
    }
    fresh.tour.cups = Number.isFinite(raw.tour.cups) ? Math.max(0, Math.floor(raw.tour.cups)) : 0;
  }
  return fresh;
}

export function loadProgress() {
  const store = getStorage();
  if (!store) return emptyProgress();
  try {
    const text = store.getItem(STORAGE_KEY);
    return text ? normalizeProgress(JSON.parse(text)) : emptyProgress();
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(progress) {
  const store = getStorage();
  if (!store) return false;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(normalizeProgress(progress)));
    return true;
  } catch {
    return false;
  }
}

export function recordDrillScore(progress, key, total, stars) {
  const prev = progress.drills[key] ?? { best: 0, stars: 0 };
  const hadPrevious = progress.drills[key] !== undefined;
  const isNewBest = !hadPrevious || total > prev.best;
  const next = { best: Math.max(prev.best, total), stars: Math.max(prev.stars, stars) };
  progress.drills[key] = next;
  return { best: next.best, stars: next.stars, earnedStars: stars, prevBest: hadPrevious ? prev.best : null, isNewBest };
}

export function nextTourNight(tour) {
  const idx = tour.wins.findIndex((won) => !won);
  return idx === -1 ? 0 : idx;
}

export function tourWinsCount(tour) {
  return tour.wins.filter(Boolean).length;
}

export function resetTourRun(progress) {
  progress.tour.wins = [false, false, false];
  progress.tour.results = [null, null, null];
}

export function recordTourMatch(progress, night, loons, ravens, won) {
  const idx = Math.max(0, Math.min(TOUR_NIGHT_COUNT - 1, night));
  const result = { loons, ravens, won };
  progress.tour.results[idx] = result;
  let champion = false;
  if (won) {
    progress.tour.wins[idx] = true;
    if (progress.tour.wins.every(Boolean)) {
      progress.tour.cups += 1;
      champion = true;
    }
  }
  return { champion, wins: [...progress.tour.wins], results: progress.tour.results.map((r) => (r ? { ...r } : null)), cups: progress.tour.cups };
}
