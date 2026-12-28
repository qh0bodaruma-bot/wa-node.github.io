// 手順の図を、画面に入った順に「線が届く → 次の手順が点灯する」で一度だけ見せる。
// 対象は [data-flow-trace] の図と、その中の [data-flow-step]。隠すのは線と色だけで、文字は常に表示する。
// 動きを減らす設定・IntersectionObserver 非対応・監視が動かない環境では、完成した図のまま見せる（フェイルオープン）。
// 状態のクラス：図の is-armed（待機中）、手順の is-linked（次の手順への線が引かれる）・is-lit（点灯）。

import { isReducedMotion, onReducedMotionChange } from './motion-pref';

/** 線が次の手順に届くまでの時間（ミリ秒）。図の data-flow-draw で変えられる。CSS には --flow-draw で渡す */
const DRAW_MS = 420;
/** 点灯してから、次の線を引き始めるまでの間 */
const HOLD_MS = 120;
/** 監視から一度も通知が来ないときに、完成した図へ戻すまでの時間 */
const SAFETY_MS = 2500;

function traceFigure(figure: HTMLElement): () => void {
  const steps = [...figure.querySelectorAll<HTMLElement>('[data-flow-step]')];
  if (steps.length < 2) return () => {};
  // 図の中に線の SVG がある場合は、手順の間ごとの <g> を対応させる
  const links = [...figure.querySelectorAll<SVGGElement>('.sl-links g')];
  // すでに通り過ぎた位置から表示した場合は、完成した図のままにする
  if (figure.getBoundingClientRect().bottom < 0) return () => {};

  const drawMs = Number(figure.dataset.flowDraw) || DRAW_MS;
  const timers = new Set<number>();
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
  };
  let reached = -1;
  let next = 0;
  let busy = false;
  let delivered = false;

  figure.style.setProperty('--flow-draw', `${drawMs}ms`);
  figure.classList.add('is-armed');

  function finish() {
    io.disconnect();
    timers.forEach((id) => clearTimeout(id));
    timers.clear();
    figure.classList.remove('is-armed');
    steps.forEach((step) => step.classList.remove('is-linked', 'is-lit'));
    links.forEach((link) => link.classList.remove('is-drawn'));
  }

  function advance() {
    if (busy || next > reached) return;
    busy = true;
    const step = steps[next];
    const light = () => {
      step.classList.add('is-lit');
      next += 1;
      if (next >= steps.length) { later(finish, 600); return; }
      later(() => { busy = false; advance(); }, HOLD_MS);
    };
    if (next === 0) { light(); return; }
    steps[next - 1].classList.add('is-linked');
    links[next - 1]?.classList.add('is-drawn');
    later(light, drawMs);
  }

  const io = new IntersectionObserver((entries) => {
    delivered = true;
    entries.forEach((entry) => {
      if (!entry.isIntersecting && entry.boundingClientRect.bottom > 0) return;
      reached = Math.max(reached, steps.indexOf(entry.target as HTMLElement));
      io.unobserve(entry.target);
    });
    advance();
  }, { rootMargin: '0px 0px -15% 0px' });
  steps.forEach((step) => io.observe(step));
  later(() => { if (!delivered) finish(); }, SAFETY_MS);

  return finish;
}

export function initFlowTrace(root: ParentNode = document): () => void {
  if (isReducedMotion() || !('IntersectionObserver' in window)) return () => {};
  // 裏のタブで開かれた間は完成した図のままにし、表に出てから始める
  if (document.visibilityState !== 'visible') {
    let stop = () => {};
    const start = () => {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', start);
      stop = initFlowTrace(root);
    };
    document.addEventListener('visibilitychange', start);
    return () => { document.removeEventListener('visibilitychange', start); stop(); };
  }
  const stops = [...root.querySelectorAll<HTMLElement>('[data-flow-trace]')].map(traceFigure);
  if (!stops.length) return () => {};
  const stopWatching = onReducedMotionChange((reduced) => { if (reduced) stops.forEach((stop) => stop()); });
  return () => { stopWatching(); stops.forEach((stop) => stop()); };
}
