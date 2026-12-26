(() => {
  const source = document.getElementById('playground-source');
  const canvas = document.getElementById('playground-canvas');
  const sampleSelect = document.getElementById('playground-sample');
  const status = document.getElementById('playground-status');
  const clearButton = document.getElementById('playground-clear');
  const copySourceButton = document.getElementById('playground-copy-source');
  const copySvgButton = document.getElementById('playground-copy-svg');
  const downloadSvgButton = document.getElementById('playground-download-svg');
  if (!(source instanceof HTMLTextAreaElement) || !canvas || !status) return;

  let samples = [];
  try {
    const parsed = JSON.parse(document.getElementById('playground-samples')?.textContent ?? '[]');
    if (Array.isArray(parsed)) samples = parsed;
  } catch {}

  let timer = 0;
  let lastWidth = 0;
  let currentSvg = '';
  const CSS_VARS = [
    '--pele-bg',
    '--pele-fg',
    '--pele-fg-on-light',
    '--pele-fg-on-dark',
    '--pele-muted',
    '--pele-line',
    '--pele-surface',
    '--pele-surface-alt',
    '--pele-border',
    '--pele-accent',
    '--pele-critical',
    '--pele-series-1',
    '--pele-series-2',
    '--pele-series-3',
    '--pele-series-4',
    '--pele-series-5',
    '--pele-series-6',
    '--pele-series-7',
    '--pele-series-8',
    '--diagram-divider',
    '--diagram-card-border',
  ];

  const setStatus = (text, error = false) => {
    status.textContent = text;
    if (error) status.dataset.state = 'error';
    else delete status.dataset.state;
  };
  const availableWidth = () => Math.max(240, Math.floor(canvas.clientWidth - 40));

  const standaloneSvg = () => {
    if (!currentSvg) return '';
    const template = document.createElement('template');
    template.innerHTML = currentSvg;
    const svg = template.content.querySelector('svg');
    if (!svg) return currentSvg;
    const style = getComputedStyle(canvas);
    const declarations = CSS_VARS.map((name) => {
      const value = style.getPropertyValue(name).trim();
      return value ? `${name}:${value}` : '';
    }).filter(Boolean);
    const css = `svg{${declarations.join(';')};font-family:${style.fontFamily}}`;
    const node = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    node.textContent = css;
    svg.insertBefore(node, svg.firstChild);
    return new XMLSerializer().serializeToString(svg);
  };

  const draw = () => {
    const text = source.value.trim();
    if (!text) {
      canvas.innerHTML = '<p class="playground-empty">Enter Mermaid source to render a diagram.</p>';
      currentSvg = '';
      setStatus('');
      return;
    }
    if (!window.pele || typeof window.pele.render !== 'function') {
      setStatus('Pele failed to load.', true);
      return;
    }
    const width = availableWidth();
    lastWidth = width;
    try {
      const result = window.pele.render(text, { idPrefix: 'playground-', maxWidth: width });
      canvas.innerHTML = result.svg;
      currentSvg = result.svg;
      document.dispatchEvent(new Event('docs-cli:mark-nested'));
      setStatus(`${Math.round(result.width)} × ${Math.round(result.height)} px`);
    } catch (error) {
      canvas.innerHTML = '';
      currentSvg = '';
      setStatus(error instanceof Error ? error.message : String(error), true);
    }
  };

  const scheduleDraw = () => {
    clearTimeout(timer);
    timer = setTimeout(draw, 140);
  };

  const loadSample = (index) => {
    const sample = samples[index];
    if (!sample) return;
    source.value = sample.source;
    if (sampleSelect) sampleSelect.value = String(index);
    draw();
  };

  const params = new URLSearchParams(location.search);
  const requested = Number(params.get('sample'));
  if (Number.isInteger(requested) && samples[requested]) loadSample(requested);
  else if (samples[0]) loadSample(0);
  else draw();

  if (sampleSelect) {
    sampleSelect.addEventListener('change', () => {
      if (sampleSelect.value === '') return;
      loadSample(Number(sampleSelect.value));
      source.focus();
    });
  }
  source.addEventListener('input', () => {
    if (sampleSelect) sampleSelect.value = '';
    scheduleDraw();
  });
  source.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    event.preventDefault();
    const start = source.selectionStart;
    const end = source.selectionEnd;
    source.setRangeText('  ', start, end, 'end');
    scheduleDraw();
  });
  if (clearButton) {
    clearButton.addEventListener('click', () => {
      source.value = '';
      if (sampleSelect) sampleSelect.value = '';
      draw();
      source.focus();
    });
  }

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (Math.abs(availableWidth() - lastWidth) > 24) draw();
    }, 180);
  });

  const copyText = async (text, button) => {
    if (!text || !button) return;
    try {
      await navigator.clipboard.writeText(text);
      const original = button.textContent;
      button.textContent = 'Copied';
      setTimeout(() => { button.textContent = original; }, 1200);
    } catch {}
  };
  if (copySourceButton) copySourceButton.addEventListener('click', () => copyText(source.value, copySourceButton));
  if (copySvgButton) copySvgButton.addEventListener('click', () => copyText(standaloneSvg(), copySvgButton));
  if (downloadSvgButton) {
    downloadSvgButton.addEventListener('click', () => {
      const svg = standaloneSvg();
      if (!svg) return;
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'diagram.svg';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
})();
