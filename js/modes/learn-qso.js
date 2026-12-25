(function (MT) {
  'use strict';

  MT.modes = MT.modes || {};

  let root = null;
  let sub = 'qso'; // 'qso' | 'pileup'

  // QSO state
  let qso = null;
  let qsoStep = 1; // 1: copy callsign, 2: reply & copy info, 3: done

  // Pileup state
  let pileCount = 2;
  let pileStations = [];

  function randFrom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function newQso() {
    const rsts = ['599', '589', '579', '559', '479'];
    qso = {
      call: MT.makeCallsign(),
      name: randFrom(MT.QSO_NAMES),
      qth: randFrom(MT.QSO_CITIES),
      rst: randFrom(rsts),
      myCall: 'MYCALL'
    };
    qsoStep = 1;
    renderQso();
    MT.audio.playText(`CQ CQ DE ${qso.call} K`, { noise: true });
  }

  function renderQso() {
    const body = root ? root.querySelector('#etherBody') : null;
    if (!body || !qso) return;

    if (qsoStep === 1) {
      body.innerHTML = `
        <div class="card">
          <div class="row" style="margin-bottom:8px;">
            <strong>Шаг 1 / 3: Общий вызов</strong>
            <button type="button" class="btn small primary" id="qsoPlay1">▶ Повторить</button>
          </div>
          <div class="muted" style="margin-bottom:10px;">Корреспондент даёт CQ. Запишите его позывной:</div>
          <input id="qsoCallInp" class="text-input" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="Например: R3ABC">
          <div id="qsoFb1" class="muted" style="margin-top:8px;"></div>
          <div style="margin-top:10px; display:flex; justify-content:flex-end; gap:8px;">
            <button type="button" class="btn small" id="qsoSkip1">Показать</button>
            <button type="button" class="btn small primary" id="qsoCheck1">Ответить</button>
          </div>
        </div>
      `;
      body.querySelector('#qsoPlay1').addEventListener('click', () => {
        MT.audio.playText(`CQ CQ DE ${qso.call} K`, { noise: true });
      });
      body.querySelector('#qsoSkip1').addEventListener('click', () => {
        body.querySelector('#qsoCallInp').value = qso.call;
      });
      body.querySelector('#qsoCheck1').addEventListener('click', () => {
        const got = body.querySelector('#qsoCallInp').value.toUpperCase().replace(/\s+/g, '');
        const fb = body.querySelector('#qsoFb1');
        if (got === qso.call) {
          qsoStep = 2;
          renderQso();
          MT.audio.playText(`${qso.call} DE ${qso.myCall} K`, { noise: false }).then(() => {
            if (root && qsoStep === 2) {
              setTimeout(() => {
                if (root && qsoStep === 2) {
                  MT.audio.playText(`UR RST ${qso.rst} NAME ${qso.name} QTH ${qso.qth} K`, { noise: true });
                }
              }, 400);
            }
          });
        } else {
          fb.style.color = 'var(--bad)';
          fb.textContent = `Неверно (введено: ${got || '—'}). Послушайте ещё раз.`;
        }
      });
    } else if (qsoStep === 2) {
      body.innerHTML = `
        <div class="card">
          <div class="row" style="margin-bottom:8px;">
            <strong>Шаг 2 / 3: Обмен данными (${qso.call})</strong>
            <button type="button" class="btn small primary" id="qsoPlay2">▶ Повторить</button>
          </div>
          <div class="muted" style="margin-bottom:8px;">Примите RST, имя и QTH корреспондента:</div>
          <div class="qso-fields">
            <input id="qsoRst" class="text-input" placeholder="RST (599)" autocomplete="off">
            <input id="qsoName" class="text-input" placeholder="Имя (NAME)" autocapitalize="characters" autocomplete="off">
            <input id="qsoQth" class="text-input" placeholder="Город (QTH)" autocapitalize="characters" autocomplete="off">
          </div>
          <div id="qsoFb2" class="muted" style="margin-top:8px;"></div>
          <div style="margin-top:10px; display:flex; justify-content:flex-end; gap:8px;">
            <button type="button" class="btn small" id="qsoShow2">Показать</button>
            <button type="button" class="btn small primary" id="qsoCheck2">Завершить QSO</button>
          </div>
        </div>
      `;
      body.querySelector('#qsoPlay2').addEventListener('click', () => {
        MT.audio.playText(`UR RST ${qso.rst} NAME ${qso.name} QTH ${qso.qth} K`, { noise: true });
      });
      body.querySelector('#qsoShow2').addEventListener('click', () => {
        body.querySelector('#qsoRst').value = qso.rst;
        body.querySelector('#qsoName').value = qso.name;
        body.querySelector('#qsoQth').value = qso.qth;
      });
      body.querySelector('#qsoCheck2').addEventListener('click', () => {
        const gRst = body.querySelector('#qsoRst').value.trim().toUpperCase();
        const gName = body.querySelector('#qsoName').value.trim().toUpperCase();
        const gQth = body.querySelector('#qsoQth').value.trim().toUpperCase();
        qso.result = {
          rstOk: gRst === qso.rst,
          nameOk: gName === qso.name,
          qthOk: gQth === qso.qth
        };
        qsoStep = 3;
        MT.state.records.qsosCompleted = (MT.state.records.qsosCompleted || 0) + 1;
        MT.touchActivity();
        MT.checkAchievements();
        renderQso();
        MT.audio.playText(`TNX QSO 73 SK`, { noise: true });
      });
    } else {
      const r = qso.result || { rstOk: false, nameOk: false, qthOk: false };
      body.innerHTML = `
        <div class="card">
          <div style="font-weight:800; font-size:17px; color:var(--ok); margin-bottom:8px;">Радиосвязь с ${qso.call} завершена! (73 SK)</div>
          <div class="qso-summary">
            <div>RST: <strong style="color:${r.rstOk ? 'var(--ok)' : 'var(--bad)'};">${qso.rst}</strong></div>
            <div>NAME: <strong style="color:${r.nameOk ? 'var(--ok)' : 'var(--bad)'};">${qso.name}</strong></div>
            <div>QTH: <strong style="color:${r.qthOk ? 'var(--ok)' : 'var(--bad)'};">${qso.qth}</strong></div>
          </div>
          <div style="margin-top:12px; display:flex; justify-content:space-between; align-items:center;">
            <span class="muted">Всего QSO: ${MT.state.records.qsosCompleted}</span>
            <button type="button" class="btn primary small" id="qsoNewBtn">Новая связь</button>
          </div>
        </div>
      `;
      body.querySelector('#qsoNewBtn').addEventListener('click', newQso);
    }
  }

  function newPileup() {
    const offsets = [0, -140, 140];
    pileStations = [];
    for (let i = 0; i < pileCount; i++) {
      pileStations.push({
        text: MT.makeCallsign(),
        freqOffset: offsets[i] || (i * 90),
        delaySec: i * (0.15 + Math.random() * 0.4),
        gainScale: i === 0 ? 1 : 0.72 + Math.random() * 0.25
      });
    }
    const res = root ? root.querySelector('#pileResult') : null;
    const inp = root ? root.querySelector('#pileInput') : null;
    if (res) res.innerHTML = '';
    if (inp) { inp.value = ''; inp.focus(); }
    MT.audio.playPileup(pileStations);
  }

  function renderPileup() {
    const body = root ? root.querySelector('#etherBody') : null;
    if (!body) return;
    body.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:10px;">
          <label class="inline-select">
            <span class="muted">Станций одновременно:</span>
            <select id="pileCountSel">
              <option value="1" ${pileCount === 1 ? 'selected' : ''}>1</option>
              <option value="2" ${pileCount === 2 ? 'selected' : ''}>2</option>
              <option value="3" ${pileCount === 3 ? 'selected' : ''}>3</option>
            </select>
          </label>
          <button type="button" class="btn primary small" id="pileStartBtn">▶ Старт</button>
        </div>
        <div class="muted" style="margin-bottom:8px;">Запишите принятые позывные через пробел:</div>
        <input id="pileInput" class="text-input" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="R3ABC UA1XY">
        <div class="row" style="margin-top:10px; justify-content:flex-end; gap:8px;">
          <button type="button" class="btn small" id="pileRepeatBtn">Повторить</button>
          <button type="button" class="btn primary small" id="pileCheckBtn">Проверить</button>
        </div>
      </div>
      <div id="pileResult"></div>
    `;
    body.querySelector('#pileCountSel').addEventListener('change', (e) => {
      pileCount = Number(e.target.value);
    });
    body.querySelector('#pileStartBtn').addEventListener('click', newPileup);
    body.querySelector('#pileRepeatBtn').addEventListener('click', () => {
      if (pileStations.length) MT.audio.playPileup(pileStations);
    });
    body.querySelector('#pileCheckBtn').addEventListener('click', () => {
      if (!pileStations.length) return;
      const gotSet = new Set(
        body.querySelector('#pileInput').value.toUpperCase().trim().split(/\s+/).filter(Boolean)
      );
      const res = body.querySelector('#pileResult');
      const items = pileStations.map(st => {
        const ok = gotSet.has(st.text);
        return `<span class="badge" style="color:${ok ? 'var(--ok)' : 'var(--bad)'}; border-color:${ok ? 'var(--ok)' : 'var(--bad)'};">${st.text} ${ok ? '✓' : '✗'}</span>`;
      }).join(' ');
      res.innerHTML = `<div class="card"><div class="muted" style="margin-bottom:6px;">Станции в эфире:</div><div style="display:flex; flex-wrap:wrap; gap:6px;">${items}</div></div>`;
      MT.touchActivity();
    });
  }

  function render() {
    if (!root) return;
    root.innerHTML = `
      <div class="mode-switch" style="margin-bottom:10px;">
        <button type="button" class="mode-switch-btn ${sub === 'qso' ? 'active' : ''}" data-esub="qso">Радиосвязь (QSO)</button>
        <button type="button" class="mode-switch-btn ${sub === 'pileup' ? 'active' : ''}" data-esub="pileup">Пайлап</button>
      </div>
      <div id="etherBody"></div>
    `;
    root.querySelectorAll('[data-esub]').forEach(btn => {
      btn.addEventListener('click', () => {
        MT.audio.stop();
        sub = btn.dataset.esub;
        render();
      });
    });
    if (sub === 'qso') {
      if (!qso) newQso();
      else renderQso();
    } else {
      renderPileup();
    }
  }

  MT.modes.learn_qso = {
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
