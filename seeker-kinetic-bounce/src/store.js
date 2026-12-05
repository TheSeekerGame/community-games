// Best values and settings in the browser's localStorage. Every access is guarded: with
// locked storage or unreadable content the game simply runs on its defaults.
// Every version of what is kept has its own entry, and nothing is carried over from an older
// one (v1: before the time bonus; v2: before the codex asked for more): the best values and the
// codex would not mean the same, and settings that were switched off once shall not stay off
// unseen. The older entries are left where they are.
export const KEY = 'seeker-kinetic-bounce:v3';

import { emptyCodex, tidy } from './codex.js';

import { medalFor } from './sim.js';

const MEDALS = ['', 'bronze', 'silver', 'gold'];

export function defaults() {
  return {
    best: { score: 0, height: 0, stage: 0, medal: '' },
    settings: { music: 4, sound: 4, shake: true, softFlash: false, hints: true, post: true },      // post: a new best goes to the lists by itself, once a wallet is linked;      // music and sound: a step from 0 (off) to 4 (full)
    codex: emptyCodex(),
    daily: { day: '', score: 0, height: 0, stage: 0 },      // the best run in the shaft of one day
    sprint: { day: '', time: 0, hits: 0 },                  // the best sprint in it: its time in ticks (0: none yet) and its hits
    intro: false,                                           // the practice shaft has been climbed or skipped
  };
}

export function load(storage) {
  const data = defaults();
  try {
    const raw = JSON.parse(storage.getItem(KEY));
    const best = raw && typeof raw.best === 'object' && raw.best ? raw.best : {};
    const settings = raw && typeof raw.settings === 'object' && raw.settings ? raw.settings : {};
    for (const k of ['score', 'height', 'stage']) if (Number.isFinite(best[k]) && best[k] >= 0) data.best[k] = best[k];
    // The medal follows from the best score: one that was stored under easier marks does not outlive them.
    data.best.medal = medalFor(data.best.score);
    for (const k in data.settings) {
      if (k === 'music' || k === 'sound') {             // steps 0 to 4; on and off from before the steps are full and off
        const v = settings[k];
        if (typeof v === 'boolean') data.settings[k] = v ? 4 : 0;
        else if (Number.isInteger(v) && v >= 0 && v <= 4) data.settings[k] = v;
      } else if (typeof settings[k] === 'boolean') data.settings[k] = settings[k];
    }
    if (raw) {
      data.codex = tidy(raw.codex);
      data.intro = raw.intro === true;
      const daily = raw.daily && typeof raw.daily === 'object' ? raw.daily : {};
      if (typeof daily.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(daily.day)) {
        data.daily.day = daily.day;
        for (const k of ['score', 'height', 'stage']) if (Number.isFinite(daily[k]) && daily[k] >= 0) data.daily[k] = daily[k];
      }
      const sprint = raw.sprint && typeof raw.sprint === 'object' ? raw.sprint : {};
      if (typeof sprint.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(sprint.day) && Number.isFinite(sprint.time) && sprint.time > 0) {
        data.sprint = { day: sprint.day, time: sprint.time, hits: Number.isInteger(sprint.hits) && sprint.hits >= 0 ? sprint.hits : 0 };
      }
    }
  } catch {
    return defaults();
  }
  return data;
}

export function save(storage, data) {
  try {
    storage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

// Folds the result of a run in the shaft of a day into that day's best. A new day begins anew.
// Returns whether it is the best of the day.
export function recordDaily(data, day, result) {
  if (data.daily.day !== day) data.daily = { day, score: 0, height: 0, stage: 0 };
  if (result.score <= data.daily.score) return false;
  Object.assign(data.daily, { score: result.score, height: result.height, stage: result.stage });
  return true;
}

// Folds a sprint in the shaft of a day into that day's best sprint: the faster one stays. A new day
// begins anew. Returns whether it is the best of the day.
export function recordSprint(data, day, result) {
  if (data.sprint.day !== day) data.sprint = { day, time: 0, hits: 0 };
  if (data.sprint.time && result.time >= data.sprint.time) return false;
  Object.assign(data.sprint, { time: result.time, hits: result.hits });
  return true;
}

// Folds the result of a run into the best values. Returns whether the score is a new best.
export function record(data, result) {
  const best = data.best, isBest = result.score > best.score;
  best.score = Math.max(best.score, result.score);
  best.height = Math.max(best.height, result.height);
  best.stage = Math.max(best.stage, result.stage);
  if (MEDALS.indexOf(result.medal) > MEDALS.indexOf(best.medal)) best.medal = result.medal;
  return isBest;
}
