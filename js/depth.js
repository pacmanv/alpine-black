// Scroll-linked Z-depth: the pinned journey flies the camera through scenes along Z,
// and content sections rise out of depth as they enter. Only transform/opacity are written.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const HOLD = 0.2; // fraction of each segment the camera rests on a scene

export function createDepth(state) {
  const journey = document.querySelector('.journey');
  const world = document.getElementById('world');
  const scenes = [...world.querySelectorAll('.scene')];
  const backdrop = document.getElementById('heroBackdrop');
  const video = document.getElementById('heroVideo');
  const reveals = [...document.querySelectorAll('.depth')].map((el) => ({ el, dz: parseFloat(el.style.getPropertyValue('--dz')) || -240, top: 0, h: 0, last: '' }));
  const N = scenes.length;
  const geo = { top: 0, len: 1, gap: 1500, vh: innerHeight };
  const out = { progress: 0, scene: 0, inJourney: true, journeyEnd: 0, sceneCount: N, sceneScroll: (k) => geo.top + (k / (N - 1)) * geo.len };

  function resize() {
    geo.vh = innerHeight;
    geo.top = journey.offsetTop;
    geo.len = Math.max(1, journey.offsetHeight - geo.vh);
    geo.gap = innerWidth < 980 ? 1100 : 1500;
    out.journeyEnd = geo.top + journey.offsetHeight;
    for (const r of reveals) {
      const rect = r.el.getBoundingClientRect();
      r.top = rect.top + scrollY - (parseFloat(r.el.style.translate?.split(' ')[1]) || 0);
      r.h = rect.height;
    }
  }

  function updateJourney(sy) {
    const p = clamp((sy - geo.top) / geo.len);
    const x = p * (N - 1);
    const i = Math.min(N - 2, Math.floor(x));
    const f = x - i;
    const cam = (i + smooth(clamp((f - HOLD) / (1 - 2 * HOLD)))) * geo.gap;
    out.progress = p;
    out.scene = Math.round(cam / geo.gap);
    scenes.forEach((s, k) => {
      const z = cam - k * geo.gap;
      const o = z < 0 ? clamp(1 + z / (geo.gap * 0.85)) : clamp(1 - z / (geo.gap * 0.32));
      s.style.transform = `translate3d(0,0,${z.toFixed(1)}px)`;
      s.style.setProperty('--o', o.toFixed(3));
      s.classList.toggle('is-on', o > 0.01);
      s.classList.toggle('is-active', Math.abs(z) < geo.gap * 0.3);
    });
    const vo = clamp(1 - x * 1.25);
    backdrop.style.opacity = vo.toFixed(3);
    if (video) {
      if (vo <= 0.01 && !video.paused) video.pause();
      else if (vo > 0.01 && video.paused && document.body.classList.contains('is-ready') && !state.reduceMotion) video.play().catch(() => {});
    }
  }

  function updateReveals(sy) {
    const vh = geo.vh;
    for (const r of reveals) {
      const center = r.top + r.h / 2 - sy;
      if (center < -vh || center > vh * 2) continue;
      const d = (center - vh * 0.5) / vh; // 0 at viewport centre, +ve below
      const e = clamp((d - 0.08) / 0.62);
      const tz = r.dz * e;
      const ty = 70 * e;
      const op = 1 - clamp((d - 0.3) / 0.45) * 0.85;
      const key = `${ty.toFixed(1)}|${tz.toFixed(1)}|${op.toFixed(2)}`;
      if (key === r.last) continue;
      r.last = key;
      r.el.style.translate = `0 ${ty.toFixed(1)}px ${tz.toFixed(1)}px`;
      r.el.style.opacity = op.toFixed(3);
    }
  }

  resize();
  addEventListener('load', resize);
  if (document.fonts) document.fonts.ready.then(resize);

  out.resize = resize;
  out.update = (s) => {
    if (s.reduceMotion) return;
    out.inJourney = s.sy < out.journeyEnd;
    if (out.inJourney || s.sy < out.journeyEnd + geo.vh) updateJourney(s.sy);
    updateReveals(s.sy);
  };
  return out;
}
