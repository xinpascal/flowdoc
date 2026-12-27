(() => {
  const STORAGE_KEY = 'flowdoc:theme';
  const ORDER = ['system', 'light', 'dark'];
  const LABELS = { system: 'System', light: 'Light', dark: 'Dark' };
  const PRESET_KEY = 'flowdoc:theme-preset';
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

  const dots = [...document.querySelectorAll('[data-theme-option]')];
  const presetIds = (document.documentElement.dataset.themePresets || '').split(',').filter(Boolean);
  const applyPreset = (next, persist) => {
    if (presetIds.length > 0 && !presetIds.includes(next)) return;
    document.documentElement.dataset.themePreset = next;
    document.querySelectorAll('[data-theme-option]').forEach((dot) => {
      dot.setAttribute('aria-pressed', String(dot.dataset.themeOption === next));
    });
    if (persist) {
      try { localStorage.setItem(PRESET_KEY, next); } catch {}
    }
  };
  applyPreset(document.documentElement.dataset.themePreset || presetIds[0] || '', false);
  dots.forEach((dot) => dot.addEventListener('click', () => applyPreset(dot.dataset.themeOption, true)));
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
  const unionBox = (elements) => {
    const boxes = elements.map((element) => element.getBoundingClientRect()).filter((box) => box.width > 0 || box.height > 0);
    if (boxes.length === 0) return undefined;
    const x = Math.min(...boxes.map((box) => box.left));
    const y = Math.min(...boxes.map((box) => box.top));
    const right = Math.max(...boxes.map((box) => box.right));
    const bottom = Math.max(...boxes.map((box) => box.bottom));
    return { x, y, right, bottom, width: right - x, height: bottom - y };
  };
  const contains = (outer, inner) => outer.x <= inner.x + 0.5 && outer.y <= inner.y + 0.5
    && outer.right >= inner.right - 0.5 && outer.bottom >= inner.bottom - 0.5
    && (Math.abs(outer.x - inner.x) > 0.5 || Math.abs(outer.y - inner.y) > 0.5
      || Math.abs(outer.width - inner.width) > 0.5 || Math.abs(outer.height - inner.height) > 0.5);
  const markNested = (svg) => {
    const frames = [];
    for (const cluster of svg.querySelectorAll('g.pele-cluster')) {
      const box = unionBox([...cluster.querySelectorAll(':scope > rect')]);
      if (box !== undefined) frames.push(box);
    }
    for (const frame of svg.querySelectorAll('g.pele-frame')) {
      const rect = frame.querySelector(':scope > rect');
      const box = rect ? unionBox([rect]) : undefined;
      if (box !== undefined) frames.push(box);
    }
    for (const element of svg.querySelectorAll('[stroke="var(--_b)"]')) {
      if (!(element instanceof SVGGeometryElement)) continue;
      const box = unionBox([element]);
      element.toggleAttribute('data-nested', box !== undefined && frames.some((frame) => contains(frame, box)));
    }
    const sequenceFrames = [...svg.querySelectorAll('g.pele-frame')].flatMap((frame) => {
      const rect = frame.querySelector(':scope > rect');
      const box = rect ? unionBox([rect]) : undefined;
      return box === undefined ? [] : [{ frame, box }];
    });
    for (const inner of sequenceFrames) {
      inner.frame.toggleAttribute('data-nested', sequenceFrames.some((outer) => outer !== inner && contains(outer.box, inner.box)));
    }
  };
  const markAll = () => { for (const svg of document.querySelectorAll('svg.pele')) markNested(svg); };
  markAll();
  requestAnimationFrame(markAll);
  document.addEventListener('flowdoc:mark-nested', markAll);

  const syncTabs = (tabs) => {
    const inputs = [...tabs.querySelectorAll(':scope > .tab-input')];
    const labels = [...tabs.querySelectorAll(':scope > .tab-list > .tab-label')];
    const panels = [...tabs.querySelectorAll(':scope > .tab-panels > .tab-panel')];
    inputs.forEach((input, index) => {
      const active = input.checked;
      labels[index]?.classList.toggle('is-active', active);
      labels[index]?.setAttribute('aria-selected', String(active));
      panels[index]?.classList.toggle('is-active', active);
    });
  };
  document.querySelectorAll('[data-tabs]').forEach((tabs) => {
    syncTabs(tabs);
    tabs.addEventListener('change', (event) => {
      if (event.target instanceof HTMLInputElement && event.target.classList.contains('tab-input')) syncTabs(tabs);
    });
  });
  let markFrame = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(markFrame);
    markFrame = requestAnimationFrame(markAll);
  });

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
  const tableNumber = (value) => {
    const clean = value.trim().replace(/[,$%\s]/g, '');
    if (clean === '' || Number.isNaN(Number(clean))) return undefined;
    return Number(clean);
  };
  document.querySelectorAll('table[data-sortable]').forEach((table) => {
    const headers = [...table.querySelectorAll('thead th')];
    headers.forEach((header, index) => {
      if (!(header instanceof HTMLElement)) return;
      header.tabIndex = 0;
      header.setAttribute('role', 'button');
      const sort = () => {
        const tbody = table.tBodies[0];
        if (!tbody) return;
        const direction = header.dataset.sortDir === 'asc' ? 'desc' : 'asc';
        headers.forEach((item) => { if (item !== header) delete item.dataset.sortDir; });
        header.dataset.sortDir = direction;
        const rows = [...tbody.rows];
        rows.sort((a, b) => {
          const av = (a.cells[index]?.textContent ?? '').trim();
          const bv = (b.cells[index]?.textContent ?? '').trim();
          const an = tableNumber(av);
          const bn = tableNumber(bv);
          const cmp = an !== undefined && bn !== undefined ? an - bn : av.localeCompare(bv, undefined, { numeric: true });
          return direction === 'asc' ? cmp : -cmp;
        });
        rows.forEach((row) => tbody.appendChild(row));
      };
      header.addEventListener('click', sort);
      header.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          sort();
        }
      });
    });
  });

  const reviewForm = document.querySelector('[data-review-form]');
  if (reviewForm) {
    const statusEl = reviewForm.querySelector('[data-review-status]');
    const commentEl = reviewForm.querySelector('[name="comment"]');
    const reviewerEl = reviewForm.querySelector('[name="reviewer"]');
    const buttons = [...reviewForm.querySelectorAll('[data-review-decision]')];
    const reportName = reviewForm.dataset.report || 'report.md';
    const downloadName = `${reportName.replace(/\.md$/i, '') || 'report'}.review.json`;
    const setStatus = (message, state) => {
      if (!(statusEl instanceof HTMLElement)) return;
      statusEl.textContent = message;
      if (state) statusEl.dataset.state = state;
    };
    const downloadReview = (payload) => {
      const blob = new Blob([`${JSON.stringify(payload, null, 2)}\n`], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = downloadName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    const latestEl = reviewForm.querySelector('[data-review-latest]');
    const decisionLabels = { approved: 'Approved', 'changes-requested': 'Changes requested' };
    const renderLatestReview = (review, stale = false) => {
      if (!(latestEl instanceof HTMLElement) || !review) return;
      latestEl.textContent = '';
      latestEl.dataset.stale = stale ? 'true' : 'false';
      const title = document.createElement('strong');
      title.textContent = `Latest review: ${decisionLabels[review.decision] || review.decision || 'Saved'}`;
      latestEl.appendChild(title);
      if (stale) {
        const staleNote = document.createElement('span');
        staleNote.className = 'report-review-stale';
        staleNote.textContent = ' · report changed since this review';
        latestEl.appendChild(staleNote);
      }
      const metaParts = [review.reviewer, review.reviewedAt].filter(Boolean);
      if (metaParts.length > 0) {
        const meta = document.createElement('span');
        meta.className = 'report-review-latest-meta';
        meta.textContent = ` · ${metaParts.join(' · ')}`;
        latestEl.appendChild(meta);
      }
      if (review.comment) {
        const comment = document.createElement('p');
        comment.textContent = review.comment;
        latestEl.appendChild(comment);
      }
      const comments = Array.isArray(review.sectionComments) ? review.sectionComments : [];
      if (comments.length > 0) {
        const list = document.createElement('ul');
        comments.forEach((item) => {
          const li = document.createElement('li');
          const section = item.section || item.headingId || 'Section';
          li.textContent = `${section}: ${item.comment}`;
          list.appendChild(li);
        });
        latestEl.appendChild(list);
      }
      latestEl.hidden = false;
    };
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      fetch('/__flowdoc/review')
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => {
          if (data && data.ok && data.exists && data.review) renderLatestReview(data.review, data.stale === true);
        })
        .catch(() => {});
    }
    const reportBody = document.querySelector('.report-body');
    if (reportBody) {
      reportBody.querySelectorAll('h2[id], h3[id]').forEach((heading) => {
        if (!(heading instanceof HTMLElement)) return;
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'review-comment-toggle';
        toggle.textContent = 'Comment';
        toggle.setAttribute('aria-expanded', 'false');
        let note = null;
        toggle.addEventListener('click', () => {
          if (note) {
            note.remove();
            note = null;
            toggle.setAttribute('aria-expanded', 'false');
            return;
          }
          note = document.createElement('div');
          note.className = 'review-comment-note';
          const input = document.createElement('textarea');
          input.rows = 2;
          input.placeholder = 'Comment on this section';
          input.dataset.reviewSectionInput = '';
          input.dataset.reviewSectionId = heading.id;
          input.dataset.reviewSectionTitle = (heading.textContent || '').replace(/Comment\s*$/, '').trim();
          const actions = document.createElement('div');
          actions.className = 'review-comment-note-actions';
          const close = document.createElement('button');
          close.type = 'button';
          close.textContent = 'Remove';
          close.addEventListener('click', () => {
            note?.remove();
            note = null;
            toggle.setAttribute('aria-expanded', 'false');
          });
          actions.appendChild(close);
          note.append(input, actions);
          heading.insertAdjacentElement('afterend', note);
          toggle.setAttribute('aria-expanded', 'true');
          input.focus();
        });
        heading.appendChild(toggle);
      });
    }
    buttons.forEach((button) => {
      button.addEventListener('click', async () => {
        const decision = button.dataset.reviewDecision;
        if (!decision) return;
        const sectionComments = [...document.querySelectorAll('[data-review-section-input]')]
          .map((input) => ({
            section: input.dataset.reviewSectionTitle || '',
            headingId: input.dataset.reviewSectionId || '',
            comment: input instanceof HTMLTextAreaElement ? input.value.trim() : '',
          }))
          .filter((item) => item.comment !== '');
        const payload = {
          decision,
          comment: commentEl instanceof HTMLTextAreaElement ? commentEl.value.trim() : '',
          reviewer: reviewerEl instanceof HTMLInputElement ? reviewerEl.value.trim() : '',
          reviewedAt: new Date().toISOString(),
          report: reportName,
          title: reviewForm.dataset.title || '',
          version: reviewForm.dataset.version || '',
          sectionComments,
        };
        buttons.forEach((item) => { item.disabled = true; });
        setStatus('Submitting…', 'pending');
        let saved = false;
        if (location.protocol === 'http:' || location.protocol === 'https:') {
          try {
            const response = await fetch('/__flowdoc/review', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(payload),
            });
            const data = await response.json().catch(() => null);
            if (response.ok && data && data.ok) {
              saved = true;
              setStatus(`Review saved to ${data.path || downloadName}.`, decision);
              if (data.review) renderLatestReview(data.review, false);
            }
          } catch {}
        }
        if (!saved) {
          downloadReview(payload);
          setStatus(`Review downloaded as ${downloadName}.`, decision);
        }
        buttons.forEach((item) => { item.disabled = false; });
      });
    });
  }
})();
