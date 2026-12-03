/**
 * LIVEBUS B안 "ROUTE" — 이 페이지 자체가 하나의 버스 노선
 *   인트로(로고 한 글자씩 → 파란 선이 그어지며 막이 걷힘) → 출발(거대한 LIVEBUS)
 *   → 정류장 01~04: 스크롤하면 버스가 노선을 따라 달리고, 정류장에 닿는 순간 그 서비스가 열림
 *   → 운행 중(서비스별 강점): 카드가 가로로 흐름 → 종점: 문의 → 푸터
 * 스크롤은 브라우저 기본 그대로. 노선의 "현재 위치"는 늘 화면 높이 60% 지점 (버스가 읽는 자리를 앞서 감)
 */
import './style.css';
import { SERVICE_COPY } from '../service-preview/copy.js';
import { createViz } from './viz.js';

const ROOT = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const SVGNS = 'http://www.w3.org/2000/svg';
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
scrollTo(0, 0);

// ── 문구 (서비스 설명은 기존 copy.js 그대로) ──
const split = (el, text, cls = 'b-ch') => { el.textContent = ''; [...text].forEach((ch, i) => { const s = document.createElement('span'); s.className = cls; s.textContent = ch; s.style.setProperty('--i', i); el.appendChild(s); }); };
$$('.b-title[data-copy]').forEach((el) => { const c = SERVICE_COPY[el.dataset.copy]; el.innerHTML = `<span class="b-ln"><span style="--i:0">${c.title.split(' · ')[1] || c.title}</span></span>`; });
$$('.b-body[data-copy]').forEach((el) => { const c = SERVICE_COPY[el.dataset.copy]; el.innerHTML = c.lines.map((t, i) => `<span class="b-ln"><span style="--i:${i + 1}">${t}</span></span>`).join(''); });
$$('.b-code').forEach((el) => split(el, el.textContent));
const word = $('.b-word span'); split(word, 'LIVEBUS');
const cta = $('.b-cta'); { let i = 0; cta.innerHTML = cta.innerHTML.split('<br>').map((line) => line.split(' ').map((w) => `<span class="b-w"><span style="--i:${i++}">${w}</span></span>`).join(' ')).join('<br>'); }

// ── 시계 (실제 시각) ──
const clock = $('.b-clock'); const tick = () => { const d = new Date(); clock.textContent = d.toTimeString().slice(0, 8); }; tick(); setInterval(tick, 1000);

// ── 인트로 ──
// 로딩 화면: 버스가 노선을 달린 만큼(--p) 숫자가 0→100. 글꼴·이미지가 준비되기 전에는 88에서 기다렸다가 준비되면 종점까지 감 (최대 3.5초 대기)
const intro = $('.b-intro');
let introSkip = false;
async function playIntro() {
  if (reduce) { intro.classList.add('is-gone'); return; }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const num = $('.b-intro-num b', intro), next = $('.b-intro-next', intro), stops = $$('.b-intro-stops li', intro), last = stops.length - 1;
  let ready = false;
  const loaded = new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true })));
  Promise.race([Promise.all([document.fonts ? document.fonts.ready : null, loaded]), wait(3500)]).then(() => { ready = true; });
  await new Promise((done) => {
    let p = 0, prev = performance.now(); const t0 = prev + 450, DUR = 2000;
    const step = (now) => {
      if (introSkip) return done();
      const dt = Math.min(50, now - prev); prev = now;
      // 출발·도착은 천천히, 가운데는 빠르게
      if (now > t0) p = Math.min(ready ? 1 : 0.88, p + (dt / DUR) * (0.5 + 1.1 * Math.sin(Math.PI * p)));
      intro.style.setProperty('--p', p.toFixed(4));
      num.textContent = String(Math.round(p * 100)).padStart(2, '0');
      let nx = last; stops.forEach((li, i) => { const on = p >= i / last - 0.004; li.classList.toggle('is-on', on); if (!on && i < nx) nx = i; });
      next.textContent = p >= 1 ? 'DEPARTING' : `NEXT STOP · ${nx === last ? 'TERMINAL' : stops[nx].dataset.name}`;
      p >= 1 ? done() : requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  if (introSkip) return;
  intro.classList.add('is-arrived');
  await wait(480); intro.classList.add('is-out');
  await wait(1200); intro.classList.add('is-gone');
}
intro.addEventListener('click', () => { introSkip = true; intro.classList.add('is-out', 'is-gone'); });
const introDone = playIntro();
introDone.then(() => { $('.b-hero').classList.add('is-go'); $$('.b-hero .b-rv').forEach((el, i) => setTimeout(() => el.classList.add('is-in'), i * 120)); });

// ── 히어로 한글 문장: 파란 낱말이 2.4초마다 위로 넘어가며 바뀜 (낱말 목록은 index.html 의 data-words) ──
const flap = $('.b-flap');
if (flap && !reduce) {
  const words = flap.dataset.words.split('|'); let fi = 0;
  setInterval(() => {
    if (document.hidden) return;
    fi = (fi + 1) % words.length;
    const old = flap.firstElementChild, nw = document.createElement('b'); nw.textContent = words[fi]; nw.className = 'is-in';
    flap.style.width = old.offsetWidth + 'px'; flap.appendChild(nw); old.className = 'is-out';
    flap.style.width = nw.offsetWidth + 'px'; nw.className = ''; // offsetWidth 를 읽으며 시작 위치가 먼저 그려짐 → 아래에서 올라옴
    setTimeout(() => old.remove(), 700);
  }, 2400);
}

// ── 따라다니는 커서: 고리는 링크 위에서 커지고, data-cur 가 있는 곳(그림)에서는 할 수 있는 동작 꼬리표가 됨 ──
const CUR = { network: 'HOVER', board: 'CLICK', led: 'HOVER', map: 'CLICK' };
$$('.b-cv').forEach((cv) => { cv.dataset.cur = CUR[cv.dataset.viz] || 'LIVE'; });
let curTick = null;
if (fine && !reduce) {
  const ring = document.createElement('div'), lab = document.createElement('div'); ring.className = 'b-cur'; ring.innerHTML = '<i></i>'; lab.className = 'b-cur-lab'; lab.innerHTML = '<span></span>';
  ring.setAttribute('aria-hidden', 'true'); lab.setAttribute('aria-hidden', 'true'); document.body.append(ring, lab);
  let cx = -100, cy = -100, tx = -100, ty = -100, seen = false, labEl = null, labTimer = 0;
  const look = (el) => { // 커서 아래에 무엇이 있는지에 따라 고리·꼬리표를 바꿈
    const t = el?.closest?.('[data-cur], a, button'), l = t?.dataset.cur || '';
    ring.classList.toggle('is-link', !!t && !l);
    const le = l ? t : null; if (le === labEl) return; labEl = le; clearTimeout(labTimer);
    // 꼬리표는 그림에 들어선 직후 1.6초만 보이고 사라짐 (그림을 계속 가리지 않게). 그 뒤로는 고리만 따라다님
    ring.classList.toggle('is-lab', !!l); lab.classList.toggle('is-lab', !!l);
    if (l) { lab.firstChild.textContent = l; labTimer = setTimeout(() => { ring.classList.remove('is-lab'); lab.classList.remove('is-lab'); }, 1600); }
  };
  addEventListener('pointermove', (e) => {
    tx = e.clientX; ty = e.clientY; if (!seen) { seen = true; cx = tx; cy = ty; }
    ring.classList.add('is-live'); lab.classList.add('is-live'); look(e.target);
  }, { passive: true });
  addEventListener('scroll', () => { if (seen) look(document.elementFromPoint(tx, ty)); }, { passive: true }); // 스크롤로 커서 아래 내용이 바뀔 때
  document.documentElement.addEventListener('pointerleave', () => { ring.classList.remove('is-live'); lab.classList.remove('is-live'); });
  addEventListener('pointerdown', () => ring.classList.add('is-down')); addEventListener('pointerup', () => ring.classList.remove('is-down'));
  curTick = (dt) => { const k = 1 - Math.exp(-dt * 16); cx += (tx - cx) * k; cy += (ty - cy) * k; const tf = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`; ring.style.transform = tf; lab.style.transform = tf; };
}

// ── 문의 버튼: 마우스가 가까이 오면 끌려옴 ──
const btn = $('.b-btn');
if (fine && !reduce) {
  let ox = 0, oy = 0;
  addEventListener('pointermove', (e) => {
    const r = btn.getBoundingClientRect(); if (r.bottom < -200 || r.top > innerHeight + 200) return;
    const dx = e.clientX - (r.left + r.width / 2 - ox), dy = e.clientY - (r.top + r.height / 2 - oy), near = Math.hypot(dx, dy) < 150;
    ox = near ? dx * 0.35 : 0; oy = near ? dy * 0.35 : 0;
    btn.style.transform = near ? `translate3d(${ox.toFixed(1)}px,${oy.toFixed(1)}px,0)` : '';
  }, { passive: true });
}

// ── 노선: 정류장 표시(앵커)를 잇는 큰 S 곡선 ──
const svg = $('.b-route'), ghost = $('.b-route-ghost'), line = $('.b-route-line'), gStops = $('.b-stops'), bus = $('.b-bus');
const anchors = [$('.b-hero-meta'), ...$$('.b-stop .b-anchor'), $('.b-field .b-anchor'), $('.b-terminal .b-anchor')];
const stations = [$('.b-hero'), ...$$('.b-stop'), $('.b-field'), $('.b-terminal')];
const navLinks = $$('.b-nav a');
// 버스 꼬리표: 다음 정류장 이름과 남은 거리 (스크롤하는 만큼 줄어듦)
const STOP_NAMES = ['START', 'LIVEBUS', 'BMS', 'BIT', 'BIS', 'WHY LIVEBUS', 'CONTACT'];
const tag = document.createElementNS(SVGNS, 'g'); tag.setAttribute('class', 'b-bus-tag'); tag.innerHTML = '<rect y="-13" height="26" rx="13"/><circle cx="14" cy="0" r="3"/><text x="24" y="4"></text>'; svg.appendChild(tag);
const tagT = $('text', tag), tagR = $('rect', tag); let tagS = '', tagW = 0;
// 정류장 그림: 뒤에 큰 윤곽 숫자를 넣음. 숫자만 마우스 반대쪽으로 살짝 밀림 (그림 자체는 움직이지 않음 → 선명하고 커서 위치가 정확함)
const stages = $$('.b-stop').map((s, i) => {
  const st = $('.b-stage', s), g = document.createElement('span'); g.className = 'b-ghostno'; g.setAttribute('aria-hidden', 'true'); g.textContent = '0' + (i + 1); st.prepend(g);
  const o = { s, st, g, code: $('.b-code', s), rx: 0, ry: 0, tx: 0, ty: 0 };
  if (fine && !reduce) {
    st.addEventListener('pointermove', (e) => { const r = st.getBoundingClientRect(); o.tx = (e.clientY - r.top) / r.height - 0.5; o.ty = (e.clientX - r.left) / r.width - 0.5; });
    st.addEventListener('pointerleave', () => { o.tx = o.ty = 0; });
  }
  return o;
});
// 히어로 아래 흐르는 글: 스크롤 속도·방향을 따라 흐름
const marq = $('.b-ticker > div'); let tickX = 0, tickHalf = 0, vel = 0, lastSy = 0, dir = 1;
if (!reduce) marq.classList.add('is-js');
let route = { len: 0, samples: [], stopLen: [] }, W = innerWidth, H = innerHeight;
function buildRoute() {
  W = innerWidth; H = innerHeight;
  const mainEl = $('main'), mr = mainEl.getBoundingClientRect(), top = mr.top + scrollY;
  // 높이는 main 자체의 높이(mr.height)로. scrollHeight 로 재면 예전에 길게 잡아 둔 이 SVG 까지 포함돼, 화면이 좁아져 내용이 짧아져도 줄지 않고 푸터 아래에 빈 여백이 남음
  const mh = Math.ceil(mr.height); svg.setAttribute('width', mr.width); svg.setAttribute('height', mh); svg.style.height = mh + 'px';
  const pts = anchors.map((a, i) => { const r = a.getBoundingClientRect(); let x = r.left + r.width / 2, y = r.top + scrollY - top + r.height / 2; if (i === 0) { x = r.left + 4; y = r.top + scrollY - top - 34; } return [x, y]; });
  // 운행 중(어두운 고정 무대)은 노선이 무대 왼쪽 가장자리로 지나감
  const mob = W <= 860;
  // 정류장 사이 곡선은 그 섹션의 그림 쪽(글자 반대편)으로 크게 돌아 내려감 → 글자를 가로지르지 않고 그림 카드 뒤로 지나감
  const side = [1, 1, -1, 1, -1, 1], cols = [W * 0.72, W * 0.28];
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], dy = by - ay;
    const vx = mob ? 9 : side[i - 1] > 0 ? cols[0] : cols[1];
    d += ` C ${vx.toFixed(1)} ${(ay + dy * 0.12).toFixed(1)}, ${vx.toFixed(1)} ${(by - dy * 0.42).toFixed(1)}, ${bx.toFixed(1)} ${by.toFixed(1)}`;
  }
  ghost.setAttribute('d', d); line.setAttribute('d', d);
  const len = line.getTotalLength(), N = 900, samples = [];
  for (let i = 0; i <= N; i++) { const l = (i / N) * len, p = line.getPointAtLength(l); samples.push([l, p.x, p.y]); }
  // 정류장 원
  gStops.textContent = '';
  const stopLen = pts.map(([x, y], i) => {
    const g = document.createElementNS(SVGNS, 'g'); g.innerHTML = `<circle class="b-ring" cx="${x}" cy="${y}" r="9"/><circle class="b-s" cx="${x}" cy="${y}" r="${i === pts.length - 1 ? 14 : 9}"/>`; gStops.appendChild(g);
    let best = 0, bd = 1e9; for (const [l, sx, sy] of samples) { const dd = (sx - x) ** 2 + (sy - y) ** 2; if (dd < bd) { bd = dd; best = l; } }
    return best;
  });
  line.style.strokeDasharray = `${len} ${len}`;
  route = { len, samples, stopLen, top, groups: [...gStops.children] };
}
function lenAtY(y) { // 화면 기준선의 높이 → 노선 위 길이 (곡선은 아래로만 내려가므로 y 로 찾을 수 있음)
  const s = route.samples; if (!s.length) return 0;
  if (y <= s[0][2]) return 0;
  for (let i = 1; i < s.length; i++) if (s[i][2] >= y) { const [l0, , y0] = s[i - 1], [l1, , y1] = s[i]; return l0 + (l1 - l0) * clamp((y - y0) / Math.max(1e-3, y1 - y0)); }
  return route.len;
}
function pointAt(l) { const s = route.samples, k = clamp(l / route.len) * (s.length - 1), i = Math.floor(k), j = Math.min(s.length - 1, i + 1), f = k - i; return [s[i][1] + (s[j][1] - s[i][1]) * f, s[i][2] + (s[j][2] - s[i][2]) * f]; }

// ── 히어로: 글자가 커서 근처에서 물결처럼 들림 ──
const chars = $$('.b-word .b-ch'); let mx = -1e4, my = -1e4;
if (fine) addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });

// ── 시각화 ──
const vizzes = $$('.b-cv').map((cv) => createViz(cv, { reduce, fine }));
const vis = new Set();
const io = new IntersectionObserver((es) => es.forEach((e) => { const v = vizzes.find((z) => z.cv === e.target); if (e.isIntersecting) vis.add(v); else vis.delete(v); }), { rootMargin: '10% 0px' });
vizzes.forEach((v) => io.observe(v.cv));

// ── 운행 중(서비스별 강점): 세로 스크롤 → 가로 이동 ──
const field = $('.b-field'), track = $('.b-track'), cards = $$('.b-card'), fBar = $('.b-field-bar'), fN = $('.b-fc-n');
const media = cards.map((c) => $('video, img', c)); // 카드 그림: 영상(없으면 사진)
function updateField() {
  if (W <= 860) { cards.forEach((c, i) => { const r = c.getBoundingClientRect(), t = clamp((H - r.top) / (H * 0.9)); const img = media[i]; img.style.transform = `scale(${(1.1 - 0.1 * t).toFixed(3)})`; $('.b-card-media', c).style.clipPath = `inset(${((1 - t) * 14).toFixed(1)}% ${((1 - t) * 10).toFixed(1)}% round 22px)`; }); return; }
  const r = field.getBoundingClientRect(), span = field.offsetHeight - H, p = clamp(-r.top / span);
  const dist = track.scrollWidth - W; track.style.transform = `translate3d(${(-p * dist).toFixed(1)}px,0,0)`;
  fBar.style.setProperty('--p', p.toFixed(4)); fN.textContent = '0' + Math.min(3, 1 + Math.floor(p * 2.999));
  cards.forEach((c, i) => { // 화면 가운데로 올수록 영상이 열리고 확대가 풀림
    const cr = c.getBoundingClientRect(), cx = (cr.left + cr.width / 2 - W / 2) / W, t = clamp(1 - Math.abs(cx) * 1.25);
    media[i].style.transform = `translate3d(${(cx * -4).toFixed(2)}%,0,0) scale(${(1.12 - 0.12 * t).toFixed(3)})`;
    $('.b-card-media', c).style.clipPath = `inset(${((1 - t) * 12).toFixed(1)}% ${((1 - t) * 8).toFixed(1)}% round 28px)`;
    c.style.opacity = (0.35 + 0.65 * t).toFixed(3);
  });
}

// 카드 영상: 화면에 60% 이상 들어온 카드만 재생. BMS 는 반복, BIT·BIS 는 한 번 재생 뒤 마지막 장면에 멈춤(벗어나면 처음으로 되감아 다음에 다시 재생).
// 동작 줄이기에서는 재생하지 않고 대기 이미지(poster)만 보임.
const vids = media.filter((m) => m.tagName === 'VIDEO');
if (vids.length && !reduce && 'IntersectionObserver' in window) {
  const vio = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target.querySelector('video');
    if (e.intersectionRatio >= 0.6) { const p = v.play(); if (p) p.catch(() => {}); }
    else { v.pause(); if (!v.loop && e.intersectionRatio < 0.2 && v.currentTime > 0) v.currentTime = 0; }
  }), { threshold: [0, 0.2, 0.6] });
  vids.forEach((v) => vio.observe(v.parentElement));
}

// ── 프레임 ──
let curL = 0, last = performance.now(), ready = false;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (ready) {
    const y = scrollY, head = y + H * 0.6 - route.top;
    const target = reduce ? lenAtY(head) : Math.max(lenAtY(head), 0);
    curL += (target - curL) * (reduce ? 1 : 1 - Math.exp(-dt * 7));
    line.style.strokeDashoffset = (route.len - curL).toFixed(1);
    const [bx, by] = pointAt(curL), [ax, ay] = pointAt(curL - 6), ang = Math.atan2(by - ay, bx - ax);
    bus.setAttribute('transform', `translate(${bx.toFixed(1)} ${by.toFixed(1)}) rotate(${(ang * 180 / Math.PI).toFixed(1)})`);
    let reached = 0;
    route.stopLen.forEach((l, i) => { const on = curL >= l - 2; route.groups[i]?.classList.toggle('is-on', on); if (on) reached = i; if (on && i > 0) stations[i].classList.add('is-in'); });
    navLinks.forEach((a, i) => a.classList.toggle('is-on', reached === i + 1)); // 메뉴 6개 = 정류장 1~4 · 운행 중 · 종점
    // 정류장 이름 글자: 화면 안에서 아주 천천히 가로로 밀림
    const kT = 1 - Math.exp(-dt * 5);
    stages.forEach((o) => {
      const r = o.s.getBoundingClientRect(); if (r.bottom < 0 || r.top > H) return; const t = (r.top + r.height / 2 - H / 2) / H;
      o.code.style.transform = `translate3d(${(t * -4).toFixed(2)}vw,0,0)`;
      o.rx += (o.tx - o.rx) * kT; o.ry += (o.ty - o.ry) * kT;
      o.g.style.transform = reduce ? '' : `translate3d(${(o.ry * -26).toFixed(1)}px,${(t * H * -0.16 + o.rx * -18).toFixed(1)}px,0)`;
    });
    // 꼬리표
    const ni = route.stopLen.findIndex((l) => l > curL + 2);
    const ts = ni < 0 ? 'ARRIVED · TERMINAL' : `NEXT · ${STOP_NAMES[ni] || ''} · ${Math.max(10, Math.round((route.stopLen[ni] - curL) / 40) * 10)}M`;
    if (ts !== tagS) { tagS = ts; tagT.textContent = ts; tagW = tagT.getComputedTextLength() + 38; tagR.setAttribute('width', tagW.toFixed(0)); }
    tag.setAttribute('transform', `translate(${(bx + 20 + tagW > W - 16 ? bx - 20 - tagW : bx + 20).toFixed(1)} ${(by - 30).toFixed(1)})`); // 버스 위쪽에 띄움 (옆 글자를 가리지 않게)
    // 흐르는 글
    if (!reduce) {
      vel += ((y - lastSy) / Math.max(dt, 0.001) - vel) * (1 - Math.exp(-dt * 8)); if (y !== lastSy) dir = y > lastSy ? 1 : -1; lastSy = y;
      if (y < H * 1.2 && tickHalf > 0) { tickX = (((tickX + dt * (46 * dir + vel * 0.5)) % tickHalf) + tickHalf) % tickHalf; marq.style.transform = `translate3d(${(-tickX).toFixed(1)}px,0,0) skewX(${clamp(vel * -0.008, -14, 14).toFixed(2)}deg)`; }
    }
    updateField();
    if (!$('.b-terminal').classList.contains('is-in') && $('.b-terminal').getBoundingClientRect().top < H * 0.7) $('.b-terminal').classList.add('is-in');
    // 머리(로고·메뉴)가 파란 종점 위에 있을 때는 색 반전을 끄고 흰색 그대로 (반전하면 주황빛이 됨)
    { const te = $('.b-terminal'), tr = te.getBoundingClientRect(); $('.b-head').classList.toggle('is-blue', te.classList.contains('is-in') && tr.top < 36 && tr.bottom > 36); }
  }
  if (fine && !reduce) chars.forEach((c) => { const r = c.getBoundingClientRect(), dx = mx - (r.left + r.width / 2), dy = my - (r.top + r.height / 2), f = Math.exp(-(dx * dx + dy * dy) / (2 * 140 * 140)); c.style.transform = `translate3d(0,${(-f * 0.12 * r.height).toFixed(1)}px,0)`; c.style.color = f > 0.5 ? 'var(--blue)' : ''; });
  curTick?.(dt);
  for (const v of vis) v.draw(dt);
  requestAnimationFrame(frame);
}
function fitType() { // 거대한 글자는 서체 폭에 맞춰 화면(칸) 너비를 꽉 채우되 넘치지 않게
  const h1 = $('.b-word'); h1.style.fontSize = ''; const avail = h1.parentElement.clientWidth - parseFloat(getComputedStyle(h1.parentElement).paddingLeft) * 2;
  const wNow = word.getBoundingClientRect().width; if (wNow > 0) h1.style.fontSize = (parseFloat(getComputedStyle(h1).fontSize) * avail / wNow * 0.995).toFixed(1) + 'px';
  tickHalf = marq.offsetWidth / 2;
  $$('.b-code').forEach((c) => { c.style.fontSize = ''; const col = c.parentElement.clientWidth, cw = [...c.children].reduce((a, ch) => a + ch.getBoundingClientRect().width, 0); if (cw > col) c.style.fontSize = (parseFloat(getComputedStyle(c).fontSize) * col / cw * 0.98).toFixed(1) + 'px'; });
}
async function start() {
  await (document.fonts?.ready ?? Promise.resolve());
  fitType(); buildRoute(); ready = true;
  addEventListener('resize', () => { fitType(); buildRoute(); vizzes.forEach((v) => v.resize()); });
  new ResizeObserver(() => buildRoute()).observe($('main'));
}
start(); requestAnimationFrame(frame);
window.__b = { buildRoute, get route() { return route; }, get curL() { return curL; } };
