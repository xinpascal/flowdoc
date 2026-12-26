(() => {
  const STORAGE_KEY = 'docs-cli:theme';
  const ORDER = ['system', 'light', 'dark'];
  const LABELS = { system: 'System', light: 'Light', dark: 'Dark' };
  const media = window.matchMedia('(prefers-color-scheme: light)');
  let preference = 'system';
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') preference = saved;
  } catch {}
  const resolve = (pref) => (pref === 'system' ? (media.matches ? 'light' : 'dark') : pref);
  const updateButtons = (theme) => {
    const label = `Color theme: ${LABELS[preference]}${preference === 'system' ? ` (${theme})` : ''}`;
    document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
      button.title = label;
      button.setAttribute('aria-label', label);
    });
  };
  const apply = (next, persist) => {
    preference = next;
    if (persist) {
      try { localStorage.setItem(STORAGE_KEY, next); } catch {}
    }
    const theme = resolve(next);
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.themePreference = next;
    updateButtons(theme);
  };
  apply(preference, false);
  media.addEventListener('change', () => { if (preference === 'system') apply('system', false); });
  document.addEventListener('click', (event) => {
    const toggle = event.target instanceof Element ? event.target.closest('[data-theme-toggle]') : null;
    if (!toggle) return;
    const next = ORDER[(ORDER.indexOf(preference) + 1) % ORDER.length];
    apply(next, true);
  });

  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target.closest('[data-nav-toggle]') : null;
    if (target) {
      document.documentElement.classList.toggle('nav-open');
      return;
    }
    if (event.target instanceof Element && event.target.closest('.docs-nav a')) {
      document.documentElement.classList.remove('nav-open');
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') document.documentElement.classList.remove('nav-open');
  });

  const CHECK = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"></path></svg>';
  const COPY = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path></svg>';
  document.addEventListener('click', async (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-copy-code]') : null;
    if (!button) return;
    const block = button.closest('[data-code-block]');
    const sources = block ? [...block.querySelectorAll('.doc-code-source')].map((node) => node.textContent ?? '') : [];
    const text = sources.length > 0 ? sources.join('\n') : (block?.querySelector('pre code')?.textContent ?? '');
    try {
      await navigator.clipboard.writeText(text);
      button.dataset.copied = '';
      button.innerHTML = CHECK;
      button.title = 'Copied';
      button.setAttribute('aria-label', 'Copied');
      setTimeout(() => {
        delete button.dataset.copied;
        button.innerHTML = COPY;
        button.title = 'Copy code';
        button.setAttribute('aria-label', 'Copy code');
      }, 2000);
    } catch {}
  });
})();
