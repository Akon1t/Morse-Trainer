(function (MT) {
  'use strict';

  let deferredPrompt = null;
  const isHttp = location.protocol === 'http:' || location.protocol === 'https:';

  if (isHttp && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
  });

  function renderInstallBlock(container) {
    if (!container) return;
    container.innerHTML = '';
    if (deferredPrompt) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn primary small';
      btn.textContent = 'Установить приложение';
      btn.addEventListener('click', async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        try { await deferredPrompt.userChoice; } catch {}
        deferredPrompt = null;
        renderInstallBlock(container);
      });
      container.appendChild(btn);
    } else if (isHttp) {
      const p = document.createElement('div');
      p.className = 'muted';
      p.textContent = 'Приложение работает офлайн. Для установки на экран «Домой» используйте меню браузера.';
      container.appendChild(p);
    } else {
      const p = document.createElement('div');
      p.className = 'muted';
      p.textContent = 'Установка и офлайн-кэш работают, когда приложение открыто по http(s) (GitHub Pages, локальный сервер). При открытии файла напрямую всё работает, но без установки.';
      container.appendChild(p);
    }
  }

  MT.pwa = { renderInstallBlock };
})(window.MT = window.MT || {});
