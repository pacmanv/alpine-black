// Subtle cursor parallax: the 3D world leans toward the pointer, and glass cards tilt with a glare.

const lerp = (a, b, k) => a + (b - a) * k;

export function createTilt(state) {
  const world = document.getElementById('world');
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const cur = { rx: 0, ry: 0 };
  const cards = new Map();

  // Cards that are also depth layers need an inner element to tilt (the layer owns the Z transform).
  document.querySelectorAll('.layer.tilt').forEach((layer) => {
    const inner = document.createElement('div');
    const moving = ['glass', 'glass-card', 'tilt'].filter((c) => layer.classList.contains(c));
    inner.className = moving.join(' ');
    layer.classList.remove(...moving);
    while (layer.firstChild) inner.appendChild(layer.firstChild);
    layer.appendChild(inner);
    layer.classList.add('tilt-host');
  });

  if (fine && !state.reduceMotion) {
    document.querySelectorAll('.tilt').forEach((el) => {
      const c = { el, rx: 0, ry: 0, trx: 0, try: 0, on: false };
      cards.set(el, c);
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        c.trx = (0.5 - y) * 9;
        c.try = (x - 0.5) * 11;
        c.on = true;
        el.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
        el.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
        el.style.setProperty('--glare', '1');
      });
      el.addEventListener('pointerleave', () => {
        c.trx = 0; c.try = 0; c.on = false;
        el.style.setProperty('--glare', '0');
      });
    });
  }

  return {
    update(s) {
      if (s.reduceMotion) return;
      const k = 1 - Math.exp(-s.dt * 5);
      cur.rx = lerp(cur.rx, fine ? (0.5 - s.py) * 3.2 : 0, k);
      cur.ry = lerp(cur.ry, fine ? (s.px - 0.5) * 4.4 : 0, k);
      world.style.transform = `rotateX(${cur.rx.toFixed(3)}deg) rotateY(${cur.ry.toFixed(3)}deg)`;
      const kc = 1 - Math.exp(-s.dt * 10);
      cards.forEach((c) => {
        if (!c.on && Math.abs(c.rx) < 0.01 && Math.abs(c.ry) < 0.01) return;
        c.rx = lerp(c.rx, c.trx, kc);
        c.ry = lerp(c.ry, c.try, kc);
        c.el.style.transform = `rotateX(${c.rx.toFixed(2)}deg) rotateY(${c.ry.toFixed(2)}deg)`;
      });
    },
  };
}
