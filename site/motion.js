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
  for (const { on, to, duration, delay = 0, ease = EASE } of steps) {
    if (!on?.isConnected) continue;
    const animation = motion.animate(on, to, { duration, delay, ease });
    setTimeout(() => {
      animation.cancel();
      for (const property of Object.keys(to)) on.style[property] = '';
    }, (duration + delay) * 1000 + 300);
  }
}

// The page is drawn again every minute, so what was seen is remembered by its name and not by
// its element.
const seen = new Set();
const watchers = new Map();
function onceSeen(name, elements, threshold, act) {
  watchers.get(name)?.disconnect();
  const all = [...elements];
  const watcher = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        watcher.unobserve(target);
        seen.add(name + all.indexOf(target));
        act(target);
      }
    },
    { threshold },
  );
  watchers.set(name, watcher);
  all.forEach((element, i) => seen.has(name + i) || watcher.observe(element));
}

// From left to right, as time goes: the river up to its last height, then the model.
export function drawWhenSeen(box) {
  onceSeen('chart', [box], 0.35, () => drawChart(box));
}

export function drawChart(box) {
  const find = (name) => box.querySelector(name);
  const across = { clipPath: ['inset(-9px 100% -9px -9px)', 'inset(-9px -9px -9px -9px)'] };
  const ease = [0.45, 0, 0.2, 1];
  play([
    { on: find('.chart-line'), to: across, duration: 1.4, ease },
    { on: find('.chart-water'), to: across, duration: 1.4, ease },
    { on: find('.chart-dot'), to: { transform: ['scale(0)', 'scale(1.7)', 'scale(1)'] }, duration: 0.6, delay: 1.2 },
    { on: find('.chart-model'), to: across, duration: 1.3, delay: 0.8, ease },
    { on: find('.chart-range'), to: across, duration: 0.8, delay: 1.5, ease },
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
    [...group.querySelectorAll('.level-water')].slice(0, 12).map((water, i) => ({
      on: water,
      to: { clipPath: ['inset(0 100% 0 0)', 'inset(0 0% 0 0)'] },
      duration: 0.5,
      delay: i * 0.03,
    })),
  );
}

// The decimals of a height roll into place and the plain text comes back when they stop. The
// metres stay still, so that no one glimpses a flood that is not there.
export function rollHeights(elements) {
  if (reduced.matches || document.hidden) return;
  for (const element of elements) {
    const text = element.textContent;
    if (!/^\d+,\d+ m$/.test(text)) continue;
    const [metres, decimals] = text.split(',');
    element.innerHTML = `${metres},${decimals.replace(/\d/g, (digit) => {
      const reel = Array.from({ length: 10 }, (_, i) => (Number(digit) + i) % 10).join('\n');
      return `<span class="digit"><span data-reel="${reel}">${digit}</span></span>`;
    })}`;
    [...element.querySelectorAll('[data-reel]')].forEach((reel, i) => {
      reel.animate({ transform: ['translateY(10lh)', 'none'] }, { duration: 800 + i * 250, easing: `cubic-bezier(${EASE})` });
    });
    setTimeout(() => (element.textContent = text), 1100);
  }
}

// The cards further down roll theirs the first time each is seen.
export function rollWhenSeen(cards) {
  onceSeen('card', cards, 0.5, (card) => rollHeights(card.querySelectorAll('td b')));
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
