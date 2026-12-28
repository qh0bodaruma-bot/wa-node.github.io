// 役割分担の図：手順の枠の位置を測り、次の手順へ渡す線（折れ線と矢じり）を引く。
// 幅の広い並びのときだけ描く。描けない環境では、CSS の小さな矢印がそのまま残る。

const RADIUS = 10;
const HEAD = 6;

function draw(figure: HTMLElement) {
  const svg = figure.querySelector<SVGSVGElement>('.sl-links');
  const steps = [...figure.querySelectorAll<HTMLElement>('.sl-step')];
  if (!svg) return;
  if (getComputedStyle(svg).display === 'none') { figure.classList.remove('has-links'); return; }
  const base = svg.getBoundingClientRect();
  if (!base.width) return;

  [...svg.querySelectorAll<SVGGElement>('g')].forEach((group, i) => {
    if (!steps[i + 1]) return;
    const from = steps[i].getBoundingClientRect();
    const to = steps[i + 1].getBoundingClientRect();
    const x1 = from.right - base.left;
    const y1 = from.top + from.height / 2 - base.top;
    let line: string;
    let head: string;
    if (Math.abs(from.top + from.height / 2 - (to.top + to.height / 2)) < 4) {
      // 同じ帯の中：右へまっすぐ
      const x2 = to.left - base.left - 1;
      line = `M${x1} ${y1}H${x2}`;
      head = `M${x2 - HEAD} ${y1 - HEAD}L${x2} ${y1}L${x2 - HEAD} ${y1 + HEAD}`;
    } else {
      // 別の帯へ：右へ出て、次の枠の中央へ曲がる
      const down = to.top > from.top;
      const dir = down ? 1 : -1;
      const x2 = to.left + to.width / 2 - base.left;
      const y2 = (down ? to.top - 1 : to.bottom + 1) - base.top;
      line = `M${x1} ${y1}H${x2 - RADIUS}Q${x2} ${y1} ${x2} ${y1 + RADIUS * dir}V${y2}`;
      head = `M${x2 - HEAD} ${y2 - HEAD * dir}L${x2} ${y2}L${x2 + HEAD} ${y2 - HEAD * dir}`;
    }
    group.querySelector('.sl-link')?.setAttribute('d', line);
    group.querySelector('.sl-packet')?.setAttribute('d', line);
    group.querySelector('.sl-head')?.setAttribute('d', head);
  });
  figure.classList.add('has-links');
}

export function initSwimlaneLinks(root: ParentNode = document): () => void {
  const figures = [...root.querySelectorAll<HTMLElement>('.swimlane')];
  if (!figures.length) return () => {};
  figures.forEach(draw);
  if (!('ResizeObserver' in window)) {
    const redraw = () => figures.forEach(draw);
    window.addEventListener('resize', redraw);
    return () => window.removeEventListener('resize', redraw);
  }
  const ro = new ResizeObserver(() => figures.forEach(draw));
  figures.forEach((figure) => { ro.observe(figure); figure.querySelectorAll('.sl-step').forEach((step) => ro.observe(step)); });
  return () => ro.disconnect();
}
