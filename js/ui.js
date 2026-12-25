(function (MT) {
  'use strict';

  let toastTimer = null;

  function morseVisual(code, size) {
    const wrap = document.createElement('span');
    wrap.className = 'morse-visual' + (size ? ' ' + size : '');
    wrap.setAttribute('aria-label', code || '');
    const s = String(code || '');
    for (let i = 0; i < s.length; i++) {
      const el = document.createElement('span');
      el.className = s[i] === '.' ? 'morse-dot' : 'morse-dash';
      wrap.appendChild(el);
    }
    return wrap;
  }

  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
  }

  function lamp(on) {
    const el = document.getElementById('lamp');
    if (!el) return;
    const visible = Boolean(MT.state && MT.state.settings.flash);
    el.classList.toggle('visible', visible);
    el.classList.toggle('on', visible && Boolean(on));
  }

  function getUnlockedChars() {
    return MT.KOCH_ORDER.slice(0, MT.state.unlocked);
  }

  function getCharStats(ch, mode) {
    const m = mode || 'listen';
    const st = (MT.state.stats[m] && MT.state.stats[m][ch]) || { r: 0, w: 0 };
    const total = st.r + st.w;
    const pct = total > 0 ? Math.round((st.r / total) * 100) : null;
    return { r: st.r, w: st.w, total, pct };
  }

  function weightedPick(chars, avoid, statsMode, opts) {
    const m = statsMode || 'listen';
    const boostNew = Boolean(opts && opts.boostNew);
    const newestChar = MT.KOCH_ORDER[MT.state.unlocked - 1];
    if (boostNew && MT.state.newCharRemaining > 0 && chars.includes(newestChar) && newestChar !== avoid) {
      if (Math.random() < 0.45) return newestChar;
    }

    const now = Date.now();
    const pool = chars.length > 1 && avoid ? chars.filter(c => c !== avoid) : chars;
    const weights = pool.map(ch => {
      const st = getCharStats(ch, m);
      let w = st.total === 0 ? 3 : 1 + (st.w / st.total) * 4;
      const srsEntry = MT.state.srs && MT.state.srs[ch];
      if (srsEntry) {
        if (srsEntry.avgRt > 1500) w += 2.5;
        if (srsEntry.nextDue && srsEntry.nextDue <= now) w += 2;
      }
      return w;
    });
    const sum = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * sum;
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i];
      if (r <= 0) return pool[i];
    }
    return pool[pool.length - 1];
  }

  function buildOptions(target, pool) {
    if (pool.length <= 6) {
      return [...pool].sort();
    }
    const chosen = new Set([target]);
    const rest = pool.filter(c => c !== target);
    while (chosen.size < 6 && rest.length > 0) {
      const idx = Math.floor(Math.random() * rest.length);
      chosen.add(rest.splice(idx, 1)[0]);
    }
    return Array.from(chosen).sort();
  }

  function recentAccText() {
    const arr = MT.state.recent || [];
    if (!arr.length) return '—';
    const sum = arr.reduce((a, b) => a + b, 0);
    return `${Math.round((sum / arr.length) * 100)}% (${arr.length}/20)`;
  }

  function kochStatusText() {
    const base = recentAccText();
    if (MT.state.unlocked >= MT.KOCH_ORDER.length) return base;
    const newest = MT.KOCH_ORDER[MT.state.unlocked - 1];
    const rn = MT.state.recentNew || [];
    if (!rn.length) return `${base} · Новый ${newest}: —`;
    const sum = rn.reduce((a, b) => a + b, 0);
    return `${base} · Новый ${newest}: ${Math.round((sum / rn.length) * 100)}% (${rn.length}/5+)`;
  }

  function updateHeader() {
    const today = MT.dateKey(new Date());
    const goalMin = MT.state.settings.dailyGoalMin;
    const goalSec = goalMin * 60;
    const todaySec = (MT.state.daily[today] && MT.state.daily[today].sec) || 0;
    const todayMin = Math.floor(todaySec / 60);
    const streak = MT.computeStreak(MT.state.daily, goalSec, today);

    const sEl = document.getElementById('headerStreak');
    const gEl = document.getElementById('headerGoal');
    if (sEl) sEl.textContent = `🔥${streak}`;
    if (gEl) gEl.textContent = `${todayMin}/${goalMin} мин`;
    lamp(false);
  }

  function renderSyllables(ch, customCode) {
    const syls = MT.syllablesFor ? MT.syllablesFor(ch, customCode) : [];
    const wrap = document.createElement('span');
    wrap.className = 'syllable-row';
    const items = [];
    syls.forEach((txt, i) => {
      const sp = document.createElement('span');
      sp.className = 'syl-item';
      sp.textContent = txt;
      wrap.appendChild(sp);
      items.push(sp);
      if (i < syls.length - 1) {
        const sep = document.createElement('span');
        sep.className = 'syl-sep';
        sep.textContent = '-';
        wrap.appendChild(sep);
      }
    });
    let maxSeen = -1;
    function highlight(idx) {
      if (idx >= 0 && idx > maxSeen) maxSeen = idx;
      for (let i = 0; i < items.length; i++) {
        items[i].classList.toggle('active', i === idx);
        items[i].classList.toggle('done', idx >= 0 ? i < idx : i <= maxSeen);
      }
    }
    return { el: wrap, highlight };
  }

  function playWithSyllables(ch, code, container, audioOpts) {
    const c = code || MT.MORSE[ch] || '';
    const customCode = code && code !== MT.MORSE[ch] ? code : null;
    const view = renderSyllables(ch, customCode);
    if (container) {
      container.innerHTML = '';
      container.appendChild(view.el);
    }
    return MT.audio.playCode(c, Object.assign({}, audioOpts || {}, {
      onElement: view.highlight
    }));
  }

  MT.ui = {
    morseVisual,
    renderSyllables,
    playWithSyllables,
    toast,
    lamp,
    getUnlockedChars,
    getCharStats,
    weightedPick,
    buildOptions,
    recentAccText,
    kochStatusText,
    updateHeader
  };
})(window.MT = window.MT || {});
