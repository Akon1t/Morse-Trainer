(function (MT) {
  'use strict';

  MT.modes = MT.modes || {};

  let root = null;

  function render() {
    if (!root) return;
    const s = MT.state.settings;
    root.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:10px;">
          <div style="font-weight:700; font-size:16px;">Настройки</div>
          <button type="button" class="btn small primary" id="setTestSoundBtn">▶ Тест звука</button>
        </div>

        <div class="setting-row">
          <label><span>Скорость знаков (WPM)</span><span id="valWpm">${s.wpm}</span></label>
          <input type="range" id="setWpm" min="5" max="30" step="1" value="${s.wpm}">
        </div>
        <div class="setting-row">
          <label><span>Паузы (Farnsworth)</span><span id="valFarns">${s.farnsworth}</span></label>
          <input type="range" id="setFarns" min="5" max="${s.wpm}" step="1" value="${s.farnsworth}">
        </div>
        <div class="setting-row">
          <label><span>Частота тона</span><span id="valFreq">${s.freq} Гц</span></label>
          <input type="range" id="setFreq" min="400" max="1000" step="20" value="${s.freq}">
        </div>
        <div class="setting-row">
          <label><span>Громкость</span><span id="valVol">${Math.round(s.volume * 100)}%</span></label>
          <input type="range" id="setVol" min="0" max="100" step="5" value="${Math.round(s.volume * 100)}">
        </div>
      </div>

      <div class="card">
        <div style="font-weight:700; font-size:15px; margin-bottom:10px;">Вывод сигнала</div>
        <label class="toggle-row">
          <span>Звук</span>
          <input type="checkbox" id="setSound" ${s.sound ? 'checked' : ''}>
        </label>
        <label class="toggle-row">
          <span>Вибрация <span class="muted">(не работает на iPhone)</span></span>
          <input type="checkbox" id="setVibrate" ${s.vibrate ? 'checked' : ''}>
        </label>
        <label class="toggle-row">
          <span>Лампа <span class="muted">(визуальный сигнал)</span></span>
          <input type="checkbox" id="setFlash" ${s.flash ? 'checked' : ''}>
        </label>
        <div class="muted" style="font-size:12px; color:var(--warn); margin-top:4px;">
          Осторожно: мигание индикатора может не подходить при светочувствительной эпилепсии.
        </div>
      </div>

      <div class="card">
        <div style="font-weight:700; font-size:15px; margin-bottom:10px;">Эфир</div>
        <div class="setting-row">
          <label><span>Шум эфира</span><span id="valNoise">${s.noise}%</span></label>
          <input type="range" id="setNoise" min="0" max="100" step="5" value="${s.noise}">
        </div>
        <label class="toggle-row">
          <span>Замирания сигнала (QSB)</span>
          <input type="checkbox" id="setQsb" ${s.qsb ? 'checked' : ''}>
        </label>
        <div class="setting-row" style="margin-top:8px;">
          <label><span>Глубина QSB</span><span id="valQsbDepth">${Math.round(s.qsbDepth * 100)}%</span></label>
          <input type="range" id="setQsbDepth" min="10" max="90" step="5" value="${Math.round(s.qsbDepth * 100)}">
        </div>
      </div>

      <div class="card">
        <div style="font-weight:700; font-size:15px; margin-bottom:10px;">Обучение</div>
        <div class="row" style="margin-bottom:8px;">
          <span>Уровень напевки</span>
          <select id="setDifficulty">
            <option value="easy" ${s.difficulty !== 'hard' ? 'selected' : ''}>Лёгкий (авто-напевка)</option>
            <option value="hard" ${s.difficulty === 'hard' ? 'selected' : ''}>Сложный (скрыта)</option>
          </select>
        </div>
        <label class="toggle-row">
          <span>Режим «Только звук» <span class="muted">(скрыть код до ответа)</span></span>
          <input type="checkbox" id="setAudioOnly" ${s.audioOnly ? 'checked' : ''}>
        </label>
        <label class="toggle-row">
          <span>Автоповышение скорости <span class="muted">(при ≥ 90%)</span></span>
          <input type="checkbox" id="setAutoSpeed" ${s.autoSpeed ? 'checked' : ''}>
        </label>
        <label class="toggle-row">
          <span>Напевка по слогам после ответа</span>
          <input type="checkbox" id="setSyllableEcho" ${s.syllableEcho !== false ? 'checked' : ''}>
        </label>
      </div>

      <div class="card">
        <div style="font-weight:700; font-size:15px; margin-bottom:10px;">Ключ и цель</div>
        <label class="toggle-row">
          <span>Адаптивный порог ключа</span>
          <input type="checkbox" id="setAdaptive" ${s.adaptiveKey ? 'checked' : ''}>
        </label>
        <div style="margin:8px 0 12px;">
          <button type="button" class="btn small" id="resetCalibBtn">Сбросить калибровку (${Math.round(1.2 / MT.state.keyer.dotEst)} WPM)</button>
        </div>
        <div class="row">
          <span>Дневная цель</span>
          <select id="setGoal">
            ${[5, 10, 15, 20, 30].map(m => `<option value="${m}" ${s.dailyGoalMin === m ? 'selected' : ''}>${m} мин</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="card">
        <div style="font-weight:700; font-size:15px; margin-bottom:8px;">Установка приложения (PWA)</div>
        <div id="pwaInstallSlot"></div>
      </div>
    `;

    root.querySelector('#setTestSoundBtn').addEventListener('click', () => {
      MT.audio.playText('CQ', { noise: true });
    });

    const wpmEl = root.querySelector('#setWpm');
    const fwEl = root.querySelector('#setFarns');
    wpmEl.addEventListener('input', (e) => {
      s.wpm = Number(e.target.value);
      fwEl.max = String(s.wpm);
      if (s.farnsworth > s.wpm) {
        s.farnsworth = s.wpm;
        fwEl.value = String(s.farnsworth);
      }
      root.querySelector('#valWpm').textContent = String(s.wpm);
      root.querySelector('#valFarns').textContent = String(s.farnsworth);
      MT.save();
    });
    fwEl.addEventListener('input', (e) => {
      s.farnsworth = Math.min(Number(e.target.value), s.wpm);
      root.querySelector('#valFarns').textContent = String(s.farnsworth);
      MT.save();
    });
    root.querySelector('#setFreq').addEventListener('input', (e) => {
      s.freq = Number(e.target.value);
      root.querySelector('#valFreq').textContent = `${s.freq} Гц`;
      MT.save();
    });
    root.querySelector('#setVol').addEventListener('input', (e) => {
      s.volume = Number(e.target.value) / 100;
      root.querySelector('#valVol').textContent = `${Math.round(s.volume * 100)}%`;
      MT.save();
    });
    root.querySelector('#setSound').addEventListener('change', (e) => { s.sound = e.target.checked; MT.save(); });
    root.querySelector('#setVibrate').addEventListener('change', (e) => { s.vibrate = e.target.checked; MT.save(); });
    root.querySelector('#setFlash').addEventListener('change', (e) => {
      s.flash = e.target.checked;
      MT.save();
      MT.ui.lamp(false);
    });
    root.querySelector('#setNoise').addEventListener('input', (e) => {
      s.noise = Number(e.target.value);
      root.querySelector('#valNoise').textContent = `${s.noise}%`;
      MT.save();
    });
    root.querySelector('#setQsb').addEventListener('change', (e) => { s.qsb = e.target.checked; MT.save(); });
    root.querySelector('#setQsbDepth').addEventListener('input', (e) => {
      s.qsbDepth = Number(e.target.value) / 100;
      root.querySelector('#valQsbDepth').textContent = `${Math.round(s.qsbDepth * 100)}%`;
      MT.save();
    });
    root.querySelector('#setDifficulty').addEventListener('change', (e) => { s.difficulty = e.target.value; MT.save(); });
    root.querySelector('#setAudioOnly').addEventListener('change', (e) => { s.audioOnly = e.target.checked; MT.save(); });
    root.querySelector('#setAutoSpeed').addEventListener('change', (e) => { s.autoSpeed = e.target.checked; MT.save(); });
    root.querySelector('#setSyllableEcho').addEventListener('change', (e) => { s.syllableEcho = e.target.checked; MT.save(); });
    root.querySelector('#setAdaptive').addEventListener('change', (e) => { s.adaptiveKey = e.target.checked; MT.save(); });
    root.querySelector('#resetCalibBtn').addEventListener('click', (e) => {
      MT.state.keyer.dotEst = 0.08;
      MT.save();
      e.target.textContent = `Сбросить калибровку (${Math.round(1.2 / MT.state.keyer.dotEst)} WPM)`;
      MT.ui.toast('Калибровка ключа сброшена');
    });
    root.querySelector('#setGoal').addEventListener('change', (e) => {
      s.dailyGoalMin = Number(e.target.value);
      MT.save();
      MT.ui.updateHeader();
    });

    if (MT.pwa && MT.pwa.renderInstallBlock) {
      MT.pwa.renderInstallBlock(root.querySelector('#pwaInstallSlot'));
    }
  }

  MT.modes.settings = {
    mount(container) {
      root = container;
      render();
    },
    unmount() {
      root = null;
    }
  };
})(window.MT = window.MT || {});
