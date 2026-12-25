(function (MT) {
  'use strict';

  MT.modes = MT.modes || {};

  const STAGES = [
    { id: 'warmup', title: '1. Разминка', desc: '8 символов на слух', count: 8 },
    { id: 'focus', title: '2. Слабые и новый символ', desc: '8 символов с приоритетом SRS', count: 8 },
    { id: 'groups', title: '3. Приём групп', desc: '2 группы по 4 знака', count: 2 },
    { id: 'conf', title: '4. Похожие символы', desc: '6 вопросов из сложной пары', count: 6 },
    { id: 'echo', title: '5. Эхо-ключ', desc: 'Передайте 4 символа на слух', count: 4 }
  ];

  let root = null;
  let stageIdx = 0;
  let qIdx = 0;
  let totalRight = 0;
  let totalQuestions = 0;
  let startedAt = 0;
  let currentTarget = null;
  let currentGroups = [];
  let confGroup = null;
  let locked = false;
  let timer = null;
  let roundId = 0;

  // Echo key state
  let keyDownAt = 0;
  let keyIsDown = false;
  let keyBuf = '';
  let keyCharTimer = null;

  function resetLesson() {
    clearTimeout(timer);
    clearTimeout(keyCharTimer);
    stageIdx = 0;
    qIdx = 0;
    totalRight = 0;
    totalQuestions = 0;
    startedAt = Date.now();
    confGroup = MT.CONFUSABLE_GROUPS[Math.floor(Math.random() * MT.CONFUSABLE_GROUPS.length)];
    if (MT.state.dailyLesson) {
      MT.state.dailyLesson.date = '';
      MT.save();
    }
    renderStage();
  }

  function advance() {
    const st = STAGES[stageIdx];
    qIdx += 1;
    if (qIdx >= st.count) {
      stageIdx += 1;
      qIdx = 0;
    }
    renderStage();
  }

  function renderHeaderHtml() {
    const pct = Math.min(100, Math.round((stageIdx / STAGES.length) * 100));
    const st = STAGES[stageIdx];
    return `
      <div class="card" style="padding:10px 14px;">
        <div class="row">
          <strong style="font-size:14px;">${st ? st.title : 'Готово!'}</strong>
          <span class="muted">${Math.min(stageIdx + 1, STAGES.length)} / ${STAGES.length}</span>
        </div>
        <div class="koch-bar" style="margin:6px 0 2px;"><div class="koch-bar-fill" style="width:${pct}%;"></div></div>
        <div class="muted" style="font-size:12px;">${st ? `${st.desc} (${qIdx + 1}/${st.count})` : 'Урок дня завершён'}</div>
      </div>
    `;
  }

  function renderQuizStage(body, pool, boostNew) {
    locked = false;
    currentTarget = MT.ui.weightedPick(pool, currentTarget, 'listen', { boostNew });
    const options = MT.ui.buildOptions(currentTarget, pool);
    const diff = MT.state.settings.difficulty === 'hard' ? 'hard' : 'easy';
    body.innerHTML = `
      <div class="mode-switch" style="margin-bottom:8px;">
        <button type="button" class="mode-switch-btn ${diff === 'easy' ? 'active' : ''}" data-dldiff="easy">Лёгкий (напевка)</button>
        <button type="button" class="mode-switch-btn ${diff === 'hard' ? 'active' : ''}" data-dldiff="hard">Сложный (скрыто)</button>
      </div>
      <div class="card quiz-stage">
        <div class="row" style="justify-content:center; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn primary" id="dlRepeatBtn">▶ Повторить</button>
          ${diff === 'hard' ? '<button type="button" class="btn small" id="dlHintBtn">♪ Напевка</button>' : ''}
        </div>
        <div class="quiz-feedback" id="dlFeedback"></div>
      </div>
      <div class="options-grid ${options.length === 2 ? 'two' : ''}" id="dlOptions"></div>
    `;
    const isIntro = MT.isIntroChar(currentTarget);
    const introNum = isIntro ? MT.consumeIntro(currentTarget) : 0;
    const playTarget = () => {
      if (!currentTarget) return;
      const fb = body.querySelector('#dlFeedback');
      if (MT.state.settings.difficulty === 'easy' || isIntro) {
        fb.className = 'quiz-feedback';
        fb.innerHTML = '';
        if (isIntro) {
          const tag = document.createElement('span');
          tag.className = 'badge';
          tag.textContent = `Новая буква: ${currentTarget} (${introNum}/3)`;
          fb.appendChild(tag);
        }
        const mnEl = document.createElement('span');
        mnEl.className = 'mnemonic-hint';
        fb.appendChild(mnEl);
        MT.ui.playWithSyllables(currentTarget, MT.MORSE[currentTarget], mnEl, { noise: true });
      } else {
        MT.audio.playCode(MT.MORSE[currentTarget], { noise: true });
      }
    };
    body.querySelectorAll('[data-dldiff]').forEach(btn => {
      btn.addEventListener('click', () => {
        MT.state.settings.difficulty = btn.dataset.dldiff;
        MT.save();
        renderStage();
      });
    });
    const grid = body.querySelector('#dlOptions');
    options.forEach(ch => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt-btn';
      b.textContent = ch;
      b.dataset.char = ch;
      b.addEventListener('click', () => {
        if (locked) return;
        locked = true;
        const ok = MT.record('listen', currentTarget, ch, { koch: boostNew });
        totalQuestions += 1;
        if (ok) totalRight += 1;
        grid.querySelectorAll('.opt-btn').forEach(x => {
          x.disabled = true;
          if (x.dataset.char === currentTarget) x.classList.add('correct');
          else if (x.dataset.char === ch && !ok) x.classList.add('wrong');
        });
        const fb = body.querySelector('#dlFeedback');
        fb.className = 'quiz-feedback ' + (ok ? 'ok' : 'bad');
        fb.innerHTML = '';
        fb.appendChild(document.createTextNode(ok ? `Верно! ${currentTarget}` : `Это ${currentTarget}`));
        const mnEl = document.createElement('span');
        mnEl.className = 'mnemonic-hint';
        fb.appendChild(mnEl);

        const myRound = ++roundId;
        const isEasy = MT.state.settings.difficulty === 'easy';
        if (MT.state.settings.syllableEcho !== false && (!isEasy || !ok)) {
          MT.ui.playWithSyllables(currentTarget, MT.MORSE[currentTarget], mnEl, { noise: false }).then(() => {
            if (!root || roundId !== myRound) return;
            timer = setTimeout(() => { if (root && roundId === myRound) advance(); }, 800);
          });
        } else {
          const mn = MT.mnemonicFor(currentTarget);
          if (mn) mnEl.textContent = `♪ ${mn}`;
          timer = setTimeout(() => { if (root && roundId === myRound) advance(); }, ok ? 750 : 1200);
        }
      });
      grid.appendChild(b);
    });
    body.querySelector('#dlRepeatBtn').addEventListener('click', playTarget);
    const hintBtn = body.querySelector('#dlHintBtn');
    if (hintBtn) {
      hintBtn.addEventListener('click', () => {
        if (!currentTarget || locked) return;
        const fb = body.querySelector('#dlFeedback');
        fb.className = 'quiz-feedback';
        fb.innerHTML = '';
        const mnEl = document.createElement('span');
        mnEl.className = 'mnemonic-hint';
        fb.appendChild(mnEl);
        MT.ui.playWithSyllables(currentTarget, MT.MORSE[currentTarget], mnEl, { noise: false });
      });
    }
    playTarget();
  }

  function renderGroupsStage(body) {
    const unlocked = MT.ui.getUnlockedChars();
    let g = '';
    for (let i = 0; i < 4; i++) g += MT.ui.weightedPick(unlocked, null, 'listen', { boostNew: true });
    currentGroups = [g];

    body.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:10px;">
          <span class="muted">Примите группу из 4 знаков:</span>
          <button type="button" class="btn small primary" id="dlGrpPlay">▶ Повторить</button>
        </div>
        <input id="dlGrpInp" class="text-input" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="XXXX">
        <div id="dlGrpFb" class="muted" style="margin-top:8px;"></div>
        <div style="margin-top:10px; display:flex; justify-content:flex-end;">
          <button type="button" class="btn small primary" id="dlGrpCheck">Проверить</button>
        </div>
      </div>
    `;
    body.querySelector('#dlGrpPlay').addEventListener('click', () => {
      MT.audio.playText(currentGroups[0], { noise: true });
    });
    body.querySelector('#dlGrpCheck').addEventListener('click', () => {
      const got = body.querySelector('#dlGrpInp').value.toUpperCase().replace(/\s+/g, '');
      const exp = currentGroups[0];
      let r = 0;
      for (let i = 0; i < exp.length; i++) {
        if (MT.record('listen', exp[i], got[i] || '', { koch: true })) r += 1;
      }
      totalQuestions += exp.length;
      totalRight += r;
      const fb = body.querySelector('#dlGrpFb');
      fb.style.color = r === exp.length ? 'var(--ok)' : 'var(--warn)';
      fb.textContent = `Правильно ${r} из ${exp.length} (эталон: ${exp})`;
      timer = setTimeout(() => { if (root) advance(); }, 1200);
    });
    MT.audio.playText(currentGroups[0], { noise: true });
    setTimeout(() => { const inp = body.querySelector('#dlGrpInp'); if (inp) inp.focus(); }, 20);
  }

  function echoDown() {
    if (keyIsDown || locked || !root) return;
    const st = STAGES[stageIdx];
    if (!st || st.id !== 'echo') return;
    keyIsDown = true;
    clearTimeout(keyCharTimer);
    keyDownAt = performance.now();
    const btn = root.querySelector('#dlEchoKey');
    if (btn) btn.classList.add('pressed');
    MT.audio.keyDown();
  }

  function echoUp() {
    if (!keyIsDown) return;
    keyIsDown = false;
    const btn = root ? root.querySelector('#dlEchoKey') : null;
    if (btn) btn.classList.remove('pressed');
    MT.audio.keyUp();

    const dur = (performance.now() - keyDownAt) / 1000;
    const dot = MT.clamp(MT.state.keyer.dotEst || 0.08, 0.045, 0.16);
    keyBuf += dur < dot * 1.75 ? '.' : '-';
    const bufEl = root ? root.querySelector('#dlEchoBuf') : null;
    if (bufEl) bufEl.textContent = keyBuf.replace(/\./g, '·').replace(/-/g, '—');

    keyCharTimer = setTimeout(() => {
      if (!root || !keyBuf) return;
      const got = MT.REVERSE[keyBuf] || '?';
      keyBuf = '';
      const bufEl2 = root.querySelector('#dlEchoBuf');
      if (bufEl2) bufEl2.textContent = '';
      const ok = MT.record('key', currentTarget, got, { koch: false });
      totalQuestions += 1;
      if (ok) {
        locked = true;
        totalRight += 1;
        const fb = root.querySelector('#dlEchoFb');
        if (fb) {
          fb.style.color = 'var(--ok)';
          fb.textContent = `Верно! ${currentTarget}`;
        }
        timer = setTimeout(() => { if (root) advance(); }, 850);
      } else {
        const fb = root.querySelector('#dlEchoFb');
        if (fb) {
          fb.style.color = 'var(--bad)';
          fb.textContent = `Передано ${got}, нужно ${currentTarget} (${MT.MORSE[currentTarget]}) — попробуйте ещё раз`;
        }
      }
    }, Math.max(300, dot * 3.5 * 1000));
  }

  function renderEchoStage(body) {
    locked = false;
    keyIsDown = false;
    keyBuf = '';
    const unlocked = MT.ui.getUnlockedChars();
    currentTarget = MT.ui.weightedPick(unlocked, currentTarget, 'key', { boostNew: false });
    body.innerHTML = `
      <div class="card" style="text-align:center;">
        <div class="muted" style="margin-bottom:8px;">Услышьте символ и повторите его ключом</div>
        <div class="row" style="justify-content:center; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn small primary" id="dlEchoPlay">▶ Повторить</button>
          <button type="button" class="btn small" id="dlEchoSkip">Пропустить →</button>
        </div>
        <div id="dlEchoBuf" style="font-size:24px; color:var(--accent); min-height:30px; margin-top:8px;"></div>
        <div id="dlEchoFb" class="muted" style="min-height:20px; font-weight:700;"></div>
      </div>
      <button type="button" class="morse-key-btn" id="dlEchoKey">ДЕРЖИТЕ ДЛЯ СИГНАЛА<br><span style="font-size:12px; color:var(--muted);">или Пробел</span></button>
    `;
    body.querySelector('#dlEchoPlay').addEventListener('click', () => {
      MT.audio.playCode(MT.MORSE[currentTarget], { noise: false });
    });
    body.querySelector('#dlEchoSkip').addEventListener('click', () => {
      if (locked) return;
      clearTimeout(keyCharTimer);
      keyBuf = '';
      advance();
    });
    const kBtn = body.querySelector('#dlEchoKey');
    kBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (kBtn.setPointerCapture) kBtn.setPointerCapture(e.pointerId);
      echoDown();
    });
    kBtn.addEventListener('pointerup', (e) => { e.preventDefault(); echoUp(); });
    kBtn.addEventListener('pointercancel', () => echoUp());
    kBtn.addEventListener('contextmenu', (e) => e.preventDefault());
    MT.audio.playCode(MT.MORSE[currentTarget], { noise: false });
  }

  function renderDone(fromSaved) {
    keyIsDown = false;
    locked = true;
    MT.audio.keyUp();
    MT.audio.stop();

    let mins, pct, right, total;
    if (fromSaved && MT.state.dailyLesson && MT.state.dailyLesson.date === MT.dateKey(new Date())) {
      mins = MT.state.dailyLesson.mins;
      pct = MT.state.dailyLesson.pct;
      right = MT.state.dailyLesson.right;
      total = MT.state.dailyLesson.total;
    } else {
      mins = Math.max(0.1, (Date.now() - startedAt) / 60000).toFixed(1);
      pct = totalQuestions > 0 ? Math.round((totalRight / totalQuestions) * 100) : 0;
      right = totalRight;
      total = totalQuestions;
      MT.state.dailyLesson = { date: MT.dateKey(new Date()), mins, pct, right, total };
      MT.state.records.dailyLessons = (MT.state.records.dailyLessons || 0) + 1;
      MT.save();
      MT.checkAchievements();
    }

    root.innerHTML = `
      <div class="card" style="text-align:center; padding:24px 16px;">
        <div style="font-size:40px;">🎉</div>
        <h2 style="margin:8px 0 4px;">Урок дня завершён!</h2>
        <div class="muted" style="margin-bottom:14px;">Время: ${mins} мин · Точность: ${pct}% (${right}/${total})</div>
        <button type="button" class="btn primary" id="dlAgainBtn">Пройти ещё раз</button>
      </div>
    `;
    root.querySelector('#dlAgainBtn').addEventListener('click', resetLesson);
  }

  function renderStage() {
    if (!root) return;
    clearTimeout(timer);
    clearTimeout(keyCharTimer);
    if (stageIdx >= STAGES.length) {
      renderDone();
      return;
    }
    root.innerHTML = renderHeaderHtml() + '<div id="dlBody"></div>';
    const body = root.querySelector('#dlBody');
    const st = STAGES[stageIdx];
    const unlocked = MT.ui.getUnlockedChars();
    if (st.id === 'warmup') renderQuizStage(body, unlocked, false);
    else if (st.id === 'focus') renderQuizStage(body, unlocked, true);
    else if (st.id === 'groups') renderGroupsStage(body);
    else if (st.id === 'conf') renderQuizStage(body, confGroup, false);
    else if (st.id === 'echo') renderEchoStage(body);
  }

  MT.modes.learn_daily = {
    mount(container) {
      root = container;
      const today = MT.dateKey(new Date());
      if (MT.state.dailyLesson && MT.state.dailyLesson.date === today) {
        stageIdx = STAGES.length;
        renderDone(true);
      } else if (startedAt > 0 && stageIdx < STAGES.length) {
        renderStage();
      } else {
        resetLesson();
      }
    },
    unmount() {
      clearTimeout(timer);
      clearTimeout(keyCharTimer);
      keyIsDown = false;
      MT.audio.keyUp();
      MT.audio.stop();
      root = null;
    },
    onKey(e, type) {
      if (!root) return;
      if (e.code === 'Space') {
        if (type === 'up' && keyIsDown) {
          e.preventDefault();
          echoUp();
          return;
        }
        const st = STAGES[stageIdx];
        if (st && st.id === 'echo' && type === 'down' && !e.repeat) {
          e.preventDefault();
          echoDown();
        }
      }
    }
  };
})(window.MT = window.MT || {});
