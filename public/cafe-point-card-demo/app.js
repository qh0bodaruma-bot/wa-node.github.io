const $ = selector => document.querySelector(selector);
const BASE = '/cafe-point-card-demo/';
const storageKey = 'cafe-demo-wallet-v1';
let current, stream, scanFrame, busy = false;
const screen = new URL(location.href).searchParams.get('screen');
const page = screen === 'tablet' ? 'tablet' : screen === 'ticket' ? 'ticket' : 'customer';
$(`#${page}`).hidden = false;
document.querySelectorAll('.demo-switch a').forEach(link => { if (link.dataset.page === page) link.setAttribute('aria-current', 'page'); });

// 公開用の静的版：元はNodeサーバーが担う署名・付与制限を、このブラウザ内で再現する。
// 状態はlocalStorageだけに保存し、外部へ送信しない。
const SLOT_SECONDS = 30, DEMO_LAT = 0, DEMO_LNG = 0, RADIUS = 150;
const stateKey = 'cafe-demo-state-v1', deviceKey = 'cafe-demo-device-v1';
const enc = new TextEncoder();
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const randomHex = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const b64url = text => btoa(String.fromCharCode(...enc.encode(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = text => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
const dayJST = ms => new Date(ms + 9 * 3600_000).toISOString().slice(0, 10);
const fail = message => new Error(message);
function loadState() {
  let state;
  try { state = JSON.parse(localStorage.getItem(stateKey)); } catch {}
  if (!state || typeof state.key !== 'string' || typeof state.devices !== 'object') { state = { key: randomHex(32), devices: {} }; saveState(state); }
  return state;
}
function saveState(state) { localStorage.setItem(stateKey, JSON.stringify(state)); }
async function sign(key, value) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(value)));
  return btoa(String.fromCharCode(...sig)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const digest = async value => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(value))));
const slot = () => Math.floor(Date.now() / (SLOT_SECONDS * 1000));
async function issue(state, id, value) {
  const payload = b64url(JSON.stringify({ id, points: value.points, tickets: value.tickets, revision: value.revision }));
  const token = `${payload}.${await sign(state.key, `wallet:${payload}`)}`;
  state.devices[id].hash = await digest(token);
  saveState(state);
  return { wallet: token, points: value.points, tickets: value.tickets, lastDate: state.devices[id].date };
}
async function readWallet(state, id, token) {
  if (typeof token !== 'string' || token.length > 12000) throw fail('端末内のカードを読み込めません。');
  const [payload, signature, extra] = token.split('.');
  if (extra || signature !== await sign(state.key, `wallet:${payload}`)) throw fail('カードの署名が一致しません。');
  let value;
  try { value = JSON.parse(fromB64url(payload)); } catch { throw fail('カードが不正です。'); }
  if (value.id !== id || !state.devices[id] || state.devices[id].hash !== await digest(token)) throw fail('カードが更新されています。元のウィンドウで再読み込みしてください。');
  return value;
}
async function createDevice(points) {
  const state = loadState();
  const id = randomHex(24);
  state.devices[id] = { date: null, hash: '' };
  localStorage.setItem(deviceKey, id);
  return issue(state, id, { points, tickets: [], revision: 0 });
}
async function currentQR() {
  const state = loadState(), n = slot();
  const code = `${n}.${await sign(state.key, `qr:${n}`)}`;
  return { code, expiresAt: (n + 1) * SLOT_SECONDS * 1000, serverTime: Date.now() };
}
const local = {
  async qr() {
    const qr = await currentQR();
    const url = `${location.origin}${BASE}?code=${encodeURIComponent(qr.code)}`;
    return { ...qr, url, image: await QRCode.toDataURL(url, { width: 640, margin: 4, errorCorrectionLevel: 'M' }) };
  },
  async session(body) {
    const id = localStorage.getItem(deviceKey);
    const state = loadState();
    if (!id || !state.devices[id]) return createDevice(0);
    const value = await readWallet(state, id, body.wallet);
    return { wallet: body.wallet, points: value.points, tickets: value.tickets, lastDate: state.devices[id].date };
  },
  async 'demo/new'(body) {
    if (![0, 4].includes(body.points)) throw fail('デモのポイント数が不正です。');
    return createDevice(body.points);
  },
  async claim(body) {
    const id = localStorage.getItem(deviceKey);
    const state = loadState();
    if (!id) throw fail('先にポイントカードを開いてください。');
    const value = await readWallet(state, id, body.wallet);
    if (body.code !== (await currentQR()).code) throw fail('QRの期限が切れているか、コードが無効です。店頭の新しいQRを読み取ってください。');
    if (state.devices[id].date === dayJST(Date.now())) throw fail('今日はすでにポイントを受け取っています。また明日お越しください。');
    if (body.geoEnabled) {
      const p = body.position;
      if (!p || !Number.isFinite(p.latitude) || !Number.isFinite(p.longitude)) throw fail('位置情報の許可が必要です。許可するか、デモ設定をオフにしてください。');
      const rad = d => d * Math.PI / 180;
      const a = Math.sin(rad(p.latitude - DEMO_LAT) / 2) ** 2 + Math.cos(rad(DEMO_LAT)) * Math.cos(rad(p.latitude)) * Math.sin(rad(p.longitude - DEMO_LNG) / 2) ** 2;
      const distance = 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
      if (distance > RADIUS) throw fail('デモ店舗の範囲外です。デモ設定をオフにしてお試しください。');
    }
    value.points += 1; value.revision += 1;
    if (value.points >= 5) { value.points -= 5; value.tickets.push({ id: randomHex(12), used: false }); }
    state.devices[id].date = dayJST(Date.now());
    return issue(state, id, value);
  },
  async redeem(body) {
    const id = localStorage.getItem(deviceKey);
    const state = loadState();
    const value = await readWallet(state, id, body.wallet);
    const ticket = value.tickets.find(t => t.id === body.ticketId);
    if (!ticket || ticket.used) throw fail('この特典券は使用済み、または見つかりません。');
    ticket.used = true; value.revision += 1;
    return issue(state, id, value);
  }
};
async function api(url, body) {
  const handler = local[url.replace(/^\/api\//, '')];
  if (!handler) throw fail('操作が見つかりません。');
  return handler(body ?? {});
}
function message(text, error = false) {
  const node = $(page === 'ticket' ? '#ticket-message' : '#message');
  node.textContent = text;
  node.classList.toggle('error', error);
}
function persist(data) {
  localStorage.setItem(storageKey, data.wallet);
  current = data;
  render();
}
function render() {
  $('#point-count').textContent = current.points;
  $('#remaining').textContent = `あと${5 - current.points}ポイントで特典券`;
  $('.stamps').replaceChildren(...Array.from({ length: 5 }, (_, i) => {
    const li = document.createElement('li'); li.textContent = i + 1; li.classList.toggle('filled', i < current.points); li.setAttribute('aria-label', `${i + 1}ポイント目${i < current.points ? ' 取得済み' : ' 未取得'}`); return li;
  }));
  const available = current.tickets.filter(t => !t.used).length;
  $('#ticket-link').hidden = !current.tickets.length;
  $('#ticket-count').textContent = `未使用 ${available}枚`;
  $('#tickets').replaceChildren(...current.tickets.map(ticket => {
    const article = document.createElement('article'); article.className = `ticket-card${ticket.used ? ' ticket-used' : ''}`;
    const main = document.createElement('div'); main.className = 'ticket-main';
    const name = document.createElement('p'); name.textContent = '余白喫茶 / DEMO';
    const title = document.createElement('h2'); title.textContent = 'ドリンク1杯無料';
    const detail = document.createElement('p'); detail.textContent = 'お好きなドリンクを1杯お選びください。';
    const clock = document.createElement('p'); clock.className = 'ticket-time'; clock.textContent = ticket.used ? '使用済み' : new Date().toLocaleTimeString('ja-JP', { hour12: false });
    const label = document.createElement('p'); label.textContent = ticket.used ? 'ご利用ありがとうございました。' : '表示中の現在時刻 / 店員に提示';
    main.append(name, title, detail, clock, label);
    const strip = document.createElement('div'); strip.className = 'ticket-strip';
    if (ticket.used) { const used = document.createElement('p'); used.textContent = 'この特典券は使用済みです'; strip.append(used); }
    else {
      const button = document.createElement('button'); button.className = 'primary'; button.textContent = '店員操作：使用済みにする';
      button.onclick = async () => {
        if (busy || !confirm('店員の方へ：この特典券を使用済みにしますか？')) return;
        busy = true; button.disabled = true;
        try { persist(await api('/api/redeem', { wallet: current.wallet, ticketId: ticket.id })); message('特典券を使用済みにしました。'); }
        catch (error) { message(error.message, true); button.disabled = false; }
        finally { busy = false; }
      };
      strip.append(button);
    }
    article.append(main, strip); return article;
  }));
  if (page === 'ticket' && !current.tickets.length) message('特典券はまだありません。5ポイントためると、ここに表示されます。');
  $('#scan').disabled = false;
}
async function position() {
  if (!navigator.geolocation) return null;
  return new Promise(resolve => navigator.geolocation.getCurrentPosition(p => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }), () => resolve(null), { timeout: 8000, maximumAge: 0, enableHighAccuracy: true }));
}
async function claim(code) {
  if (busy || !current) return;
  busy = true; $('#scan').disabled = true; stopCamera(); $('#scanner').close();
  message($('#geo').checked ? '位置情報を確認しています。' : 'ポイントを確認しています。');
  try {
    const geoEnabled = $('#geo').checked;
    const data = await api('/api/claim', { code, wallet: current.wallet, geoEnabled, position: geoEnabled ? await position() : null });
    persist(data);
    message(data.tickets.some(t => !t.used) ? '1ポイント獲得！特典券をお受け取りいただけます。' : '1ポイント獲得！ご来店ありがとうございます。');
  } catch (error) { message(error.message, true); }
  finally { busy = false; $('#scan').disabled = false; history.replaceState(null, '', location.pathname); }
}
function readQR(value) {
  try {
    const url = new URL(value);
    if (url.origin !== location.origin || url.pathname !== BASE || !url.searchParams.get('code')) throw new Error();
    claim(url.searchParams.get('code'));
  } catch { $('#scan-message').textContent = 'このデモの店頭QRを読み取ってください。'; }
}
function decode(source, width, height) {
  const canvas = document.createElement('canvas');
  const ratio = Math.min(1, 1000 / Math.max(width, height));
  canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d', { willReadFrequently: true }); ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)?.data;
}
function stopCamera() { cancelAnimationFrame(scanFrame); stream?.getTracks().forEach(t => t.stop()); stream = null; $('#camera').srcObject = null; $('#camera').hidden = true; }
$('#scan').onclick = () => { $('#scan-message').textContent = ''; $('#scanner').showModal(); };
$('#close-scanner').onclick = () => { stopCamera(); $('#scanner').close(); };
$('#scanner').addEventListener('close', stopCamera);
$('#start-camera').onclick = async () => {
  stopCamera();
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('このブラウザではカメラを利用できません。QR画像を選んでください。');
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    if (!$('#scanner').open) return stopCamera();
    const video = $('#camera'); video.srcObject = stream; video.hidden = false; await video.play();
    const scan = () => {
      if (!stream) return;
      if (video.readyState >= 2) { const code = decode(video, video.videoWidth, video.videoHeight); if (code) { readQR(code); return stopCamera(); } }
      scanFrame = requestAnimationFrame(scan);
    };
    scan();
  } catch (error) { $('#scan-message').textContent = error.name === 'NotAllowedError' ? 'カメラが許可されていません。QR画像を選ぶ方法も使えます。' : error.message; stopCamera(); }
};
$('#qr-file').onchange = async event => {
  const file = event.target.files[0]; if (!file) return;
  try {
    if (file.size > 10 * 1024 * 1024) throw new Error('10MB以下のQR画像を選んでください。');
    const bitmap = await createImageBitmap(file);
    const result = decode(bitmap, bitmap.width, bitmap.height); bitmap.close();
    if (!result) throw new Error('QRを読み取れませんでした。QR全体が写った画像を選んでください。');
    readQR(result);
  } catch (error) { $('#scan-message').textContent = error.message; }
  finally { event.target.value = ''; }
};
$('#url-form').onsubmit = event => { event.preventDefault(); readQR($('#qr-input').value); };
$('#geo').onchange = () => localStorage.setItem('cafe-demo-geo', String($('#geo').checked));
for (const [selector, points] of [['#new-zero', 0], ['#new-four', 4]]) {
  $(selector).onclick = async () => {
    if (busy || !confirm(`${points}ポイントの別のデモ端末に切り替えますか？現在のカードは端末内の履歴に保管します。`)) return;
    busy = true;
    try {
      const old = localStorage.getItem(storageKey);
      if (old) localStorage.setItem(`cafe-demo-archive-${Date.now()}`, old);
      persist(await api('/api/demo/new', { points })); message(`${points}ポイントのデモカードを作成しました。店頭QRを読み取ってください。`);
    } catch (error) { message(error.message, true); }
    finally { busy = false; }
  };
}
async function initCard() {
  try {
    $('#geo').checked = localStorage.getItem('cafe-demo-geo') === 'true';
    persist(await api('/api/session', { wallet: localStorage.getItem(storageKey) }));
    if (page === 'customer') message('店頭のQRを読み取ってください。');
    const code = new URL(location.href).searchParams.get('code');
    if (code && page === 'customer') await claim(code);
  } catch (error) { message(`${error.message} デモ設定から別のカードを作成できます。`, true); }
}
let qr, refreshInProgress = false, serverOffset = 0;
async function refreshQR() {
  if (refreshInProgress) return;
  refreshInProgress = true;
  try {
    qr = await api('/api/qr'); serverOffset = qr.serverTime - Date.now();
    $('#qr-image').src = qr.image; $('#qr-image').hidden = false; $('#download-qr').href = qr.image; $('#qr-url').href = qr.url;
    $('#tablet-message').textContent = '';
  } catch { $('#qr-image').hidden = true; $('#qr-countdown').textContent = 'QRを作成できません。ページを再読み込みしてください。'; $('#tablet-message').textContent = '通信が戻ると自動で更新します。'; }
  finally { refreshInProgress = false; }
}
$('#fullscreen').onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch { $('#tablet-message').textContent = '全画面表示を利用できません。ブラウザの全画面機能をご利用ください。'; } };
document.addEventListener('fullscreenchange', () => { $('#fullscreen').textContent = document.fullscreenElement ? '全画面を終了' : '全画面にする'; });
if (page === 'tablet') {
  refreshQR();
  setInterval(() => {
    if (!qr) return refreshQR();
    const remaining = Math.max(0, Math.ceil((qr.expiresAt - Date.now() - serverOffset) / 1000));
    $('#qr-countdown').textContent = `次のQRまで ${remaining}秒`;
    $('#qr-progress').max = (qr.expiresAt - qr.serverTime) / 1000; $('#qr-progress').value = remaining;
    if (remaining === 0 || $('#qr-image').hidden) refreshQR();
  }, 250);
} else {
  initCard();
  window.addEventListener('storage', event => { if (event.key === storageKey && !busy) initCard(); });
  setInterval(() => document.querySelectorAll('.ticket-card:not(.ticket-used) .ticket-time').forEach(node => { node.textContent = new Date().toLocaleTimeString('ja-JP', { hour12: false }); }), 1000);
}
