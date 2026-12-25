(function (MT) {
  'use strict';

  MT.modes = MT.modes || {};

  let root = null;

  function buildChartSvg() {
    const W = 320;
    const H = 120;
    const padL = 8;
    const padR = 8;
    const padT = 12;
    const padB = 22;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const days = 14;
    const today = MT.dateKey(new Date());
    const goalMin = MT.state.settings.dailyGoalMin;

    const points = [];
    let maxMin = Math.max(goalMin, 5);
    for (let i = days - 1; i >= 0; i--) {
      const key = MT.shiftDateKey(today, -i);
      const entry = MT.state.daily[key] || { sec: 0, r: 0, w: 0 };
      const min = (entry.sec || 0) / 60;
      if (min > maxMin) maxMin = min;
      const total = (entry.r || 0) + (entry.w || 0);
      const acc = total > 0 ? entry.r / total : null;
      points.push({ key, min, acc });
    }

    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('class', 'progress-chart');

    const step = innerW / days;
    const barW = Math.max(6, step * 0.58);

    // Goal line
    const goalY = padT + innerH * (1 - goalMin / maxMin);
    const goalLine = document.createElementNS(NS, 'line');
    goalLine.setAttribute('x1', String(padL));
    goalLine.setAttribute('x2', String(W - padR));
    goalLine.setAttribute('y1', String(goalY));
    goalLine.setAttribute('y2', String(goalY));
    goalLine.setAttribute('class', 'chart-goal-line');
    svg.appendChild(goalLine);

    const linePoints = [];
    points.forEach((p, idx) => {
      const cx = padL + idx * step + step / 2;
      const bh = Math.max(0, (p.min / maxMin) * innerH);
      const rect = document.createElementNS(NS, 'rect');
      rect.setAttribute('x', String(cx - barW / 2));
      rect.setAttribute('y', String(padT + innerH - bh));
      rect.setAttribute('width', String(barW));
      rect.setAttribute('height', String(Math.max(bh, p.min > 0 ? 2 : 0)));
      rect.setAttribute('rx', '2');
      rect.setAttribute('class', p.min >= goalMin ? 'chart-bar met' : 'chart-bar');
      svg.appendChild(rect);

      if (p.acc !== null) {
        const ay = padT + innerH * (1 - p.acc);
        linePoints.push(`${cx.toFixed(1)},${ay.toFixed(1)}`);
      }

      if (idx % 2 === 1) {
        const label = document.createElementNS(NS, 'text');
        label.setAttribute('x', String(cx));
        label.setAttribute('y', String(H - 6));
        label.setAttribute('text-anchor', 'middle');
        label.setAttribute('class', 'chart-label');
        const parts = p.key.split('-');
        label.textContent = `${parts[2]}.${parts[1]}`;
        svg.appendChild(label);
      }
    });

    if (linePoints.length >= 2) {
      const poly = document.createElementNS(NS, 'polyline');
      poly.setAttribute('points', linePoints.join(' '));
      poly.setAttribute('class', 'chart-acc-line');
      svg.appendChild(poly);
    }

    return svg;
  }

  function topConfusions() {
    const pairs = [];
    const conf = MT.state.confusion || {};
    for (const [t, map] of Object.entries(conf)) {
      if (!map || typeof map !== 'object') continue;
      for (const [a, count] of Object.entries(map)) {
        if (count > 0 && t !== a && MT.MORSE[t] && MT.MORSE[a]) {
          pairs.push({ target: t, answer: a, count });
        }
      }
    }
    pairs.sort((x, y) => y.count - x.count);
    return pairs.slice(0, 8);
  }

  function fmtPct(ch, mode) {
    const st = MT.ui.getCharStats(ch, mode);
    return st.pct !== null ? `${st.pct}%` : '—';
  }

  function render() {
    if (!root) return;
    const today = MT.dateKey(new Date());
    const goalMin = MT.state.settings.dailyGoalMin;
    const goalSec = goalMin * 60;
    const todaySec = (MT.state.daily[today] && MT.state.daily[today].sec) || 0;
    const todayMin = (todaySec / 60).toFixed(1);
    const todayPct = Math.min(100, Math.round((todaySec / goalSec) * 100));
    const streak = MT.computeStreak(MT.state.daily, goalSec, today);
    const kochPct = Math.round((MT.state.unlocked / MT.KOCH_ORDER.length) * 100);
    const unlocked = MT.ui.getUnlockedChars();
    const pairs = topConfusions();

    root.innerHTML = `
      <div class="card">
        <div class="row">
          <div>
            <div style="font-weight:700; font-size:16px;">Метод Коха</div>
            <div class="muted">Открыто <strong style="color:var(--text);">${MT.state.unlocked}</strong> из ${MT.KOCH_ORDER.length}</div>
          </div>
          <button type="button" class="btn small primary" id="unlockNextBtn" ${MT.state.unlocked >= MT.KOCH_ORDER.length ? 'disabled' : ''}>
            ${MT.state.unlocked >= MT.KOCH_ORDER.length ? 'Все открыты' : '+ Открыть след.'}
          </button>
        </div>
        <div class="koch-bar"><div class="koch-bar-fill" style="width:${kochPct}%;"></div></div>
        <div class="muted">«На слух» и «Приём групп»: ${MT.ui.kochStatusText()}.</div>
      </div>

      <div class="card">
        <div class="row">
          <div style="font-weight:700; font-size:15px;">Сегодня</div>
          <div style="font-weight:700;">${todayMin} / ${goalMin} мин</div>
        </div>
        <div class="koch-bar"><div class="koch-bar-fill" style="width:${todayPct}%;"></div></div>
        <div class="row" style="margin-top:8px; flex-wrap:wrap;">
          <span class="muted">Серия: <strong style="color:var(--text);">🔥 ${streak} дн.</strong></span>
          <span class="muted">Лучшая: <strong style="color:var(--text);">${MT.state.records.bestStreak} дн.</strong></span>
          <span class="muted">К повторению (SRS): <strong style="color:var(--accent);">${MT.getDueCount ? MT.getDueCount() : 0}</strong></span>
        </div>
      </div>

      <div class="card">
        <div style="font-weight:700; font-size:15px; margin-bottom:8px;">Рекорды</div>
        <div class="records-grid">
          <div class="record-box">
            <div class="muted">Приём</div>
            <div class="record-val">${MT.state.records.copyWpm || '—'} <span class="muted">WPM</span></div>
          </div>
          <div class="record-box">
            <div class="muted">Передача</div>
            <div class="record-val">${MT.state.records.keyWpm || '—'} <span class="muted">WPM</span></div>
          </div>
          <div class="record-box">
            <div class="muted">На время (серия)</div>
            <div class="record-val">${MT.state.records.icrStreak || '—'}</div>
          </div>
          <div class="record-box">
            <div class="muted">Проведено QSO</div>
            <div class="record-val">${MT.state.records.qsosCompleted || 0}</div>
          </div>
        </div>
      </div>

      <div class="card">
        <div style="font-weight:700; font-size:15px; margin-bottom:8px;">Достижения</div>
        <div class="ach-grid">
          ${(MT.ACHIEVEMENTS || []).map(a => {
            const dt = MT.state.achievements && MT.state.achievements[a.id];
            return `<div class="ach-card ${dt ? 'earned' : ''}">
              <div class="ach-ico">${a.icon}</div>
              <div class="ach-title">${a.title}</div>
              <div class="muted" style="font-size:11px;">${dt ? dt : a.desc}</div>
            </div>`;
          }).join('')}
        </div>
      </div>

      <div class="card">
        <div class="row" style="margin-bottom:6px;">
          <div style="font-weight:700; font-size:15px;">Активность за 14 дней</div>
          <span class="muted" style="font-size:11px;">Столбцы: мин · Линия: точность</span>
        </div>
        <div id="chartWrap"></div>
      </div>

      <div class="card">
        <div style="font-weight:700; font-size:15px; margin-bottom:8px;">Частые ошибки</div>
        <div id="confList">
          ${pairs.length ? '' : '<div class="muted">Пока нет записанных ошибок — тренируйтесь на слух или ключом.</div>'}
        </div>
      </div>

      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:700; font-size:15px;">Точность по символам</div>
          <span class="muted" style="font-size:11px;">Слух / Чт. / Ключ</span>
        </div>
        <div class="stat-list" id="statList"></div>
      </div>

      <div style="text-align:center; margin-bottom:8px;">
        <button type="button" class="btn small danger" id="resetProgressBtn">Сбросить прогресс</button>
      </div>
    `;

    root.querySelector('#chartWrap').appendChild(buildChartSvg());

    const confList = root.querySelector('#confList');
    pairs.forEach(p => {
      const row = document.createElement('div');
      row.className = 'conf-row';
      row.innerHTML = `<span><strong>${p.target}</strong> → <strong>${p.answer}</strong>: ${p.count} раз</span>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn small';
      btn.textContent = 'Тренировать';
      btn.addEventListener('click', () => {
        MT.modes.learn.open('confusables', [p.target, p.answer]);
        if (MT.switchTab) MT.switchTab('learn');
      });
      row.appendChild(btn);
      confList.appendChild(row);
    });

    const statList = root.querySelector('#statList');
    unlocked.forEach(ch => {
      const stL = MT.ui.getCharStats(ch, 'listen');
      const row = document.createElement('div');
      row.className = 'stat-row-v2';

      const cEl = document.createElement('div');
      cEl.className = 'stat-char';
      cEl.textContent = ch;
      row.appendChild(cEl);

      const mEl = document.createElement('div');
      mEl.appendChild(MT.ui.morseVisual(MT.MORSE[ch], 'sm'));
      row.appendChild(mEl);

      const bar = document.createElement('div');
      bar.className = 'stat-bar';
      const fill = document.createElement('div');
      fill.className = 'stat-bar-fill';
      fill.style.width = (stL.pct !== null ? stL.pct : 0) + '%';
      if (stL.pct !== null) {
        if (stL.pct >= 85) fill.classList.add('good');
        else if (stL.pct >= 60) fill.classList.add('mid');
        else fill.classList.add('low');
      }
      bar.appendChild(fill);
      row.appendChild(bar);

      const vals = document.createElement('div');
      vals.className = 'stat-vals muted';
      vals.textContent = `${fmtPct(ch, 'listen')} / ${fmtPct(ch, 'read')} / ${fmtPct(ch, 'key')}`;
      row.appendChild(vals);

      statList.appendChild(row);
    });

    root.querySelector('#unlockNextBtn').addEventListener('click', () => {
      if (MT.state.unlocked >= MT.KOCH_ORDER.length) return;
      const ch = MT.KOCH_ORDER[MT.state.unlocked];
      MT.state.unlocked += 1;
      MT.state.newCharRemaining = 40;
      if (!MT.state.introShown) MT.state.introShown = {};
      MT.state.introShown[ch] = 0;
      MT.save();
      MT.emit('stats');
      MT.ui.toast(`Открыт символ: ${ch} (${MT.MORSE[ch]})`);
      MT.audio.playCode(MT.MORSE[ch], { noise: false });
      render();
    });

    root.querySelector('#resetProgressBtn').addEventListener('click', () => {
      if (!confirm('Сбросить весь прогресс и статистику?')) return;
      MT.resetProgress();
      MT.ui.toast('Прогресс сброшен');
      render();
    });
  }

  function onStats() {
    if (root) render();
  }

  MT.on('stats', onStats);

  MT.modes.progress = {
    mount(container) {
      root = container;
      render();
    },
    unmount() {
      root = null;
    }
  };
})(window.MT = window.MT || {});
