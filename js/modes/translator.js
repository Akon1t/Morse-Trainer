(function (MT) {
  'use strict';

  MT.modes = MT.modes || {};

  let root = null;
  let dir = 't2m'; // 't2m' | 'm2t'

  function getTextSide() {
    if (!root) return '';
    const inp = root.querySelector('#trInput').value;
    if (dir === 't2m') return inp;
    return MT.decodeMorse(inp);
  }

  function update() {
    if (!root) return;
    const inp = root.querySelector('#trInput').value;
    const out = root.querySelector('#trOutput');
    const warn = root.querySelector('#trWarn');

    if (dir === 't2m') {
      const res = MT.encodeText(inp);
      out.value = res.morse;
      if (res.skipped.length) {
        warn.style.display = 'block';
        warn.textContent = `Пропущены символы: ${res.skipped.join(' ')}`;
      } else {
        warn.style.display = 'none';
      }
    } else {
      out.value = MT.decodeMorse(inp);
      warn.style.display = 'none';
    }
  }

  function render() {
    if (!root) return;
    const isT2M = dir === 't2m';
    root.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:10px;">
          <strong id="trDirLabel">${isT2M ? 'Текст → Морзе' : 'Морзе → Текст'}</strong>
          <button type="button" class="btn small" id="trSwapBtn">⇄ Поменять</button>
        </div>
        <textarea id="trInput" class="text-area" rows="3"
          autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false"
          placeholder="${isT2M ? 'Например: CQ DE R3ABC 73' : 'Например: -.-. --.- / -.. .'}"></textarea>
        <div class="muted" id="trWarn" style="display:none; color:var(--warn); margin-top:6px;"></div>
      </div>

      <div class="card">
        <div class="muted" style="margin-bottom:6px;">Результат:</div>
        <textarea id="trOutput" class="text-area" rows="3" readonly></textarea>
        <div class="row" style="margin-top:10px; flex-wrap:wrap; gap:8px;">
          <div style="display:flex; gap:8px;">
            <button type="button" class="btn primary small" id="trPlayBtn">▶ Слушать</button>
            <button type="button" class="btn small" id="trStopBtn">■ Стоп</button>
          </div>
          <div style="display:flex; gap:8px;">
            <button type="button" class="btn small" id="trCopyBtn">Копировать</button>
            <button type="button" class="btn small" id="trWavBtn">Скачать WAV</button>
          </div>
        </div>
      </div>
    `;

    root.querySelector('#trInput').addEventListener('input', update);
    root.querySelector('#trSwapBtn').addEventListener('click', () => {
      const prevOut = root.querySelector('#trOutput').value;
      dir = dir === 't2m' ? 'm2t' : 't2m';
      render();
      root.querySelector('#trInput').value = prevOut;
      update();
    });
    root.querySelector('#trPlayBtn').addEventListener('click', () => {
      const txt = getTextSide();
      if (txt) MT.audio.playText(txt, { noise: false });
    });
    root.querySelector('#trStopBtn').addEventListener('click', () => MT.audio.stop());
    root.querySelector('#trCopyBtn').addEventListener('click', () => {
      const out = root.querySelector('#trOutput');
      if (!out.value) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(out.value)
          .then(() => MT.ui.toast('Скопировано'))
          .catch(() => {
            out.focus();
            out.select();
            MT.ui.toast('Выделено для копирования');
          });
      } else {
        out.focus();
        out.select();
        MT.ui.toast('Выделено для копирования');
      }
    });
    root.querySelector('#trWavBtn').addEventListener('click', () => {
      const txt = getTextSide();
      if (!txt || !MT.audio.downloadWav(txt)) {
        MT.ui.toast('Нет текста для экспорта');
      }
    });
  }

  MT.modes.translator = {
    mount(container) {
      root = container;
      render();
    },
    unmount() {
      MT.audio.stop();
      root = null;
    }
  };
})(window.MT = window.MT || {});
