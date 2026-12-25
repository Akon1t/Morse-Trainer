(function (MT) {
  'use strict';

  const TAB_MAP = {
    alphabet: 'alphabet',
    learn: 'learn',
    key: 'keyer',
    translator: 'translator',
    progress: 'progress',
    settings: 'settings'
  };

  let currentTab = null;

  function switchTab(name) {
    if (!TAB_MAP[name]) return;
    if (currentTab) {
      const oldMod = MT.modes[TAB_MAP[currentTab]];
      if (oldMod && oldMod.unmount) oldMod.unmount();
    }
    MT.audio.stop();
    currentTab = name;

    document.querySelectorAll('.nav-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === name);
    });
    const settingsBtn = document.getElementById('settingsBtn');
    if (settingsBtn) settingsBtn.classList.toggle('active', name === 'settings');

    document.querySelectorAll('.tab-panel').forEach(p => {
      p.classList.toggle('active', p.id === 'tab-' + name);
    });

    const panel = document.getElementById('tab-' + name);
    const mod = MT.modes[TAB_MAP[name]];
    if (panel && mod && mod.mount) {
      mod.mount(panel);
    }
  }

  MT.switchTab = switchTab;

  function handleKey(e, type) {
    const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (type === 'keyup' && e.repeat) return;
    if (!currentTab) return;
    const mod = MT.modes[TAB_MAP[currentTab]];
    if (mod && mod.onKey) mod.onKey(e, type === 'keydown' ? 'down' : 'up');
  }

  window.addEventListener('keydown', (e) => handleKey(e, 'keydown'));
  window.addEventListener('keyup', (e) => handleKey(e, 'keyup'));

  MT.on('unlock', (ch) => {
    MT.ui.toast(`Новый символ: ${ch} (${MT.MORSE[ch]})`);
    setTimeout(() => MT.audio.playCode(MT.MORSE[ch], { noise: false }), 450);
  });

  MT.on('goal', () => {
    MT.ui.toast('Дневная цель выполнена! 🔥');
  });

  MT.on('speedup', ({ wpm, farnsworth }) => {
    MT.ui.toast(`Автоповышение скорости: ${wpm} WPM / паузы ${farnsworth}`);
  });

  MT.on('achievement', (ach) => {
    MT.ui.toast(`${ach.icon} Достижение: ${ach.title}`);
  });

  MT.on('stats', () => {
    MT.ui.updateHeader();
  });

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  const settingsBtn = document.getElementById('settingsBtn');
  if (settingsBtn) {
    settingsBtn.addEventListener('click', () => {
      switchTab(currentTab === 'settings' ? 'alphabet' : 'settings');
    });
  }

  MT.ui.updateHeader();
  switchTab('alphabet');
})(window.MT = window.MT || {});
