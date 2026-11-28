// Telegram.WebApp taqlidi — faqat lokal dev-server uchun (production'da haqiqiy telegram-web-app.js ishlatiladi).
(function () {
  const q = new URLSearchParams(location.search);
  const id = Number(q.get('user') || 1001);
  const user = { id, first_name: q.get('name') || 'Dev', last_name: q.get('last') || '', username: `dev${id}`, language_code: 'uz' };
  const scheme = q.get('theme') === 'dark' ? 'dark' : 'light';
  const noop = () => {};
  window.__devLinks = [];
  window.Telegram = {
    WebApp: {
      initData: `dev_user=${id}`,
      initDataUnsafe: { user, start_param: q.get('startapp') || undefined },
      colorScheme: scheme,
      themeParams: {},
      ready: noop, expand: noop, onEvent: noop, setHeaderColor: noop, setBackgroundColor: noop, setBottomBarColor: noop,
      disableVerticalSwipes: noop,
      HapticFeedback: { impactOccurred: noop, notificationOccurred: noop, selectionChanged: noop },
      BackButton: { isVisible: false, show() { this.isVisible = true; }, hide() { this.isVisible = false; }, onClick(cb) { window.__devBack = cb; }, offClick: noop },
      openTelegramLink(url) { window.__devLinks.push(url); console.log('openTelegramLink', url); },
      Serverless: {
        call(name, input, cb) {
          if (typeof input === 'function') { cb = input; input = undefined; }
          fetch(`/api/${name}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-dev-user': JSON.stringify(user) }, body: input === undefined ? '' : JSON.stringify(input) })
            .then(async (r) => {
              const j = await r.json();
              if (j.error) cb?.({ message: j.error.message, type: j.error.type, status: r.status, parameters: j.error.parameters }, null);
              else cb?.(null, j.result);
            })
            .catch(() => cb?.({ message: 'Network error', status: 0 }, null));
        },
      },
    },
  };
})();
