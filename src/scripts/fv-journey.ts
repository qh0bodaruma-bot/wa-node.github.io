// トップ：問い合わせの札が背骨を下り、章に合わせて文字が変わる。見出しのマーカーと確認のチェックも、スクロールの位置で付ける。
// rAF や IntersectionObserver に頼らず scroll と resize で判定し、動きを減らす設定では最初から全部付けた状態で止める（フェイルオープン）。
const WORDS: Record<string, string[]> = {
  ja: ['LINEで受付', '内容を整理', '対応範囲を確認', '顧客管理に登録', '人が確認', 'ご相談へ'],
  en: ['Received on LINE', 'Sorted out', 'Scope checked', 'Recorded', 'Checked by hand', 'Talk to us'],
  fr: ['Reçu sur LINE', 'Clarifié', 'Périmètre vérifié', 'Enregistré', 'Vérifié', 'Échangeons'],
};

export function initFvJourney() {
  const main = document.getElementById('main');
  if (!main || main.dataset.journey === 'on') return;
  main.dataset.journey = 'on';
  const lang = (document.documentElement.lang || 'ja').slice(0, 2);
  const words = WORDS[lang] || WORDS.ja;
  const labels = [...main.querySelectorAll<HTMLElement>('.axis-label')];
  if (!labels.length) return;
  const token = document.createElement('div');
  token.className = 'fv-token';
  token.setAttribute('aria-hidden', 'true');
  main.appendChild(token);
  const marks = [...main.querySelectorAll<HTMLElement>('.s-section h2, .s-contact-band h2')];
  marks.forEach((h) => {
    h.classList.add('fv-mark');
    // マーカーは文字の幅に合わせるため、各行の中身を内側の inline 要素で包む（見出しの表示用の span は触らない）
    const hosts = h.querySelector(':scope > span') ? [...h.querySelectorAll<HTMLElement>(':scope > span')] : [h];
    hosts.forEach((host) => {
      const inner = document.createElement('span');
      inner.className = 'fv-mark-text';
      while (host.firstChild) inner.appendChild(host.firstChild);
      host.appendChild(inner);
    });
  });
  const checks = [...main.querySelectorAll<HTMLElement>('.why-checks li')];
  const reduced = () => document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current = -1;

  const update = () => {
    const mainTop = main.getBoundingClientRect().top + scrollY;
    const spineX = parseFloat(getComputedStyle(main, '::after').left) || 24;
    const labelY = labels.map((l) => l.getBoundingClientRect().top + scrollY + l.offsetHeight / 2 - mainTop);
    const vh = innerHeight;
    const still = reduced();
    let y = scrollY + vh * 0.55 - mainTop;
    y = Math.max(labelY[0], Math.min(labelY[labelY.length - 1], y));
    let idx = 0;
    labelY.forEach((ly, i) => { if (ly <= y + 1) idx = i; });
    if (still) y = labelY[idx];
    token.style.left = `${spineX}px`;
    token.style.top = `${y}px`;
    if (idx !== current) {
      current = idx;
      token.textContent = words[Math.min(idx, words.length - 1)];
      if (!still) { token.classList.remove('is-swap'); void token.offsetWidth; token.classList.add('is-swap'); }
    }
    labels.forEach((l, i) => l.classList.toggle('is-passed', i < idx));
    marks.forEach((h) => { if (still || h.getBoundingClientRect().top < vh * 0.8) h.classList.add('is-marked'); });
    checks.forEach((li) => { if (still || li.getBoundingClientRect().top < vh * 0.7) li.classList.add('is-checked'); });
  };
  update();
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  const timer = setTimeout(update, 1500);
  // ページ遷移（ClientRouter）で別のページへ移るときは、監視を外す
  document.addEventListener('astro:before-swap', () => {
    removeEventListener('scroll', update);
    removeEventListener('resize', update);
    clearTimeout(timer);
  }, { once: true });
}
