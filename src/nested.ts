// Runs in the browser page to mark frames and shapes drawn inside a cluster or sequence frame.
export const NESTED_FRAMES_SCRIPT = `(() => {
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
  for (const svg of document.querySelectorAll('svg.pele')) markNested(svg);
})();`;
