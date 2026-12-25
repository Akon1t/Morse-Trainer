(function (MT) {
  'use strict';

  MT.modes = MT.modes || {};

  let root = null;
  let target = '';
  let decoded = '';
  let buffer = '';
  let hadErrorInTask = false;

  // Straight key state
  let pressedAt = 0;
  let lastReleaseAt = 0;
  let isDown = false;
  let charTimer = null;
  let spaceTimer = null;
  let nextTimer = null;
  let dashPreviewTimer = null;

  // Rhythm tracking
  let rhythmMarks = [];
  let rhythmSpaces = [];

  // Iambic keyer state
  let ditHeld = false;
  let dahHeld = false;
  let sending = false;
  let lastElem = null; // '.' | '-'
  let memElem = null;  // '.' | '-'
  let iambicTimer = null;

  function clearTimers() {
    clearTimeout(charTimer);
    clearTimeout(spaceTimer);
    clearTimeout(nextTimer);
    clearTimeout(iambicTimer);
    clearTimeout(dashPreviewTimer);
    charTimer = null;
    spaceTimer = null;
    nextTimer = null;
    iambicTimer = null;
    dashPreviewTimer = null;
  }

  function currentDotSec() {
    if (MT.state.ui.keyerType === 'iambic' || !MT.state.settings.adaptiveKey) {
      return 1.2 / MT.state.settings.wpm;
    }
    return MT.clamp(MT.state.keyer.dotEst || 0.08, 0.045, 0.16);
  }

  function dashThresholdSec() {
    return currentDotSec() * 1.75;
  }

  function currentPaceWpm() {
    return Math.round(1.2 / currentDotSec());
  }

  function makeTarget() {
    const unlocked = MT.ui.getUnlockedChars();
    const len = unlocked.length >= 6 && Math.random() < 0.4 ? (2 + Math.floor(Math.random() * 2)) : 1;
    let s = '';
    for (let i = 0; i < len; i++) {
      s += MT.ui.weightedPick(unlocked, null, 'key');
    }
    return s;
  }

  function updateOutput() {
    if (!root) return;
    const dec = root.querySelector('#keyDecoded');
    const buf = root.querySelector('#keyBuffer');
    const pace = root.querySelector('#keyPace');
    if (dec) dec.textContent = decoded;
    if (buf) buf.textContent = buffer.replace(/\./g, '·').replace(/-/g, '—');
    if (pace) pace.textContent = `Ваш темп: ~${currentPaceWpm()} WPM`;
  }

  function renderRhythmBox() {
    if (!root) return;
    const box = root.querySelector('#rhythmBox');
    if (!box) return;
    if (!rhythmMarks.length) {
      box.innerHTML = '';
      return;
    }
    const analysis = MT.analyzeRhythm(rhythmMarks, rhythmSpaces, currentDotSec());
    const maxDur = Math.max(0.15, ...rhythmMarks.map(m => m.dur));
    const bars = rhythmMarks.slice(-16).map(m => {
      const w = Math.max(8, Math.round((m.dur / maxDur) * 44));
      return `<span class="rhythm-bar ${m.elem === '.' ? 'dot' : 'dash'}" style="width:${w}px;" title="${(m.dur * 1000).toFixed(0)} мс"></span>`;
    }).join('');
    const ratioText = analysis.ratio !== null ? `Тире/точка: ${analysis.ratio.toFixed(1)}× (норма 3×)` : 'Ритм:';
    box.innerHTML = `
      <div class="rhythm-strip">${bars}</div>
      <div class="muted" style="font-size:12px; margin-top:4px;">${ratioText} · ${analysis.tips.join('; ')}</div>
    `;
  }

  function commitBuffer() {
    if (!buffer) return;
    const got = MT.REVERSE[buffer] || '?';
    buffer = '';
    renderRhythmBox();

    if ((MT.state.ui.keyMode === 'task' || MT.state.ui.keyMode === 'echo') && target) {
      const pos = decoded.length;
      const expected = target[pos];
      if (!expected) {
        updateOutput();
        return;
      }
      const resEl = root ? root.querySelector('#keyTaskResult') : null;
      const ok = MT.record('key', expected, got, { koch: false });
      if (ok) {
        decoded += got;
        if (resEl) {
          resEl.style.color = 'var(--ok)';
          resEl.textContent = decoded === target ? 'Отлично!' : 'Верно!';
        }
        updateOutput();
        if (decoded === target) {
          const pace = currentPaceWpm();
          if (!hadErrorInTask && pace > MT.state.records.keyWpm) {
            MT.state.records.keyWpm = pace;
            MT.save();
            MT.checkAchievements();
          }
          nextTimer = setTimeout(() => {
            if (root && (MT.state.ui.keyMode === 'task' || MT.state.ui.keyMode === 'echo')) nextTask();
          }, 950);
        }
      } else {
        hadErrorInTask = true;
        if (resEl) {
          resEl.style.color = 'var(--bad)';
          const gotCode = MT.MORSE[got] || '—';
          const expCode = MT.MORSE[expected] || '';
          resEl.textContent = `Передано ${got} (${gotCode}), нужно ${expected} (${expCode})`;
        }
        updateOutput();
      }
    } else {
      decoded += got;
      updateOutput();
    }
  }

  function nextTask() {
    clearTimeout(nextTimer);
    clearTimeout(charTimer);
    clearTimeout(spaceTimer);
    target = makeTarget();
    decoded = '';
    buffer = '';
    hadErrorInTask = false;
    rhythmMarks = [];
    rhythmSpaces = [];
    lastReleaseAt = 0;
    if (!root) return;
    const isEcho = MT.state.ui.keyMode === 'echo';
    const tEl = root.querySelector('#keyTargetText');
    const hEl = root.querySelector('#keyTargetHint');
    const rEl = root.querySelector('#keyTaskResult');
    if (tEl) tEl.textContent = isEcho ? '???' : target;
    if (hEl) hEl.innerHTML = '';
    if (rEl) rEl.textContent = '';
    renderRhythmBox();
    updateOutput();
    if (isEcho && target) {
      MT.audio.playText(target, { noise: false });
    }
  }

  // Straight key handlers
  function straightDown() {
    if (isDown) return;
    isDown = true;
    clearTimeout(charTimer);
    clearTimeout(spaceTimer);
    const now = performance.now();
    if (lastReleaseAt > 0) {
      const gapSec = (now - lastReleaseAt) / 1000;
      if (gapSec < 2.5) {
        rhythmSpaces.push({ kind: buffer ? 'intra' : 'char', dur: gapSec });
        if (rhythmSpaces.length > 30) rhythmSpaces.shift();
      }
    }
    pressedAt = now;
    const btn = root ? root.querySelector('#morseKeyBtn') : null;
    if (btn) {
      btn.classList.add('pressed');
      btn.classList.remove('is-dash');
      clearTimeout(dashPreviewTimer);
      dashPreviewTimer = setTimeout(() => {
        if (isDown && btn) btn.classList.add('is-dash');
      }, dashThresholdSec() * 1000);
    }
    MT.audio.keyDown();
    MT.touchActivity();
  }

  function straightUp() {
    if (!isDown) return;
    isDown = false;
    clearTimeout(dashPreviewTimer);
    const btn = root ? root.querySelector('#morseKeyBtn') : null;
    if (btn) {
      btn.classList.remove('pressed');
      btn.classList.remove('is-dash');
    }
    MT.audio.keyUp();

    const durSec = Math.max(0.01, (performance.now() - pressedAt) / 1000);
    lastReleaseAt = performance.now();
    const thresh = dashThresholdSec();
    const sym = durSec < thresh ? '.' : '-';

    if (MT.state.settings.adaptiveKey) {
      let dotEst = MT.clamp(MT.state.keyer.dotEst || 0.08, 0.045, 0.16);
      if (sym === '.') {
        if (durSec <= 0.14) {
          dotEst = 0.85 * dotEst + 0.15 * durSec;
        }
      } else {
        dotEst = 0.85 * dotEst + 0.15 * MT.clamp(durSec / 3, 0.045, 0.16);
      }
      MT.state.keyer.dotEst = MT.clamp(dotEst, 0.045, 0.16);
      MT.save();
    }

    buffer += sym;
    rhythmMarks.push({ elem: sym, dur: durSec });
    if (rhythmMarks.length > 24) rhythmMarks.shift();
    updateOutput();

    const dot = currentDotSec();
    const charWaitMs = MT.clamp(3 * dot, 0.2, 1.5) * 1000;
    const spaceWaitMs = MT.clamp(7 * dot, 0.5, 3) * 1000;

    charTimer = setTimeout(() => {
      commitBuffer();
    }, charWaitMs);

    if (MT.state.ui.keyMode === 'free') {
      spaceTimer = setTimeout(() => {
        if (decoded && !decoded.endsWith(' ')) {
          decoded += ' ';
          updateOutput();
        }
      }, spaceWaitMs);
    }
  }

  // Iambic keyer loop
  function iambicLoop() {
    if (sending || !root) return;
    let next = null;
    if (ditHeld && dahHeld) {
      next = lastElem === '.' ? '-' : '.';
      memElem = null;
    } else if (memElem) {
      next = memElem;
      memElem = null;
    } else if (ditHeld) {
      next = '.';
    } else if (dahHeld) {
      next = '-';
    }

    const dot = 1.2 / MT.state.settings.wpm;
    if (!next) {
      // Gap after end of last element (already waited 1 dot)
      clearTimeout(charTimer);
      clearTimeout(spaceTimer);
      charTimer = setTimeout(() => commitBuffer(), Math.max(120, dot * 2 * 1000));
      if (MT.state.ui.keyMode === 'free') {
        spaceTimer = setTimeout(() => {
          if (decoded && !decoded.endsWith(' ')) {
            decoded += ' ';
            updateOutput();
          }
        }, Math.max(400, dot * 6 * 1000));
      }
      return;
    }

    clearTimeout(charTimer);
    clearTimeout(spaceTimer);
    sending = true;
    lastElem = next;
    buffer += next;
    updateOutput();
    MT.touchActivity();

    const dur = next === '.' ? dot : dot * 3;
    const sched = { elements: [{ t: 0, dur }], total: dur };
    MT.audio.play(sched, { noise: false });

    iambicTimer = setTimeout(() => {
      sending = false;
      iambicLoop();
    }, (dur + dot) * 1000);
  }

  function paddleDown(sym) {
    if (sym === '.') {
      if (ditHeld) return;
      ditHeld = true;
      if (sending && lastElem === '-') memElem = '.';
      const b = root ? root.querySelector('#paddleDit') : null;
      if (b) b.classList.add('pressed');
    } else {
      if (dahHeld) return;
      dahHeld = true;
      if (sending && lastElem === '.') memElem = '-';
      const b = root ? root.querySelector('#paddleDah') : null;
      if (b) b.classList.add('pressed');
    }
    iambicLoop();
  }

  function paddleUp(sym) {
    if (sym === '.') {
      ditHeld = false;
      const b = root ? root.querySelector('#paddleDit') : null;
      if (b) b.classList.remove('pressed');
    } else {
      dahHeld = false;
      const b = root ? root.querySelector('#paddleDah') : null;
      if (b) b.classList.remove('pressed');
    }
  }

  function render() {
    if (!root) return;
    const keyerType = MT.state.ui.keyerType === 'iambic' ? 'iambic' : 'straight';
    const keyMode = ['task', 'echo', 'free'].includes(MT.state.ui.keyMode) ? MT.state.ui.keyMode : 'task';
    const isTaskLike = keyMode === 'task' || keyMode === 'echo';

    root.innerHTML = `
      <div class="mode-switch" style="margin-bottom:8px;">
        <button type="button" class="mode-switch-btn ${keyerType === 'straight' ? 'active' : ''}" data-ktype="straight">Прямой ключ</button>
        <button type="button" class="mode-switch-btn ${keyerType === 'iambic' ? 'active' : ''}" data-ktype="iambic">Ямбический</button>
      </div>
      <div class="mode-switch three" style="margin-bottom:10px;">
        <button type="button" class="mode-switch-btn ${keyMode === 'task' ? 'active' : ''}" data-kmode="task">Задание</button>
        <button type="button" class="mode-switch-btn ${keyMode === 'echo' ? 'active' : ''}" data-kmode="echo">Эхо</button>
        <button type="button" class="mode-switch-btn ${keyMode === 'free' ? 'active' : ''}" data-kmode="free">Свободный</button>
      </div>

      <div class="card key-target" id="keyTaskCard" style="display:${isTaskLike ? 'block' : 'none'};">
        <div class="muted">${keyMode === 'echo' ? 'Услышьте и повторите ключом:' : 'Передайте ключом:'}</div>
        <div class="key-target-text" id="keyTargetText">${keyMode === 'echo' ? '???' : (target || '')}</div>
        <div class="key-target-hint" id="keyTargetHint"></div>
        <div class="row" style="justify-content:center; margin-top:8px; flex-wrap:wrap; gap:8px;">
          <button class="btn small" id="keyPlayTargetBtn" type="button">▶ Послушать</button>
          <button class="btn small" id="keyShowHintBtn" type="button">${keyMode === 'echo' ? 'Показать' : 'Подсказка'}</button>
          <button class="btn small" id="keyNextTaskBtn" type="button">Далее →</button>
        </div>
      </div>

      <div class="key-output">
        <div class="key-decoded" id="keyDecoded" aria-live="polite"></div>
        <div class="row">
          <div class="key-buffer" id="keyBuffer"></div>
          <span class="muted" id="keyPace" style="white-space:nowrap;">Ваш темп: ~${currentPaceWpm()} WPM</span>
        </div>
        <div class="key-result" id="keyTaskResult"></div>
        <div id="rhythmBox" class="rhythm-box"></div>
      </div>

      ${keyerType === 'straight' ? `
        <button class="morse-key-btn" id="morseKeyBtn" type="button">
          ДЕРЖИТЕ ДЛЯ СИГНАЛА<br>
          <span style="font-size:12px; font-weight:600; color:var(--muted);">или клавиша Пробел</span>
        </button>
      ` : `
        <div class="paddle-row">
          <button class="morse-paddle-btn" id="paddleDit" type="button">·<br><span>← / Z</span></button>
          <button class="morse-paddle-btn" id="paddleDah" type="button">—<br><span>→ / X</span></button>
        </div>
      `}

      <div class="row">
        <span class="muted">${keyerType === 'straight' ? 'Коротко = точка · Длинно = тире' : 'Удерживайте оба рычага для чередования'}</span>
        <button class="btn small" id="keyClearBtn" type="button">Очистить</button>
      </div>
    `;

    root.querySelectorAll('[data-ktype]').forEach(btn => {
      btn.addEventListener('click', () => {
        clearTimers();
        sending = false; ditHeld = false; dahHeld = false; isDown = false;
        MT.audio.stop(); MT.audio.keyUp();
        MT.state.ui.keyerType = btn.dataset.ktype;
        MT.save();
        render();
      });
    });

    root.querySelectorAll('[data-kmode]').forEach(btn => {
      btn.addEventListener('click', () => {
        clearTimers();
        decoded = ''; buffer = '';
        MT.state.ui.keyMode = btn.dataset.kmode;
        MT.save();
        render();
      });
    });

    if (isTaskLike && !target) nextTask();
    updateOutput();
    renderRhythmBox();

    root.querySelector('#keyClearBtn').addEventListener('click', () => {
      clearTimers();
      decoded = ''; buffer = '';
      rhythmMarks = []; rhythmSpaces = []; lastReleaseAt = 0;
      const rEl = root.querySelector('#keyTaskResult');
      if (rEl) rEl.textContent = '';
      renderRhythmBox();
      updateOutput();
    });

    root.querySelector('#keyNextTaskBtn').addEventListener('click', nextTask);
    root.querySelector('#keyPlayTargetBtn').addEventListener('click', () => {
      if (target) MT.audio.playText(target, { noise: false });
    });
    root.querySelector('#keyShowHintBtn').addEventListener('click', () => {
      if (MT.state.ui.keyMode === 'echo') {
        const tEl = root.querySelector('#keyTargetText');
        if (tEl) tEl.textContent = target;
      }
      const hint = root.querySelector('#keyTargetHint');
      if (!hint) return;
      hint.innerHTML = '';
      for (let i = 0; i < target.length; i++) {
        hint.appendChild(MT.ui.morseVisual(MT.MORSE[target[i]], 'sm'));
        if (i < target.length - 1) {
          const sp = document.createElement('span');
          sp.style.display = 'inline-block';
          sp.style.width = '12px';
          hint.appendChild(sp);
        }
      }
    });

    if (keyerType === 'straight') {
      const kBtn = root.querySelector('#morseKeyBtn');
      kBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (kBtn.setPointerCapture) kBtn.setPointerCapture(e.pointerId);
        straightDown();
      });
      kBtn.addEventListener('pointerup', (e) => { e.preventDefault(); straightUp(); });
      kBtn.addEventListener('pointercancel', () => straightUp());
      kBtn.addEventListener('contextmenu', (e) => e.preventDefault());
    } else {
      const dit = root.querySelector('#paddleDit');
      const dah = root.querySelector('#paddleDah');
      dit.addEventListener('pointerdown', (e) => { e.preventDefault(); if (dit.setPointerCapture) dit.setPointerCapture(e.pointerId); paddleDown('.'); });
      dit.addEventListener('pointerup', (e) => { e.preventDefault(); paddleUp('.'); });
      dit.addEventListener('pointercancel', () => paddleUp('.'));
      dit.addEventListener('contextmenu', (e) => e.preventDefault());

      dah.addEventListener('pointerdown', (e) => { e.preventDefault(); if (dah.setPointerCapture) dah.setPointerCapture(e.pointerId); paddleDown('-'); });
      dah.addEventListener('pointerup', (e) => { e.preventDefault(); paddleUp('-'); });
      dah.addEventListener('pointercancel', () => paddleUp('-'));
      dah.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  MT.modes.keyer = {
    mount(container) {
      root = container;
      render();
    },
    unmount() {
      clearTimers();
      isDown = false; ditHeld = false; dahHeld = false; sending = false;
      MT.audio.keyUp();
      MT.audio.stop();
      root = null;
    },
    onKey(e, type) {
      if (!root) return;
      if (MT.state.ui.keyerType === 'iambic') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyZ') {
          e.preventDefault();
          if (type === 'down' && !e.repeat) paddleDown('.');
          else if (type === 'up') paddleUp('.');
        } else if (e.code === 'ArrowRight' || e.code === 'KeyX') {
          e.preventDefault();
          if (type === 'down' && !e.repeat) paddleDown('-');
          else if (type === 'up') paddleUp('-');
        }
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (type === 'down' && !e.repeat) straightDown();
        else if (type === 'up') straightUp();
      }
    }
  };
})(window.MT = window.MT || {});
