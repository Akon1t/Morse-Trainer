(function (MT) {
  'use strict';

  MT.modes = MT.modes || {};

  let root = null;
  let selectedChar = null;
  let revealedCode = false;

  function selectChar(ch, playSound, isProsign) {
    selectedChar = ch;
    revealedCode = false;
    const panel = root.querySelector('#alphaSelected');
    const audioOnly = Boolean(MT.state.settings.audioOnly);
    const code = isProsign ? (MT.PROSIGNS.find(p => p.code === ch) || {}).morse : MT.MORSE[ch];
    const meaning = isProsign ? (MT.PROSIGNS.find(p => p.code === ch) || {}).meaning : MT.mnemonicFor(ch);

    if (panel) {
      panel.classList.remove('hidden');
      panel.querySelector('#selChar').textContent = ch;
      const codeBox = panel.querySelector('#selCode');
      codeBox.innerHTML = '';
      if (audioOnly && !revealedCode) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn small';
        btn.textContent = 'Показать код';
        btn.addEventListener('click', () => {
          revealedCode = true;
          codeBox.innerHTML = '';
          codeBox.appendChild(MT.ui.morseVisual(code, 'md'));
        });
        codeBox.appendChild(btn);
      } else {
        codeBox.appendChild(MT.ui.morseVisual(code, 'md'));
      }
      const mnBox = panel.querySelector('#selMnemonic');
      if (isProsign) {
        mnBox.textContent = meaning || '';
      } else {
        mnBox.innerHTML = '';
        const sylView = MT.ui.renderSyllables(ch, null);
        mnBox.appendChild(sylView.el);
      }
    }

    root.querySelectorAll('.alpha-card').forEach(el => {
      el.classList.toggle('playing', el.dataset.char === ch);
    });

    if (playSound && code) {
      const mnBox = panel ? panel.querySelector('#selMnemonic') : null;
      const playPromise = (!isProsign && mnBox)
        ? MT.ui.playWithSyllables(ch, code, mnBox, { noise: false })
        : MT.audio.playCode(code);
      playPromise.then(() => {
        if (!root) return;
        const card = root.querySelector(`.alpha-card[data-char="${CSS.escape(ch)}"]`);
        if (card) card.classList.remove('playing');
      });
    }
  }

  function renderGrid(container) {
    const unlockedSet = new Set(MT.ui.getUnlockedChars());
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    const digits = '0123456789'.split('');

    container.innerHTML = `
      <div class="card alpha-selected ${selectedChar ? '' : 'hidden'}" id="alphaSelected">
        <div class="row">
          <div class="sel-left">
            <span class="sel-char" id="selChar">${selectedChar || ''}</span>
            <span id="selCode"></span>
          </div>
          <button class="btn small primary" id="selPlayBtn" type="button">▶</button>
        </div>
        <div class="muted" id="selMnemonic" style="margin-top:6px;"></div>
      </div>
      <div class="section-label">Латиница (A–Z)</div>
      <div class="alpha-grid" id="gridLetters"></div>
      <div class="section-label">Цифры (0–9)</div>
      <div class="alpha-grid" id="gridDigits"></div>
      <div class="section-label">Знаки и служебные (.,?/= и AR/SK/BT)</div>
      <div class="alpha-grid" id="gridPunct"></div>
    `;

    const selPlayBtn = container.querySelector('#selPlayBtn');
    selPlayBtn.addEventListener('click', () => {
      if (!selectedChar) return;
      const pro = MT.PROSIGNS.find(p => p.code === selectedChar);
      const code = pro ? pro.morse : MT.MORSE[selectedChar];
      const mnBox = container.querySelector('#selMnemonic');
      if (!code) return;
      if (!pro && mnBox) MT.ui.playWithSyllables(selectedChar, code, mnBox, { noise: false });
      else MT.audio.playCode(code);
    });

    const audioOnly = Boolean(MT.state.settings.audioOnly);

    const fill = (gridEl, chars) => {
      for (const ch of chars) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.char = ch;
        const isOpen = unlockedSet.has(ch);
        btn.className = 'alpha-card ' + (isOpen ? 'unlocked' : 'locked');
        if (isOpen) {
          const dot = document.createElement('span');
          dot.className = 'alpha-dot-open';
          btn.appendChild(dot);
        }
        const cEl = document.createElement('div');
        cEl.className = 'alpha-char';
        cEl.textContent = ch;
        btn.appendChild(cEl);
        if (audioOnly) {
          const ear = document.createElement('div');
          ear.className = 'muted';
          ear.style.fontSize = '12px';
          ear.textContent = '♪';
          btn.appendChild(ear);
        } else {
          btn.appendChild(MT.ui.morseVisual(MT.MORSE[ch], 'sm'));
        }

        const st = MT.ui.getCharStats(ch, 'listen');
        const acc = document.createElement('div');
        acc.className = 'alpha-acc';
        if (st.pct !== null) {
          acc.textContent = `${st.pct}%`;
          if (st.pct >= 85) acc.classList.add('good');
          else if (st.pct >= 60) acc.classList.add('mid');
          else acc.classList.add('low');
        }
        btn.appendChild(acc);

        btn.addEventListener('click', () => selectChar(ch, true, false));
        gridEl.appendChild(btn);
      }
    };

    fill(container.querySelector('#gridLetters'), letters);
    fill(container.querySelector('#gridDigits'), digits);
    const punctGrid = container.querySelector('#gridPunct');
    fill(punctGrid, ['.', ',', '?', '/', '=']);
    for (const pro of MT.PROSIGNS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.char = pro.code;
      btn.className = 'alpha-card unlocked';
      const cEl = document.createElement('div');
      cEl.className = 'alpha-char';
      cEl.style.fontSize = '16px';
      cEl.textContent = pro.code;
      btn.appendChild(cEl);
      if (audioOnly) {
        const ear = document.createElement('div');
        ear.className = 'muted';
        ear.style.fontSize = '12px';
        ear.textContent = '♪';
        btn.appendChild(ear);
      } else {
        btn.appendChild(MT.ui.morseVisual(pro.morse, 'sm'));
      }
      btn.addEventListener('click', () => selectChar(pro.code, true, true));
      punctGrid.appendChild(btn);
    }
    if (selectedChar) {
      const isPro = MT.PROSIGNS.some(p => p.code === selectedChar);
      selectChar(selectedChar, false, isPro);
    }
  }

  function renderTree(container) {
    const W = 640;
    const H = 300;
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('class', 'morse-tree');

    const edgesGroup = document.createElementNS(NS, 'g');
    const nodesGroup = document.createElementNS(NS, 'g');
    svg.appendChild(edgesGroup);
    svg.appendChild(nodesGroup);

    const nodes = [{ code: '', d: 0, i: 0, x: W / 2, y: 24 }];
    const edgeEls = [];
    const nodeEls = [];

    for (let d = 1; d <= 4; d++) {
      const count = 1 << d;
      for (let i = 0; i < count; i++) {
        const parentIdx = i >> 1;
        const bit = i & 1;
        const parent = nodes.find(n => n.d === d - 1 && n.i === parentIdx);
        const code = parent.code + (bit === 0 ? '.' : '-');
        const x = ((i + 0.5) / count) * W;
        const y = 24 + d * 66;
        const node = { code, d, i, x, y, ch: MT.REVERSE[code] || '' };
        nodes.push(node);

        const line = document.createElementNS(NS, 'line');
        line.setAttribute('x1', String(parent.x));
        line.setAttribute('y1', String(parent.y));
        line.setAttribute('x2', String(x));
        line.setAttribute('y2', String(y));
        line.setAttribute('class', 'tree-edge ' + (bit === 0 ? 'dot-edge' : 'dash-edge'));
        line.dataset.code = code;
        edgesGroup.appendChild(line);
        edgeEls.push(line);
      }
    }

    function highlightPath(code) {
      const prefixes = new Set();
      for (let len = 1; len <= code.length; len++) {
        prefixes.add(code.slice(0, len));
      }
      for (const el of edgeEls) {
        el.classList.toggle('active', prefixes.has(el.dataset.code));
      }
      for (const el of nodeEls) {
        el.classList.toggle('active', el.dataset.code === code);
      }
    }

    const unlockedSet = new Set(MT.ui.getUnlockedChars());

    for (const node of nodes) {
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'tree-node' + (node.ch ? ' has-char' : '') + (node.ch && unlockedSet.has(node.ch) ? ' unlocked' : ''));
      g.dataset.code = node.code;

      const circle = document.createElementNS(NS, 'circle');
      circle.setAttribute('cx', String(node.x));
      circle.setAttribute('cy', String(node.y));
      circle.setAttribute('r', node.d === 0 ? '11' : node.ch ? (node.d === 4 ? '14' : '16') : '5');
      g.appendChild(circle);

      if (node.d === 0) {
        const t = document.createElementNS(NS, 'text');
        t.setAttribute('x', String(node.x));
        t.setAttribute('y', String(node.y + 4));
        t.setAttribute('text-anchor', 'middle');
        t.setAttribute('class', 'tree-label-root');
        t.textContent = '★';
        g.appendChild(t);
      } else if (node.ch) {
        const t = document.createElementNS(NS, 'text');
        t.setAttribute('x', String(node.x));
        t.setAttribute('y', String(node.y + 5));
        t.setAttribute('text-anchor', 'middle');
        t.setAttribute('class', 'tree-label');
        t.textContent = node.ch;
        g.appendChild(t);

        g.addEventListener('click', () => {
          highlightPath(node.code);
          const info = container.querySelector('#treeInfo');
          if (info) {
            info.innerHTML = '';
            const strong = document.createElement('strong');
            strong.textContent = `${node.ch} `;
            info.appendChild(strong);
            info.appendChild(MT.ui.morseVisual(node.code, 'sm'));
            info.appendChild(document.createTextNode(' — '));
            const sylSpan = document.createElement('span');
            info.appendChild(sylSpan);
            MT.ui.playWithSyllables(node.ch, node.code, sylSpan, { noise: false });
          } else {
            MT.audio.playCode(node.code);
          }
        });
      }

      nodesGroup.appendChild(g);
      nodeEls.push(g);
    }

    container.innerHTML = `
      <div class="card" style="padding:10px;">
        <div class="muted" style="text-align:center; margin-bottom:6px;">
          Влево — точка (сплошная), вправо — тире (пунктир)
        </div>
        <div class="tree-scroll" id="treeWrap"></div>
        <div class="muted" id="treeInfo" style="text-align:center; margin-top:8px; min-height:20px;">
          Нажмите на букву в дереве, чтобы услышать код
        </div>
      </div>
    `;
    container.querySelector('#treeWrap').appendChild(svg);
  }

  function render() {
    if (!root) return;
    const view = MT.state.ui.alphaView === 'tree' ? 'tree' : 'grid';
    root.innerHTML = `
      <div class="mode-switch">
        <button type="button" class="mode-switch-btn ${view === 'grid' ? 'active' : ''}" data-view="grid">Сетка</button>
        <button type="button" class="mode-switch-btn ${view === 'tree' ? 'active' : ''}" data-view="tree">Дерево</button>
      </div>
      <div id="alphaBody"></div>
    `;
    root.querySelectorAll('.mode-switch-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        MT.state.ui.alphaView = btn.dataset.view;
        MT.save();
        render();
      });
    });
    const body = root.querySelector('#alphaBody');
    if (view === 'tree') renderTree(body);
    else renderGrid(body);
  }

  MT.modes.alphabet = {
    mount(container) {
      root = container;
      render();
    },
    unmount() {
      root = null;
    }
  };
})(window.MT = window.MT || {});
