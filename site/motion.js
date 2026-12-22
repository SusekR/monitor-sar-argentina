// Motion that needs figures or timing; the rest is in styles.css. The measured river draws up
// to now, then what the model says; the two pushes run towards Zárate; a gauge fills when its group is
// opened. Everything is visible without it: if the library fails, nothing waits.

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const EASE = [0.16, 1, 0.3, 1];
let library;

// A page in the background can freeze an animation halfway, so every one is undone
// shortly after it should have ended, which leaves the element as the CSS has it.
async function play(steps) {
  if (reduced.matches || document.hidden) return;
  library ??= import('./vendor/motion-mini.js').catch(() => null);
  const motion = await library;
  if (!motion) return;
  for (const { on, to, duration, delay = 0 } of steps) {
    if (!on?.isConnected) continue;
    const animation = motion.animate(on, to, { duration, delay, ease: EASE });
    setTimeout(() => {
      animation.cancel();
      for (const property of Object.keys(to)) on.style[property] = '';
    }, (duration + delay) * 1000 + 300);
  }
}

export function drawChart(svg) {
  if (!svg) return;
  const find = (name) => svg.querySelector(name);
  play([
    { on: find('.chart-line'), to: { strokeDasharray: ['0 1', '1 0'] }, duration: 0.8 },
    { on: find('.chart-water'), to: { opacity: [0, 1] }, duration: 0.8 },
    { on: find('.chart-model'), to: { opacity: [0, 1] }, duration: 0.5, delay: 0.5 },
    { on: find('.chart-range'), to: { opacity: [0, 0.13] }, duration: 0.5, delay: 0.5 },
  ]);
}

// Once, when the river comes into view.
export function runRiver(river) {
  new IntersectionObserver(
    ([entry], observer) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const axis = matchMedia('(min-width: 64rem)').matches ? 'scaleX' : 'scaleY';
      play(
        [...river.querySelectorAll('.stop-band')].map((band, i, all) => ({
          on: band,
          to: { transform: [`${axis}(0)`, `${axis}(1)`] },
          duration: 0.45,
          delay: i === all.length - 1 ? 0 : i * 0.08,
        })),
      );
    },
    { threshold: 0.3 },
  ).observe(river);
}

export function fillGauges(group) {
  play(
    [...group.querySelectorAll('.water')].slice(0, 12).map((water, i) => ({
      on: water,
      to: { clipPath: ['inset(0 100% 0 0)', getComputedStyle(water).clipPath] },
      duration: 0.5,
      delay: i * 0.03,
    })),
  );
}

export function regroup(groups) {
  play(
    [...groups.children].map((group, i) => ({
      on: group.querySelector('summary'),
      to: { opacity: [0.2, 1], transform: ['translateY(6px)', 'translateY(0px)'] },
      duration: 0.25,
      delay: Math.min(i, 6) * 0.03,
    })),
  );
}
