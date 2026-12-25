(function (MT) {
  'use strict';

  MT.clamp = function (v, min, max) {
    return Math.min(max, Math.max(min, v));
  };

  MT.timing = function (settings) {
    const wpm = MT.clamp(Number(settings && settings.wpm) || 18, 5, 40);
    const rawFw = Number(settings && settings.farnsworth) || wpm;
    const fw = Math.min(MT.clamp(rawFw, 5, 40), wpm);
    const dot = 1.2 / wpm;
    const dash = dot * 3;
    const intra = dot;
    let ta;
    if (fw < wpm) {
      ta = (60 * wpm - 37.2 * fw) / (wpm * fw);
    } else {
      ta = 19 * dot;
    }
    const charGap = (3 * ta) / 19;
    const wordGap = (7 * ta) / 19;
    return { dot, dash, intra, charGap, wordGap };
  };

  MT.buildScheduleFromCode = function (code, settings) {
    const t = MT.timing(settings);
    const elements = [];
    let cur = 0;
    const str = String(code || '');
    for (let i = 0; i < str.length; i++) {
      const s = str[i];
      if (s === '.') {
        elements.push({ t: cur, dur: t.dot });
        cur += t.dot;
      } else if (s === '-') {
        elements.push({ t: cur, dur: t.dash });
        cur += t.dash;
      } else {
        continue;
      }
      if (i < str.length - 1 && (str[i + 1] === '.' || str[i + 1] === '-')) {
        cur += t.intra;
      }
    }
    return { elements, total: cur };
  };

  MT.buildSchedule = function (text, settings) {
    const t = MT.timing(settings);
    const elements = [];
    let cur = 0;
    const clean = String(text || '').toUpperCase().replace(/\s+/g, ' ').trim();
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (ch === ' ') {
        cur += t.wordGap;
        continue;
      }
      const code = MT.MORSE[ch];
      if (!code) continue;
      for (let j = 0; j < code.length; j++) {
        const dur = code[j] === '.' ? t.dot : t.dash;
        elements.push({ t: cur, dur });
        cur += dur;
        if (j < code.length - 1) cur += t.intra;
      }
      if (i < clean.length - 1 && clean[i + 1] !== ' ') {
        cur += t.charGap;
      }
    }
    return { elements, total: cur };
  };

  MT.encodeText = function (text) {
    const upper = String(text || '').toUpperCase();
    const skippedSet = new Set();
    const words = [];
    let curWord = [];
    for (let i = 0; i < upper.length; i++) {
      const ch = upper[i];
      if (/\s/.test(ch)) {
        if (curWord.length) {
          words.push(curWord.join(' '));
          curWord = [];
        }
        continue;
      }
      const code = MT.MORSE[ch];
      if (code) {
        curWord.push(code);
      } else {
        skippedSet.add(ch);
      }
    }
    if (curWord.length) words.push(curWord.join(' '));
    return { morse: words.join(' / '), skipped: Array.from(skippedSet) };
  };

  MT.decodeMorse = function (str) {
    let s = String(str || '')
      .replace(/·|•/g, '.')
      .replace(/—|–|−|_/g, '-')
      .trim();
    if (!s) return '';
    // Normalize word separators: "/" or 2+ spaces
    const rawWords = s.split(/\s*\/\s*|\s{2,}/);
    const outWords = [];
    for (const rw of rawWords) {
      const tokens = rw.trim().split(/\s+/).filter(Boolean);
      if (!tokens.length) continue;
      const chars = tokens.map(tok => MT.REVERSE[tok] || '?');
      outWords.push(chars.join(''));
    }
    return outWords.join(' ');
  };

  MT.renderWav = function (schedule, opts) {
    const freq = (opts && opts.freq) || 600;
    const volume = opts && typeof opts.volume === 'number' ? MT.clamp(opts.volume, 0, 1) : 0.5;
    const sampleRate = (opts && opts.sampleRate) || 44100;
    const padSec = 0.1;
    const totalSec = (schedule && schedule.total ? schedule.total : 0) + padSec * 2;
    const numSamples = Math.max(1, Math.ceil(totalSec * sampleRate));
    const dataSize = numSamples * 2;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    function writeStr(offset, str) {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    }

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true); // PCM chunk size
    view.setUint16(20, 1, true);  // PCM format
    view.setUint16(22, 1, true);  // mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true); // byte rate
    view.setUint16(32, 2, true);  // block align
    view.setUint16(34, 16, true); // bits per sample
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    const amp = volume * 0.7;
    const twoPiF = 2 * Math.PI * freq;
    const elements = (schedule && schedule.elements) || [];
    const rampSec = 0.005;

    for (const el of elements) {
      const startSec = el.t + padSec;
      const dur = el.dur;
      const ramp = Math.min(rampSec, dur / 4);
      const startIdx = Math.max(0, Math.floor(startSec * sampleRate));
      const endIdx = Math.min(numSamples, Math.ceil((startSec + dur) * sampleRate));
      for (let i = startIdx; i < endIdx; i++) {
        const localT = i / sampleRate - startSec;
        if (localT < 0 || localT > dur) continue;
        let env = 1;
        if (localT < ramp) {
          env = 0.5 * (1 - Math.cos(Math.PI * (localT / ramp)));
        } else if (localT > dur - ramp) {
          env = 0.5 * (1 - Math.cos(Math.PI * ((dur - localT) / ramp)));
        }
        const sample = Math.sin(twoPiF * (i / sampleRate)) * amp * env;
        const int16 = Math.max(-32768, Math.min(32767, Math.round(sample * 32767)));
        view.setInt16(44 + i * 2, int16, true);
      }
    }

    return new Uint8Array(buffer);
  };

  MT.vibrationPattern = function (schedule) {
    const elements = (schedule && schedule.elements) || [];
    if (!elements.length) return [];
    const pattern = [];
    let prevEnd = 0;
    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      if (i > 0) {
        const gap = Math.max(0, Math.round((el.t - prevEnd) * 1000));
        pattern.push(gap);
      }
      const onMs = Math.max(10, Math.round(el.dur * 1000));
      pattern.push(onMs);
      prevEnd = el.t + el.dur;
    }
    return pattern;
  };

  MT.dateKey = function (date) {
    const d = date instanceof Date ? date : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  function shiftDateKey(key, deltaDays) {
    const parts = String(key).split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2] + deltaDays);
    return MT.dateKey(d);
  }

  MT.shiftDateKey = shiftDateKey;

  MT.computeStreak = function (daily, goalSec, todayKey) {
    const map = daily || {};
    const target = Math.max(1, Number(goalSec) || 600);
    const today = todayKey || MT.dateKey(new Date());
    const todaySec = (map[today] && map[today].sec) || 0;
    let cursor = todaySec >= target ? today : shiftDateKey(today, -1);
    let streak = 0;
    for (let i = 0; i < 3650; i++) {
      const entry = map[cursor];
      if (entry && entry.sec >= target) {
        streak += 1;
        cursor = shiftDateKey(cursor, -1);
      } else {
        break;
      }
    }
    return streak;
  };

  MT.alignGroups = function (expectedGroups, typedText) {
    const typedGroups = String(typedText || '')
      .toUpperCase()
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    const result = [];
    for (let g = 0; g < expectedGroups.length; g++) {
      const expGroup = String(expectedGroups[g] || '').toUpperCase();
      const gotGroup = typedGroups[g] || '';
      const chars = [];
      for (let i = 0; i < expGroup.length; i++) {
        const expected = expGroup[i];
        const got = gotGroup[i] || '';
        chars.push({ expected, got, ok: got === expected });
      }
      result.push(chars);
    }
    return result;
  };

  MT.analyzeRhythm = function (marks, spaces, idealDot) {
    const m = Array.isArray(marks) ? marks : [];
    const sp = Array.isArray(spaces) ? spaces : [];
    const dots = m.filter(x => x.elem === '.' && x.dur > 0).map(x => x.dur);
    const dashes = m.filter(x => x.elem === '-' && x.dur > 0).map(x => x.dur);
    const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

    const avgDot = dots.length ? avg(dots) : (idealDot || 0.08);
    const avgDash = dashes.length ? avg(dashes) : 0;
    const ratio = dashes.length && avgDot > 0 ? avgDash / avgDot : null;

    const charGaps = sp.filter(x => x.kind === 'char' && x.dur > 0).map(x => x.dur);
    const charGapDots = charGaps.length && avgDot > 0 ? avg(charGaps) / avgDot : null;

    const tips = [];
    if (ratio !== null) {
      if (ratio < 2.4) {
        tips.push(`Тире короче нормы (${ratio.toFixed(1)}× вместо 3×)`);
      } else if (ratio > 3.8) {
        tips.push(`Тире длиннее нормы (${ratio.toFixed(1)}× вместо 3×)`);
      }
    }
    if (charGapDots !== null) {
      if (charGapDots < 2.2) {
        tips.push('Паузы между буквами короткие');
      } else if (charGapDots > 4.5) {
        tips.push('Паузы между буквами слишком длинные');
      }
    }
    if (!tips.length) {
      tips.push('Отличный ритм!');
    }
    return { ratio, charGapDots, tips };
  };

  MT.updateSrs = function (entry, ok, rtMs, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const cur = entry && typeof entry === 'object' ? entry : {};
    let intervalDays = Number(cur.intervalDays) || 0;
    let ease = Number(cur.ease) || 2.3;
    let avgRt = Number(cur.avgRt) || 0;

    if (rtMs && rtMs > 0) {
      avgRt = avgRt > 0 ? 0.7 * avgRt + 0.3 * rtMs : rtMs;
    }

    if (!ok) {
      intervalDays = 0.5;
      ease = Math.max(1.3, ease - 0.2);
    } else if (rtMs && rtMs > 2000) {
      intervalDays = Math.max(0.5, intervalDays * 0.8);
      ease = Math.max(1.3, ease - 0.05);
    } else {
      intervalDays = intervalDays < 1 ? 1 : intervalDays * ease;
      ease = Math.min(2.8, ease + 0.1);
    }

    return {
      intervalDays,
      ease,
      avgRt,
      nextDue: now + intervalDays * 86400000
    };
  };
})(window.MT = window.MT || {});
