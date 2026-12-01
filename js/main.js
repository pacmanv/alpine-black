// Boot: fast loader, one shared rAF loop with smoothed scroll, and the feature modules.

import { createDepth } from './depth.js';
import { createTilt } from './tilt.js';
import { createRoad, createTach, createCompare, createBeads } from './car-fx.js';
import { initUi } from './ui.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LOADER_MIN_MS = 650;
const LOADER_MAX_MS = 1500;

const state = { y: scrollY, sy: scrollY, vel: 0, speed: 0, px: 0.5, py: 0.5, dt: 0.016, t: 0, reduceMotion };

function runLoader() {
  const loader = document.getElementById('loader');
  const bar = document.getElementById('loaderBar');
  const pct = document.getElementById('loaderPct');
  const start = performance.now();
  let target = 0.15;
  let shown = 0;
  const bump = (v) => { target = Math.max(target, v); };
  const poster = new Image();
  poster.src = 'assets/abHero.webp';
  const tasks = [
    document.fonts.ready.then(() => bump(0.55)),
    (poster.decode ? poster.decode() : Promise.resolve()).catch(() => {}).then(() => bump(0.85)),
  ];
  Promise.all(tasks).then(() => bump(1));
  return new Promise((resolve) => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      bar.style.transform = 'scaleX(1)';
      pct.textContent = '100';
      loader.classList.add('is-done');
      document.body.classList.remove('is-loading');
      document.body.classList.add('is-ready');
      setTimeout(() => loader.classList.add('is-gone'), 950);
      resolve();
    };
    const tick = (now) => {
      if (finished) return;
      const elapsed = now - start;
      const goal = elapsed > LOADER_MAX_MS ? 1 : Math.min(target, elapsed / LOADER_MIN_MS);
      shown += (goal - shown) * 0.22;
      if (goal === 1 && shown > 0.995) shown = 1;
      bar.style.transform = `scaleX(${shown})`;
      pct.textContent = String(Math.round(shown * 100)).padStart(3, '0');
      if (shown < 1) requestAnimationFrame(tick);
      else finish();
    };
    requestAnimationFrame(tick);
    // rAF pauses in background tabs; never leave the visitor stuck on the loader
    setTimeout(finish, LOADER_MAX_MS + 400);
  });
}

function startLoop(modules) {
  let last = performance.now();
  const frame = (now) => {
    state.dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    state.t = now / 1000;
    last = now;
    state.y = scrollY;
    const prev = state.sy;
    const k = reduceMotion ? 1 : 1 - Math.exp(-state.dt * 9);
    state.sy += (state.y - state.sy) * k;
    if (Math.abs(state.y - state.sy) < 0.05) state.sy = state.y;
    state.vel = (state.sy - prev) / state.dt;
    state.speed += (Math.min(1, Math.abs(state.vel) / 2600) - state.speed) * (1 - Math.exp(-state.dt * 6));
    for (const m of modules) m.update(state);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function boot() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (!location.hash) scrollTo(0, 0);
  addEventListener('pointermove', (e) => {
    state.px = e.clientX / innerWidth;
    state.py = e.clientY / innerHeight;
  }, { passive: true });

  const depth = createDepth(state);
  const modules = [depth, createTilt(state), createRoad(state, depth), createTach(state, depth)];
  createCompare();
  createBeads(state);
  initUi(depth);
  addEventListener('resize', () => modules.forEach((m) => m.resize && m.resize()), { passive: true });
  startLoop(modules);

  runLoader().then(() => {
    const video = document.getElementById('heroVideo');
    if (video && !reduceMotion) video.play().catch(() => { /* autoplay blocked: poster stays */ });
  });
}

boot();
