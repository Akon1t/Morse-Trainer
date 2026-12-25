(function (MT) {
  'use strict';

  const STORAGE_KEY_V2 = 'morseTrainer.v2';
  const STORAGE_KEY_V1 = 'morseTrainer.v1';

  const DEFAULT_STATE = {
    version: 2,
    unlocked: 2,
    stats: { listen: {}, read: {}, key: {} },
    confusion: {},
    recent: [],
    recentNew: [],
    newCharRemaining: 0,
    introShown: {},
    srs: {},
    achievements: {},
    daily: {},
    dailyLesson: { date: '', mins: '0.0', pct: 0, right: 0, total: 0 },
    records: { copyWpm: 0, keyWpm: 0, bestStreak: 0, icrStreak: 0, qsosCompleted: 0, dailyLessons: 0 },
    keyer: { dotEst: 0.08 },
    ui: {
      learnMode: 'listen',
      listenInput: 'choice',
      keyerType: 'straight',
      keyMode: 'task',
      alphaView: 'grid'
    },
    settings: {
      wpm: 18,
      farnsworth: 10,
      freq: 600,
      volume: 0.5,
      sound: true,
      vibrate: false,
      flash: false,
      noise: 0,
      qsb: false,
      qsbDepth: 0.5,
      adaptiveKey: true,
      dailyGoalMin: 10,
      copyGroupSize: 5,
      copyGroupCount: 5,
      audioOnly: false,
      autoSpeed: false,
      syllableEcho: true,
      difficulty: 'easy',
      icrTimeMs: 1200
    }
  };

  function isPlainObject(v) {
    return v && typeof v === 'object' && !Array.isArray(v);
  }

  function deepMerge(target, source) {
    const out = {};
    for (const key of Object.keys(target)) {
      const tv = target[key];
      const sv = source ? source[key] : undefined;
      if (isPlainObject(tv)) {
        out[key] = deepMerge(tv, isPlainObject(sv) ? sv : {});
      } else if (Array.isArray(tv)) {
        out[key] = Array.isArray(sv) ? sv.slice() : tv.slice();
      } else {
        out[key] = sv !== undefined ? sv : tv;
      }
    }
    if (isPlainObject(source)) {
      for (const key of Object.keys(source)) {
        if (!(key in out)) {
          out[key] = isPlainObject(source[key]) ? deepMerge({}, source[key]) : source[key];
        }
      }
    }
    return out;
  }

  function normalizeState(raw) {
    const st = deepMerge(DEFAULT_STATE, isPlainObject(raw) ? raw : {});
    st.version = 2;
    st.unlocked = MT.clamp(Math.round(Number(st.unlocked) || 2), 2, MT.KOCH_ORDER.length);

    if (!isPlainObject(st.stats)) st.stats = { listen: {}, read: {}, key: {} };
    for (const m of ['listen', 'read', 'key']) {
      if (!isPlainObject(st.stats[m])) st.stats[m] = {};
    }
    if (!isPlainObject(st.confusion)) st.confusion = {};
    if (!Array.isArray(st.recent)) st.recent = [];
    st.recent = st.recent.slice(-20).map(x => (x ? 1 : 0));
    if (!Array.isArray(st.recentNew)) st.recentNew = [];
    st.recentNew = st.recentNew.slice(-10).map(x => (x ? 1 : 0));
    st.newCharRemaining = Math.max(0, Math.round(Number(st.newCharRemaining) || 0));
    if (!isPlainObject(st.introShown)) st.introShown = {};
    if (!isPlainObject(st.srs)) st.srs = {};
    if (!isPlainObject(st.achievements)) st.achievements = {};
    if (!isPlainObject(st.daily)) st.daily = {};
    if (!isPlainObject(st.dailyLesson)) st.dailyLesson = { date: '', mins: '0.0', pct: 0, right: 0, total: 0 };

    st.records.copyWpm = Math.max(0, Number(st.records.copyWpm) || 0);
    st.records.keyWpm = Math.max(0, Number(st.records.keyWpm) || 0);
    st.records.bestStreak = Math.max(0, Math.round(Number(st.records.bestStreak) || 0));
    st.records.icrStreak = Math.max(0, Math.round(Number(st.records.icrStreak) || 0));
    st.records.qsosCompleted = Math.max(0, Math.round(Number(st.records.qsosCompleted) || 0));
    st.records.dailyLessons = Math.max(0, Math.round(Number(st.records.dailyLessons) || 0));

    st.keyer.dotEst = MT.clamp(Number(st.keyer.dotEst) || 0.08, 0.045, 0.16);

    const s = st.settings;
    s.wpm = MT.clamp(Math.round(Number(s.wpm) || 18), 5, 30);
    s.farnsworth = MT.clamp(Math.round(Number(s.farnsworth) || 10), 5, s.wpm);
    s.freq = MT.clamp(Math.round(Number(s.freq) || 600), 400, 1000);
    s.volume = MT.clamp(typeof s.volume === 'number' ? s.volume : 0.5, 0, 1);
    s.sound = s.sound !== false;
    s.vibrate = Boolean(s.vibrate);
    s.flash = Boolean(s.flash);
    s.noise = MT.clamp(Math.round(Number(s.noise) || 0), 0, 100);
    s.qsb = Boolean(s.qsb);
    s.qsbDepth = MT.clamp(typeof s.qsbDepth === 'number' ? s.qsbDepth : 0.5, 0.1, 0.9);
    s.adaptiveKey = s.adaptiveKey !== false;
    s.dailyGoalMin = [5, 10, 15, 20, 30].includes(Number(s.dailyGoalMin)) ? Number(s.dailyGoalMin) : 10;
    s.copyGroupSize = [3, 4, 5].includes(Number(s.copyGroupSize)) ? Number(s.copyGroupSize) : 5;
    s.copyGroupCount = [3, 5, 10].includes(Number(s.copyGroupCount)) ? Number(s.copyGroupCount) : 5;
    s.audioOnly = Boolean(s.audioOnly);
    s.autoSpeed = Boolean(s.autoSpeed);
    s.syllableEcho = s.syllableEcho !== false;
    s.difficulty = s.difficulty === 'hard' ? 'hard' : 'easy';
    s.icrTimeMs = [800, 1200, 1600, 2000].includes(Number(s.icrTimeMs)) ? Number(s.icrTimeMs) : 1200;

    return st;
  }

  function migrateV1(v1) {
    const base = deepMerge(DEFAULT_STATE, {});
    if (!isPlainObject(v1)) return base;
    if (v1.unlocked !== undefined) base.unlocked = v1.unlocked;
    if (isPlainObject(v1.settings)) {
      base.settings = deepMerge(base.settings, v1.settings);
    }
    if (isPlainObject(v1.stats)) {
      for (const [ch, entry] of Object.entries(v1.stats)) {
        if (!isPlainObject(entry)) continue;
        const r = Math.max(0, Math.round(Number(entry.right) || 0));
        const w = Math.max(0, Math.round(Number(entry.wrong) || 0));
        if (r || w) base.stats.listen[ch] = { r, w };
      }
    }
    return base;
  }

  function loadState() {
    try {
      const rawV2 = localStorage.getItem(STORAGE_KEY_V2);
      if (rawV2) {
        return normalizeState(JSON.parse(rawV2));
      }
      const rawV1 = localStorage.getItem(STORAGE_KEY_V1);
      if (rawV1) {
        const migrated = normalizeState(migrateV1(JSON.parse(rawV1)));
        localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(migrated));
        return migrated;
      }
    } catch {
      // ignore parse/storage errors
    }
    return normalizeState(DEFAULT_STATE);
  }

  // Event bus
  const listeners = {};
  MT.on = function (evt, fn) {
    if (!listeners[evt]) listeners[evt] = [];
    listeners[evt].push(fn);
  };
  MT.emit = function (evt, ...args) {
    const list = listeners[evt];
    if (!list) return;
    for (const fn of list) {
      try { fn(...args); } catch (e) { console.error(e); }
    }
  };

  MT.state = loadState();

  MT.save = function () {
    try {
      localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(MT.state));
    } catch {
      // ignore quota errors
    }
  };

  MT.resetProgress = function () {
    const keepSettings = deepMerge(DEFAULT_STATE.settings, MT.state.settings);
    const keepUi = deepMerge(DEFAULT_STATE.ui, MT.state.ui);
    MT.state = normalizeState(DEFAULT_STATE);
    MT.state.settings = keepSettings;
    MT.state.ui = keepUi;
    MT.save();
    MT.emit('stats');
  };

  let lastActivityMs = 0;

  function ensureToday() {
    const key = MT.dateKey(new Date());
    if (!MT.state.daily[key]) MT.state.daily[key] = { sec: 0, r: 0, w: 0 };
    return { key, entry: MT.state.daily[key] };
  }

  MT.touchActivity = function () {
    const now = Date.now();
    const { key, entry } = ensureToday();
    const goalSec = MT.state.settings.dailyGoalMin * 60;
    const wasMet = entry.sec >= goalSec;

    let add = 5;
    if (lastActivityMs > 0) {
      const diffSec = (now - lastActivityMs) / 1000;
      if (diffSec < 120) {
        add = Math.min(diffSec, 30);
      }
    }
    lastActivityMs = now;
    entry.sec += Math.max(0, add);

    const streak = MT.computeStreak(MT.state.daily, goalSec, key);
    if (streak > MT.state.records.bestStreak) {
      MT.state.records.bestStreak = streak;
    }
    if (!wasMet && entry.sec >= goalSec) {
      MT.emit('goal');
    }
    MT.save();
    MT.emit('stats');
  };

  MT.maybeAutoSpeed = function () {
    const s = MT.state.settings;
    if (!s.autoSpeed) return false;
    let changed = false;
    if (s.farnsworth < s.wpm) {
      s.farnsworth += 1;
      changed = true;
    } else if (s.wpm < 30) {
      s.wpm += 1;
      changed = true;
    }
    if (changed) {
      MT.save();
      MT.emit('speedup', { wpm: s.wpm, farnsworth: s.farnsworth });
    }
    return changed;
  };

  MT.getDueCount = function () {
    const now = Date.now();
    const unlocked = MT.KOCH_ORDER.slice(0, MT.state.unlocked);
    let count = 0;
    for (const ch of unlocked) {
      const entry = MT.state.srs[ch];
      if (entry && entry.nextDue <= now) count += 1;
    }
    return count;
  };

  MT.isIntroChar = function (ch) {
    const key = String(ch || '').toUpperCase();
    if (!key || !MT.MORSE[key]) return false;
    const shown = MT.state.introShown && MT.state.introShown[key];
    if (typeof shown === 'number') return shown < 3;
    const stL = MT.state.stats && MT.state.stats.listen && MT.state.stats.listen[key];
    const total = stL ? (stL.r || 0) + (stL.w || 0) : 0;
    return total < 3;
  };

  MT.consumeIntro = function (ch) {
    const key = String(ch || '').toUpperCase();
    if (!key) return 3;
    if (!MT.state.introShown) MT.state.introShown = {};
    const cur = typeof MT.state.introShown[key] === 'number' ? MT.state.introShown[key] : 0;
    const next = cur + 1;
    MT.state.introShown[key] = next;
    MT.save();
    return next;
  };

  MT.checkAchievements = function () {
    const st = MT.state;
    const today = MT.dateKey(new Date());
    const unlockedSet = new Set(MT.KOCH_ORDER.slice(0, st.unlocked));
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    let totalRight = 0;
    for (const d of Object.values(st.daily || {})) {
      totalRight += (d && d.r) || 0;
    }
    const streak = MT.computeStreak(st.daily, st.settings.dailyGoalMin * 60, today);
    const bestStreak = Math.max(st.records.bestStreak || 0, streak);

    const rules = {
      first_steps: totalRight >= 10,
      all_letters: letters.every(ch => unlockedSet.has(ch)),
      all_chars: st.unlocked >= MT.KOCH_ORDER.length,
      speed_20: Math.max(st.records.copyWpm || 0, st.records.keyWpm || 0) >= 20,
      streak_7: bestStreak >= 7,
      icr_20: (st.records.icrStreak || 0) >= 20,
      first_qso: (st.records.qsosCompleted || 0) >= 1,
      daily_lesson: (st.records.dailyLessons || 0) >= 1
    };

    const newly = [];
    for (const ach of (MT.ACHIEVEMENTS || [])) {
      if (!st.achievements[ach.id] && rules[ach.id]) {
        st.achievements[ach.id] = today;
        newly.push(ach);
      }
    }
    if (newly.length) {
      MT.save();
      for (const ach of newly) MT.emit('achievement', ach);
    }
    return newly;
  };

  MT.record = function (mode, target, answer, opts) {
    const koch = Boolean(opts && opts.koch);
    const rtMs = Number(opts && opts.rtMs) || 0;
    const t = String(target || '').toUpperCase();
    const a = String(answer || '').toUpperCase();
    const ok = Boolean(t && a === t);

    if (t && MT.state.stats[mode]) {
      if (!MT.state.stats[mode][t]) MT.state.stats[mode][t] = { r: 0, w: 0 };
      if (ok) MT.state.stats[mode][t].r += 1;
      else MT.state.stats[mode][t].w += 1;
    }

    if (t && (mode === 'listen' || mode === 'key') && MT.updateSrs) {
      MT.state.srs[t] = MT.updateSrs(MT.state.srs[t], ok, rtMs, Date.now());
    }

    const { entry } = ensureToday();
    if (ok) entry.r += 1;
    else entry.w += 1;

    if (!ok && (mode === 'listen' || mode === 'key') && t && a) {
      if (!MT.state.confusion[t]) MT.state.confusion[t] = {};
      MT.state.confusion[t][a] = (MT.state.confusion[t][a] || 0) + 1;
    }

    if (koch) {
      if (MT.state.newCharRemaining > 0) {
        MT.state.newCharRemaining -= 1;
      }
      const newestChar = MT.KOCH_ORDER[MT.state.unlocked - 1];
      if (t === newestChar) {
        MT.state.recentNew.push(ok ? 1 : 0);
        if (MT.state.recentNew.length > 10) {
          MT.state.recentNew = MT.state.recentNew.slice(-10);
        }
      }

      MT.state.recent.push(ok ? 1 : 0);
      if (MT.state.recent.length > 20) {
        MT.state.recent = MT.state.recent.slice(-20);
      }

      if (MT.state.recent.length >= 20) {
        const sum = MT.state.recent.reduce((acc, v) => acc + v, 0);
        const accAll = sum / MT.state.recent.length;
        if (accAll >= 0.9) {
          if (MT.state.unlocked < MT.KOCH_ORDER.length) {
            const newLen = MT.state.recentNew.length;
            const newSum = MT.state.recentNew.reduce((acc, v) => acc + v, 0);
            const accNew = newLen > 0 ? newSum / newLen : 0;
            if (newLen >= 5 && accNew >= 0.8) {
              const nextChar = MT.KOCH_ORDER[MT.state.unlocked];
              MT.state.unlocked += 1;
              MT.state.recent = [];
              MT.state.recentNew = [];
              MT.state.newCharRemaining = 40;
              MT.state.introShown[nextChar] = 0;
              MT.emit('unlock', nextChar);
            }
          } else if (MT.state.settings.autoSpeed) {
            MT.maybeAutoSpeed();
            MT.state.recent = [];
          }
        }
      }
    }

    MT.checkAchievements();
    MT.touchActivity();
    return ok;
  };
})(window.MT = window.MT || {});
