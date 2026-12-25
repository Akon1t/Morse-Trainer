(function (MT) {
  'use strict';

  MT.modes = MT.modes || {};

  const SUBS = [
    { id: 'daily', label: 'Урок дня' },
    { id: 'listen', label: 'На слух' },
    { id: 'icr', label: 'На время' },
    { id: 'headcopy', label: 'В уме' },
    { id: 'copy', label: 'Приём групп' },
    { id: 'confusables', label: 'Похожие' },
    { id: 'words', label: 'Слова' },
    { id: 'qso', label: 'Эфир' },
    { id: 'read', label: 'Чтение' }
  ];

  let root = null;
  let currentSub = null;
  let pendingArg = null;

  function mountSub(id, arg) {
    if (currentSub && MT.modes[currentSub] && MT.modes[currentSub].unmount) {
      MT.modes[currentSub].unmount();
    }
    MT.audio.stop();
    currentSub = id;
    MT.state.ui.learnMode = id;
    MT.save();

    if (!root) return;
    root.querySelectorAll('.chip-btn').forEach(b => {
      const isAct = b.dataset.sub === id;
      b.classList.toggle('active', isAct);
      if (isAct && b.scrollIntoView) {
        b.scrollIntoView({ inline: 'center', behavior: 'smooth', block: 'nearest' });
      }
    });
    const badge = root.querySelector('#learnUnlocked');
    if (badge) badge.textContent = `Открыто ${MT.state.unlocked}/${MT.KOCH_ORDER.length}`;

    const body = root.querySelector('#learnBody');
    body.innerHTML = '';
    const modKey = 'learn_' + id;
    if (MT.modes[modKey] && MT.modes[modKey].mount) {
      MT.modes[modKey].mount(body, arg);
    }
  }

  function updateUnlocked() {
    if (!root) return;
    const badge = root.querySelector('#learnUnlocked');
    if (badge) badge.textContent = `Открыто ${MT.state.unlocked}/${MT.KOCH_ORDER.length}`;
  }

  MT.modes.learn = {
    open(sub, arg) {
      if (SUBS.some(s => s.id === sub)) {
        MT.state.ui.learnMode = sub;
        MT.save();
        pendingArg = arg || null;
        if (root) {
          mountSub(sub, pendingArg);
          pendingArg = null;
        }
      }
    },
    mount(container) {
      root = container;
      const saved = MT.state.ui.learnMode;
      const initial = SUBS.some(s => s.id === saved) ? saved : 'listen';

      root.innerHTML = `
        <div class="chips-row" id="learnChips">
          ${SUBS.map(s => `<button type="button" class="chip-btn" data-sub="${s.id}">${s.label}</button>`).join('')}
        </div>
        <div class="row" style="margin:6px 0 10px;">
          <span class="muted" id="learnUnlocked">Открыто ${MT.state.unlocked}/${MT.KOCH_ORDER.length}</span>
          <span class="muted" id="learnRecent"></span>
        </div>
        <div id="learnBody"></div>
      `;

      root.querySelectorAll('.chip-btn').forEach(btn => {
        btn.addEventListener('click', () => mountSub(btn.dataset.sub, null));
      });

      MT.on('stats', updateUnlocked);
      const arg = pendingArg;
      pendingArg = null;
      mountSub(initial, arg);
    },
    unmount() {
      if (currentSub) {
        const modKey = 'learn_' + currentSub;
        if (MT.modes[modKey] && MT.modes[modKey].unmount) {
          MT.modes[modKey].unmount();
        }
      }
      currentSub = null;
      root = null;
    },
    onKey(e, type) {
      if (!currentSub) return;
      const modKey = 'learn_' + currentSub;
      if (MT.modes[modKey] && MT.modes[modKey].onKey) {
        MT.modes[modKey].onKey(e, type);
      }
    }
  };
})(window.MT = window.MT || {});
