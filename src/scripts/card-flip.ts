// 一覧の絞り込みで、残ったカードは前の位置から新しい位置へ滑らせ、新しく出たカードは少し下から出す。
// 表示・非表示の切り替えは呼び出し側（change）が行い、ここは切り替え後の見せ方だけを受け持つ。
// 公式のLINEアイコンを含むカードは、アイコンの大きさと色が変わらないよう、位置だけを動かす（拡大縮小・透過をしない）。

const DURATION = 320;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
/** これより遠い移動は、画面を横切って見えるため「新しく出たカード」として扱う（画面の高さに対する割合） */
const FAR = 0.6;

const running = new WeakMap<HTMLElement, Animation>();

/** cards の data-flip-id が同じ要素は、別の区画にあっても同じカードとして位置を引き継ぐ */
export function flipCards(cards: HTMLElement[], change: () => void) {
  if (typeof Element.prototype.animate !== 'function') { change(); return; }
  const shown = (el: HTMLElement) => el.getClientRects().length > 0;
  const before = new Map<string, DOMRect>();
  cards.forEach((el) => { if (shown(el)) before.set(el.dataset.flipId!, el.getBoundingClientRect()); });

  change();

  cards.forEach((el) => running.get(el)?.cancel());
  // 位置は、動かし始める前にまとめて測る
  const after = cards.filter(shown).map((el) => ({ el, rect: el.getBoundingClientRect() }));
  let entered = 0;
  after.forEach(({ el, rect }) => {
    if (rect.bottom < 0 || rect.top > innerHeight) return;
    const from = before.get(el.dataset.flipId!);
    const dx = from ? from.left - rect.left : 0;
    const dy = from ? from.top - rect.top : 0;
    const moved = from && Math.hypot(dx, dy) < innerHeight * FAR;
    if (moved && Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    const start: Keyframe = moved
      ? { transform: `translate(${dx}px, ${dy}px)` }
      : { transform: 'translateY(16px)', ...(el.querySelector('.si-line') ? {} : { opacity: 0 }) };
    const delay = moved ? 0 : Math.min(entered++, 5) * 30;
    running.set(el, el.animate([start, { transform: 'none' }], { duration: DURATION, delay, easing: EASE, fill: 'backwards' }));
  });
}

export function stopFlip(cards: HTMLElement[]) {
  cards.forEach((el) => running.get(el)?.cancel());
}
