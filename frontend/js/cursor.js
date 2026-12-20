
export function startCursor(reticle) {
  const enabled = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const node = document.createElement('div');
  const ring = document.createElement('div');
  node.className = 'pointer-node';
  ring.className = 'pointer-ring';
  node.setAttribute('aria-hidden', 'true');
  ring.setAttribute('aria-hidden', 'true');
  node.innerHTML = reticle;
  ring.innerHTML = '<span>INSPECT SLAB</span>';
  document.body.append(node, ring);

  let x, y, trailX, trailY, targetX, targetY, frame;
  const place = (element, left, top) => {
    element.style.transform = `translate3d(${left}px,${top}px,0)`;
  };
  function draw() {
    trailX += (targetX - trailX) * .2;
    trailY += (targetY - trailY) * .2;
    place(ring, trailX, trailY);
    frame = Math.abs(targetX - trailX) + Math.abs(targetY - trailY) > .12 ? requestAnimationFrame(draw) : null;
  }

  function hide() {
    delete document.body.dataset.reticle;
    if (frame) cancelAnimationFrame(frame);
    frame = null;
    trailX = undefined;
  }

  document.addEventListener('pointermove', event => {
    if (!enabled.matches || event.pointerType !== 'mouse' || !(event.target instanceof Element)) return hide();
    const slab = event.target.closest('[data-inspect]');
    const magnet = event.target.closest('a, button, .filter-choice');
    if (!slab && event.target.closest('input, select, .rotator')) return hide();
    x = event.clientX;
    y = event.clientY;
    const rect = magnet && !slab ? magnet.getBoundingClientRect() : null;
    targetX = rect ? rect.left + rect.width / 2 : x;
    targetY = rect ? rect.top + rect.height / 2 : y;
    if (trailX === undefined) { trailX = x; trailY = y; }
    ring.dataset.mode = slab ? 'slab' : rect ? 'magnet' : '';
    const accent = slab && getComputedStyle(slab).getPropertyValue('--rarity').trim();
    ring.style.setProperty('--cursor-hue', accent || 'var(--champagne)');
    node.style.setProperty('--cursor-hue', accent || 'var(--champagne)');
    place(node, x, y);
    document.body.dataset.reticle = 'true';
    if (!frame) frame = requestAnimationFrame(draw);
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', hide);
  document.addEventListener('keydown', hide);
  window.addEventListener('blur', hide);
  enabled.addEventListener('change', hide);
}
