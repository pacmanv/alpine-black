// Automotive effects: long-exposure road light trails, a scroll-speed tachometer,
// a swirl-mark correction slider, and hydrophobic water beads on the coating cards.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const DPR = () => Math.min(1.25, devicePixelRatio || 1);

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- road + light trails
export function createRoad(state, depth) {
  const canvas = document.getElementById('road');
  const ctx = canvas.getContext('2d');
  const rand = seeded(7);
  let W = 0;
  let H = 0;
  let phase = 0;
  const trails = Array.from({ length: 26 }, (_, i) => ({
    toward: i % 2 === 0, // headlights come toward the camera, tail lights recede
    lane: (i % 2 === 0 ? 0.35 : -0.35) + (rand() - 0.5) * 0.9,
    u: rand(),
    len: 0.08 + rand() * 0.18,
    speed: 0.6 + rand() * 0.8,
  }));

  function resize() {
    const r = canvas.getBoundingClientRect();
    const d = DPR();
    W = Math.round(r.width * d);
    H = Math.round(r.height * d);
    canvas.width = W;
    canvas.height = H;
  }

  function project(u, lane) {
    const vx = W * 0.6;
    const vy = H * 0.57;
    const k = u * u;
    return [vx + lane * W * 0.9 * k, vy + (H * 1.08 - vy) * k];
  }

  function draw(s, intensity) {
    ctx.clearRect(0, 0, W, H);
    if (intensity <= 0.01) return;
    ctx.globalCompositeOperation = 'lighter';
    // lane dashes
    ctx.strokeStyle = `rgba(242,240,235,${0.07 * intensity})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const u0 = ((i / 14) + phase) % 1;
      const u1 = Math.min(1, u0 + 0.025);
      const [x0, y0] = project(u0, 0.02);
      const [x1, y1] = project(u1, 0.02);
      ctx.lineWidth = 0.5 + u0 * u0 * 5;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
    // light trails
    for (const tr of trails) {
      const head = project(tr.u, tr.lane);
      const tail = project(clamp(tr.toward ? tr.u - tr.len : tr.u + tr.len), tr.lane);
      const g = ctx.createLinearGradient(tail[0], tail[1], head[0], head[1]);
      const col = tr.toward ? '210,230,255' : '255,45,35';
      const a = (tr.toward ? 0.55 : 0.75) * intensity * clamp(tr.u * 3);
      g.addColorStop(0, `rgba(${col},0)`);
      g.addColorStop(1, `rgba(${col},${a.toFixed(3)})`);
      ctx.strokeStyle = g;
      ctx.lineWidth = 0.6 + tr.u * tr.u * 4 * DPR();
      ctx.beginPath(); ctx.moveTo(tail[0], tail[1]); ctx.lineTo(head[0], head[1]); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  resize();
  return {
    resize,
    update(s) {
      if (!depth.inJourney) return;
      const v = (0.05 + s.speed * 0.9) * s.dt;
      phase = (phase + v * 1.4) % 1;
      for (const tr of trails) {
        const du = v * tr.speed * (0.25 + tr.u);
        tr.u += tr.toward ? du : -du * 0.7;
        if (tr.u > 1.05) tr.u = 0.02;
        if (tr.u < 0.01) tr.u = 1;
      }
      // quiet over the hero video, fuller once the camera leaves the hero
      const intensity = s.reduceMotion ? 0.3 : 0.28 + clamp(depth.progress * 6) * 0.5;
      draw(s, intensity);
    },
  };
}

// ---------------------------------------------------------------- tachometer
export function createTach(state, depth) {
  const needle = document.getElementById('tachNeedle');
  const ticks = document.getElementById('tachTicks');
  const secEl = document.getElementById('tachSec');
  const totalEl = document.getElementById('tachTotal');
  const ids = ['packages', 'clarity', 'aftercare', 'detailing', 'record', 'faqs', 'contact'];
  const sections = ids.map((id) => document.getElementById(id)).filter(Boolean);
  const total = depth.sceneCount + sections.length;
  totalEl.textContent = String(total).padStart(2, '0');
  for (let i = 0; i <= 8; i++) {
    const a = ((-120 + i * 30) * Math.PI) / 180;
    const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    l.setAttribute('class', 'tick');
    l.setAttribute('x1', 60 + Math.sin(a) * 40); l.setAttribute('y1', 60 - Math.cos(a) * 40);
    l.setAttribute('x2', 60 + Math.sin(a) * 34); l.setAttribute('y2', 60 - Math.cos(a) * 34);
    ticks.appendChild(l);
  }
  let rpm = 0;
  let lastLabel = '';
  return {
    update(s) {
      const idle = 0.1 + Math.sin(s.t * 9) * 0.006;
      rpm += (Math.max(idle, s.speed) - rpm) * (1 - Math.exp(-s.dt * 8));
      needle.style.transform = `rotate(${(-120 + rpm * 240).toFixed(2)}deg)`;
      let idx = depth.scene + 1;
      if (!depth.inJourney) {
        const mid = s.y + innerHeight * 0.5;
        sections.forEach((sec, i) => { if (sec.offsetTop <= mid) idx = depth.sceneCount + i + 1; });
      }
      const label = String(idx).padStart(2, '0');
      if (label !== lastLabel) { secEl.textContent = label; lastLabel = label; }
    },
  };
}

// ---------------------------------------------------------------- correction slider
export function createCompare() {
  const box = document.getElementById('compare');
  const canvas = document.getElementById('swirls');
  const range = box && box.querySelector('.compare__range');
  if (!box || !canvas || !range) return;
  const setPos = (v) => box.style.setProperty('--pos', `${clamp(v, 0, 100)}%`);
  range.addEventListener('input', () => setPos(Number(range.value)));

  function drawSwirls() {
    const r = box.getBoundingClientRect();
    const d = DPR();
    canvas.width = Math.round(r.width * d);
    canvas.height = Math.round(r.height * d);
    const g = canvas.getContext('2d');
    const rand = seeded(42);
    const W = canvas.width;
    const H = canvas.height;
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.fillRect(0, 0, W, H);
    // circular holograms / swirl marks centred on the light reflections
    [[0.62, 0.32, 1], [0.28, 0.5, 0.7]].forEach(([cx, cy, w]) => {
      for (let i = 0; i < 700 * w; i++) {
        const rr = Math.pow(rand(), 0.7) * Math.max(W, H) * 0.55;
        const a0 = rand() * Math.PI * 2;
        const span = 0.05 + rand() * 0.35;
        g.strokeStyle = `rgba(255,255,255,${(0.04 + rand() * 0.18) * (1 - rr / (Math.max(W, H) * 0.6))})`;
        g.lineWidth = (0.5 + rand() * 0.9) * d;
        g.beginPath();
        g.arc(cx * W, cy * H, rr, a0, a0 + span);
        g.stroke();
      }
    });
  }
  new IntersectionObserver((entries, io) => {
    if (entries.some((e) => e.isIntersecting)) { drawSwirls(); io.disconnect(); }
  }, { rootMargin: '300px' }).observe(box);
  addEventListener('resize', () => { if (canvas.width) drawSwirls(); }, { passive: true });
}

// ---------------------------------------------------------------- hydrophobic beads
function beadSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(24, 22, 2, 32, 32, 30);
  rg.addColorStop(0, 'rgba(255,255,255,0.95)');
  rg.addColorStop(0.18, 'rgba(255,255,255,0.35)');
  rg.addColorStop(0.7, 'rgba(120,130,140,0.12)');
  rg.addColorStop(0.92, 'rgba(255,255,255,0.45)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg;
  g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.fill();
  return c;
}

export function createBeads(state) {
  if (state.reduceMotion) return;
  const sprite = beadSprite();
  document.querySelectorAll('.beads').forEach((card, ci) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'bead-layer';
    canvas.style.opacity = '0';
    canvas.style.transition = 'opacity .5s';
    card.prepend(canvas);
    const g = canvas.getContext('2d');
    const rand = seeded(100 + ci);
    let beads = [];
    let running = false;
    let hover = false;
    let mx = -999;
    let my = -999;
    let W = 0;
    let H = 0;

    const spawn = (b, top = false) => {
      b.x = rand() * W; b.y = top ? rand() * H * 0.3 : rand() * H;
      b.r = (2 + Math.pow(rand(), 2) * 7) * DPR(); b.vx = 0; b.vy = 0; b.grow = top ? 0 : 1; b.run = false;
      return b;
    };
    function setup() {
      const r = card.getBoundingClientRect();
      W = canvas.width = Math.round(r.width * DPR());
      H = canvas.height = Math.round(r.height * DPR());
      beads = Array.from({ length: 90 }, () => spawn({}));
    }
    function frame() {
      g.clearRect(0, 0, W, H);
      let moving = false;
      for (const b of beads) {
        const dx = b.x - mx;
        const dy = b.y - my;
        const dist = Math.hypot(dx, dy);
        if (hover && dist < 90 * DPR()) { b.run = true; b.vx += (dx / (dist + 1)) * 0.6; }
        if (b.run) { b.vy += 0.35 * DPR(); b.vx *= 0.92; b.x += b.vx; b.y += b.vy; moving = true; }
        if (b.grow < 1) { b.grow = Math.min(1, b.grow + 0.04); moving = true; }
        if (b.y - b.r > H) spawn(b, true);
        const size = b.r * 2 * b.grow;
        g.drawImage(sprite, b.x - size / 2, b.y - size / 2, size, size * (b.run ? 1.25 : 0.9));
      }
      if ((hover || moving) && running) requestAnimationFrame(frame);
      else running = false;
    }
    card.addEventListener('pointerenter', () => {
      if (!W) setup();
      hover = true;
      canvas.style.opacity = '1';
      if (!running) { running = true; requestAnimationFrame(frame); }
    });
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      mx = (e.clientX - r.left) * DPR();
      my = (e.clientY - r.top) * DPR();
    });
    card.addEventListener('pointerleave', () => { hover = false; mx = my = -999; canvas.style.opacity = '0'; });
    addEventListener('resize', () => { if (W) setup(); }, { passive: true });
  });
}
