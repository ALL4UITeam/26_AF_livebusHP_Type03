/**
 * B안 정류장별 시각화 (canvas 2D, 화면에 보일 때만 그림)
 *   network — LIVEBUS: 정류장 16곳이 하나의 망으로 이어지고, 그 위를 버스가 흐름. 마우스를 올린 정류장의 연결이 드러나고 이름표가 뜸
 *   board   — BMS: 노선 6개의 버스 간격. 몰린 버스(주황)가 생기면 앞뒤 간격을 맞추며 다시 고르게. 노선을 클릭하면 가장 가까운 버스가 늦어짐
 *   led     — BIT: 정류장 LED 안내판. 남은 시간이 줄고, 도착하면 깜빡인 뒤 맨 아래로. 마우스를 올린 줄과 그 근처 LED 가 밝아짐
 *   map     — BIS: 지도 위 내 위치로 버스가 다가오고 남은 시간이 줄어듦. 마우스에서 가장 가까운 노선 위 점이 점선으로 표시되고, 클릭하면 그곳이 내 위치
 *
 * 커서 처리 (모든 그림 공통)
 *   - 커서 위치는 창 전체에서 한 번만 받아 두고(ptr), 그릴 때마다 캔버스 안 좌표로 바꿈 → 스크롤만 해도 커서 아래 내용이 맞게 반응
 *   - 캔버스 크기는 배치 크기(clientWidth/Height)로 잼. 등장할 때의 확대·이동(transform) 때문에 그림이 다시 만들어지는 일이 없게
 *   - 강조는 모두 0→1 로 부드럽게 따라감(뚝뚝 끊기지 않게)
 */
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const KR = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const INK = '#0a0c10';
// 버스 색: 실제 시내버스 구분처럼 파랑(간선) · 초록(지선) · 빨강(광역). BMS 그림은 노선(줄)마다, LIVEBUS 망은 버스마다 돌아가며 씀
const BUS_COLORS = ['#2a63e8', '#1faa59', '#e5433d'];

// 버스 모형 (위에서 본 모습, 오른쪽이 앞). index.html 의 노선 버스(.b-bus)와 같은 치수 — 한쪽을 바꾸면 다른 쪽도 맞출 것
// body: 차체 색 (BMS 그림에서 늦은 버스는 주황), beam: 전조등 불빛을 그릴지 (작게 여러 대 그릴 때는 끔)
function drawBus(c, body = INK, beam = true) {
  const rr = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  if (beam) { const g = c.createLinearGradient(22, 0, 70, 0); g.addColorStop(0, 'rgba(255,204,74,.5)'); g.addColorStop(1, 'rgba(255,204,74,0)');
  c.fillStyle = g; c.beginPath(); c.moveTo(22, -7); c.lineTo(70, -21); c.lineTo(70, 21); c.lineTo(22, 7); c.closePath(); c.fill(); } // 전조등 불빛
  c.fillStyle = body; rr(12.5, -13, 3.2, 3.2, 1); rr(12.5, 9.8, 3.2, 3.2, 1); rr(-24, -10.5, 48, 21, 5.5); // 사이드미러, 차체
  c.fillStyle = '#cfe0ff'; rr(14.5, -8, 5.5, 16, 2.2); rr(-21.5, -7, 2.8, 14, 1.4); // 앞유리, 뒷유리
  c.fillStyle = 'rgba(255,255,255,.16)'; rr(-13, -5.5, 9.5, 11, 2); rr(0, -5.5, 9.5, 11, 2); // 지붕 환기구
  c.fillStyle = '#ffcc4a'; c.beginPath(); c.arc(22.2, -6.6, 1.9, 0, TAU); c.arc(22.2, 6.6, 1.9, 0, TAU); c.fill(); // 전조등
  c.fillStyle = '#ff4d4d'; rr(-24, -8.2, 1.7, 3.6, 0.8); rr(-24, 4.6, 1.7, 3.6, 0.8); // 후미등
}

// 커서 위치 (창 기준). 터치는 올려두기(hover)가 없으므로 뺌
const ptr = { x: 0, y: 0, has: false };
addEventListener('pointermove', (e) => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.has = e.pointerType !== 'touch'; }, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { ptr.has = false; });

export function createViz(cv, { reduce }) {
  const kind = cv.dataset.viz, ctx = cv.getContext('2d');
  const acc = getComputedStyle(cv.closest('[style*="--acc"]') || cv).getPropertyValue('--acc').trim() || '#1f5bff';
  let w = 0, h = 0, dpr = 1, t = 0, sec = cv.closest('section');
  const mouse = { x: -1, y: -1, on: false };
  function resize() { dpr = Math.min(2, devicePixelRatio || 1); w = cv.clientWidth; h = cv.clientHeight; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); S.init?.(); }
  // 창 좌표 → 캔버스 안 좌표 (등장 중 확대돼 있어도 맞게)
  const local = (cx, cy) => { const r = cv.getBoundingClientRect(); return [(cx - r.left) * (w / (r.width || 1)), (cy - r.top) * (h / (r.height || 1))]; };
  cv.addEventListener('click', (e) => { const [x, y] = local(e.clientX, e.clientY); S.click?.(x, y); });
  let reveal = 0; // 정류장에 버스가 닿아 섹션이 열린 뒤 0 → 1
  const ease = (dt, rate = 12) => 1 - Math.exp(-dt * rate);
  // 이름표: 아래 가운데가 (x, y). 캔버스 밖으로 나가지 않게 안쪽으로 밀어 넣음
  function pill(text, x, y, a = 1, bg = INK) {
    ctx.save(); ctx.globalAlpha = a; ctx.font = `600 13px ${KR}`; const tw = ctx.measureText(text).width + 24, bh = 28;
    const bx = clamp(x - tw / 2, 8, Math.max(8, w - tw - 8)), by = Math.max(8, y - bh);
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(bx, by, tw, bh, 14); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, bx + tw / 2, by + bh / 2 + 0.5); ctx.restore();
  }
  const S = ({ network, board, led, map })[kind]();

  // ═══ LIVEBUS: 하나의 망 ═══
  function network() {
    let nodes = [], links = [], buses = [], hv = [], deg = [], hover = -1, shown = -1;
    return {
      init() {
        const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.36, n = 16; seed = 11;
        nodes = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU - Math.PI / 2, rr = R * (i % 2 ? 0.78 : 1); return { x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr }; });
        nodes.push({ x: cx, y: cy, hub: true });
        links = [];
        for (let i = 0; i < n; i++) { links.push([i, (i + 1) % n, 0]); links.push([i, n, 1]); if (i % 2 === 0) links.push([i, (i + 5) % n, 2]); }
        buses = Array.from({ length: 34 }, (_, i) => ({ c: BUS_COLORS[i % 3], l: Math.floor(rnd() * links.length), p: rnd(), v: 0.12 + rnd() * 0.22, d: rnd() < 0.5 ? 1 : -1 }));
        hv = nodes.map(() => 0); deg = nodes.map((_, i) => links.filter((L) => L[0] === i || L[1] === i).length);
      },
      curve(L, p) { const a = nodes[L[0]], b = nodes[L[1]], cx = w / 2, cy = h / 2; const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, k = L[2] === 2 ? 0.35 : L[2] === 0 ? -0.12 : 0; const qx = mx + (cx - mx) * k, qy = my + (cy - my) * k; const u = 1 - p; return [u * u * a.x + 2 * u * p * qx + p * p * b.x, u * u * a.y + 2 * u * p * qy + p * p * b.y]; },
      draw(dt) {
        // 커서에서 가장 가까운 정류장 (넉넉한 반경 → 정확히 겨누지 않아도 잡힘)
        hover = -1; if (mouse.on) { let bd = Math.max(40, Math.min(w, h) * 0.08) ** 2; nodes.forEach((n, i) => { const d = (n.x - mouse.x) ** 2 + (n.y - mouse.y) ** 2; if (d < bd) { bd = d; hover = i; } }); }
        if (hover >= 0) shown = hover;
        const k = ease(dt); nodes.forEach((_, i) => { hv[i] += ((i === hover ? 1 : 0) - hv[i]) * k; });
        links.forEach((L, li) => {
          const hl = Math.max(hv[L[0]], hv[L[1]]), grow = clamp(reveal * 1.6 - (li / links.length) * 0.6);
          ctx.beginPath(); for (let q = 0; q <= 24; q++) { const [x, y] = this.curve(L, (q / 24) * grow); q ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
          ctx.strokeStyle = L[2] === 1 ? 'rgba(10,12,16,.07)' : 'rgba(10,12,16,.16)'; ctx.lineWidth = L[2] === 0 ? 1.6 : 1; ctx.stroke();
          if (hl > 0.01) { ctx.globalAlpha = hl; ctx.strokeStyle = acc; ctx.lineWidth = 2.4; ctx.stroke(); ctx.globalAlpha = 1; }
        });
        buses.forEach((b) => {
          if (!reduce) b.p += b.d * b.v * dt;
          if (b.p > 1 || b.p < 0) { const end = b.p > 1 ? links[b.l][1] : links[b.l][0]; const opts = links.map((L, i) => [L, i]).filter(([L]) => L[0] === end || L[1] === end); const [L, i] = opts[Math.floor(rnd() * opts.length)]; b.l = i; b.d = L[0] === end ? 1 : -1; b.p = b.d > 0 ? 0 : 1; }
          const [x, y] = this.curve(links[b.l], b.p), on = Math.max(hv[links[b.l][0]], hv[links[b.l][1]]);
          ctx.beginPath(); ctx.arc(x, y, 3.6 + on * 1.2, 0, TAU); ctx.globalAlpha = reveal; ctx.fillStyle = b.c; ctx.fill();
          if (on > 0.01) { ctx.globalAlpha = reveal * on; ctx.fillStyle = acc; ctx.fill(); } ctx.globalAlpha = 1;
        });
        nodes.forEach((n, i) => {
          const s = clamp(reveal * 2 - i / nodes.length), e = hv[i];
          if (n.hub) { const pr = (t * 0.6) % 1; ctx.beginPath(); ctx.arc(n.x, n.y, 18 + pr * 40, 0, TAU); ctx.strokeStyle = acc; ctx.globalAlpha = (1 - pr) * 0.5 * s; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1;
            ctx.beginPath(); ctx.arc(n.x, n.y, (14 + 2.5 * e) * s, 0, TAU); ctx.fillStyle = acc; ctx.fill(); return; }
          ctx.beginPath(); ctx.arc(n.x, n.y, (6 + 3 * e) * s, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
          if (e > 0.01) { ctx.globalAlpha = e; ctx.fillStyle = acc; ctx.fill(); ctx.strokeStyle = acc; ctx.stroke(); ctx.globalAlpha = 1; }
        });
        // 이름표 (마지막으로 가리킨 정류장 위, 강조와 함께 나타났다 사라짐)
        if (shown >= 0 && hv[shown] > 0.02) { const n = nodes[shown]; pill(n.hub ? '통합 허브 · 정류장 16곳 연결' : `정류장 ${String(shown + 1).padStart(2, '0')} · 연결 노선 ${deg[shown]}`, n.x, n.y - (n.hub ? 26 : 18), hv[shown]); }
      },
    };
  }

  // ═══ BMS: 운행 간격 ═══
  function board() {
    let lanes = [], scan = 0, nextKick = 2.5, lh = [], pings = [];
    const geo = () => ({ L: w * 0.1, R: w * 0.92, top: h * 0.16, gap: (h * 0.74) / (lanes.length - 1) });
    const laneAt = (x, y) => { const { L, R, top, gap } = geo(), i = Math.round((y - top) / gap); return i >= 0 && i < lanes.length && x > L - 44 && x < R + 16 ? i : -1; };
    return {
      init() { seed = 23; lanes = Array.from({ length: 6 }, (_, i) => { const n = 4 + (i % 3); return { buses: Array.from({ length: n }, (_, q) => ({ x: (q / n + rnd() * 0.04) % 1, v: 0, slow: 0 })), sp: 0.035 + rnd() * 0.012 }; }); lh = lanes.map(() => 0); pings = []; },
      // 노선을 클릭하면 그 자리에서 가장 가까운 버스가 잠시 늦어짐 → 뒤차가 몰렸다가 간격이 다시 맞춰지는 과정을 직접 볼 수 있음
      click(x, y) {
        const i = laneAt(x, y); if (i < 0) return;
        const { L, R, top, gap } = geo(), u = clamp((x - L) / (R - L)); let b = null, bd = 9;
        lanes[i].buses.forEach((q) => { let d = Math.abs(q.x - u); d = Math.min(d, 1 - d); if (d < bd) { bd = d; b = q; } });
        b.slow = 3.2; nextKick = Math.max(nextKick, 3); pings.push({ x: L + (R - L) * b.x, y: top + i * gap, t: 0 });
      },
      draw(dt) {
        const { L, R, top, gap } = geo();
        if (!reduce) { nextKick -= dt; if (nextKick < 0) { const ln = lanes[Math.floor(rnd() * lanes.length)], b = ln.buses[Math.floor(rnd() * ln.buses.length)]; b.slow = 3.2; nextKick = 3.5 + rnd() * 2; } scan = (scan + dt * 0.22) % 1; }
        const hoverLane = mouse.on ? laneAt(mouse.x, mouse.y) : -1, k = ease(dt);
        lanes.forEach((ln, i) => {
          lh[i] += ((i === hoverLane ? 1 : 0) - lh[i]) * k;
          const y = top + i * gap, e = lh[i], n = ln.buses.length, ideal = 1 / n, grow = clamp(reveal * 1.5 - i * 0.08), end = L + (R - L) * grow;
          ctx.strokeStyle = 'rgba(10,12,16,.18)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(end, y); ctx.stroke();
          if (e > 0.01) { ctx.globalAlpha = e; ctx.strokeStyle = acc; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1; }
          ctx.fillStyle = 'rgba(10,12,16,.25)'; for (let q = 0; q <= 10; q++) { const x = L + ((R - L) * q) / 10; if (x > end) break; ctx.fillRect(x - 0.5, y - 5, 1, 10); }
          ctx.font = '500 11px Poppins, Arial'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
          ctx.fillStyle = 'rgba(10,12,16,.45)'; ctx.fillText(`R${i + 1}`, L - 34, y + 4);
          if (e > 0.01) { ctx.globalAlpha = e; ctx.fillStyle = acc; ctx.fillText(`R${i + 1}`, L - 34, y + 4); ctx.globalAlpha = 1; }
          const xs = ln.buses.map((b) => b.x).sort((a, b) => a - b); let adjusting = false;
          ln.buses.forEach((b) => {
            const ahead = xs.find((x) => x > b.x + 1e-4) ?? xs[0] + 1, gapA = ahead - b.x;
            const bunched = gapA < ideal * 0.55, late = bunched || b.slow > 0; if (late) adjusting = true;
            if (!reduce) { const ctl = clamp(1 + (gapA - ideal) * 2.2, 0.35, 1.7); b.v = ln.sp * ctl * (b.slow > 0 ? 0.25 : 1); b.slow = Math.max(0, b.slow - dt); b.x = (b.x + b.v * dt) % 1; }
            const x = L + (R - L) * b.x; if (x > end) return;
            // 버스 모형(작게, 불빛 없이). 노선마다 파랑·초록·빨강, 늦은 버스는 주황 차체. 가리킨 노선의 버스는 살짝 커짐
            const sc = 0.52 + 0.07 * e; ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
            drawBus(ctx, late ? '#ff8a00' : BUS_COLORS[i % 3], false);
            ctx.restore();
            if (bunched) { ctx.strokeStyle = 'rgba(255,138,0,.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 16 + 4 * Math.sin(t * 6), 0, TAU); ctx.stroke(); }
          });
          // 가리킨 노선의 상태
          if (e > 0.02) { ctx.globalAlpha = e; ctx.font = `600 12px ${KR}`; ctx.textAlign = 'right'; ctx.fillStyle = adjusting ? '#e07800' : acc; ctx.fillText(`${n}대 운행 · ${adjusting ? '간격 조정 중' : '간격 고름'}`, R, y - 14); ctx.textAlign = 'left'; ctx.globalAlpha = 1; }
        });
        const sx = L + (R - L) * scan; const g = ctx.createLinearGradient(sx - 60, 0, sx, 0); g.addColorStop(0, 'rgba(0,163,181,0)'); g.addColorStop(1, 'rgba(0,163,181,.16)');
        ctx.fillStyle = g; ctx.globalAlpha = reveal; ctx.fillRect(sx - 60, top - 20, 60, h * 0.74 + 40); ctx.fillStyle = acc; ctx.fillRect(sx, top - 20, 1.5, h * 0.74 + 40); ctx.globalAlpha = 1;
        pings = pings.filter((p) => (p.t += dt) < 0.9);
        pings.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, p.y, 10 + p.t * 44, 0, TAU); ctx.strokeStyle = '#ff8a00'; ctx.globalAlpha = 1 - p.t / 0.9; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1; });
      },
    };
  }

  // ═══ BIT: LED 안내판 ═══
  function led() {
    const COLS = 120, ROWS = 56, RH = 14, off = document.createElement('canvas'); off.width = COLS; off.height = ROWS; const oc = off.getContext('2d', { willReadFrequently: true });
    let rows = [{ r: '100', m: 3 }, { r: '740', m: 5 }, { r: '6513', m: 8 }, { r: 'N16', m: 12 }], arrT = 0, step = 0, mask = null, yAnim = [0, 1, 2, 3], rh = [0, 0, 0, 0];
    function render() {
      oc.fillStyle = '#000'; oc.fillRect(0, 0, COLS, ROWS); oc.fillStyle = '#fff'; oc.textBaseline = 'middle';
      rows.forEach((row, i) => { const y = 7 + yAnim[i] * RH; oc.font = '700 11px Arial'; oc.textAlign = 'left'; oc.fillText(row.r, 3, y);
        const txt = row.m <= 0 ? '도착' : row.m === 1 ? '곧 도착' : `${row.m}분`; oc.font = '700 12px "Apple SD Gothic Neo", "Malgun Gothic", "Pretendard Variable", sans-serif'; oc.textAlign = 'right';
        if (!(row.m <= 0 && Math.floor(arrT * 3) % 2)) oc.fillText(txt, COLS - 3, y); });
      const d = oc.getImageData(0, 0, COLS, ROWS).data; mask = new Float32Array(COLS * ROWS); for (let i = 0; i < COLS * ROWS; i++) mask[i] = d[i * 4] > 110 ? 1 : 0;
    }
    return {
      init() { render(); },
      draw(dt) {
        if (!reduce) { step += dt; if (step > 2.2) { step = 0; rows.forEach((r) => { if (r.m > 0) r.m--; }); } if (rows.some((r) => r.m <= 0)) { arrT += dt; if (arrT > 2.6) { const q = rows.findIndex((r) => r.m <= 0); const [x] = rows.splice(q, 1); x.m = 14 + Math.floor(rnd() * 4); rows.push(x); yAnim.splice(q, 1); yAnim.push(4); arrT = 0; } } }
        yAnim = yAnim.map((v, i) => v + (i - v) * Math.min(1, dt * 6));
        render();
        const pad = w * 0.05, pw = (w - pad * 2) / COLS, oy = (h - pw * ROWS) / 2, r = pw * 0.36;
        // 마우스를 올린 줄 (안내판 4줄 중 하나)
        const hr = mouse.on && mouse.x > pad && mouse.x < w - pad ? Math.floor((mouse.y - oy) / pw / RH) : -1, k = ease(dt, 10);
        const litRoute = [], litTime = [], dim = [];
        for (let i = 0; i < 4; i++) { rh[i] += ((i === hr ? 1 : 0) - rh[i]) * k; const e = rh[i];
          litRoute[i] = `rgb(255,${Math.round(236 + 19 * e)},${Math.round(200 + 55 * e)})`; litTime[i] = `rgb(255,${Math.round(162 + 52 * e)},${Math.round(26 + 100 * e)})`; dim[i] = e > 0.02 ? `rgba(255,162,26,${(0.05 + 0.1 * e).toFixed(3)})` : '#1f1f22'; }
        ctx.fillStyle = '#0b0b0d'; ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < ROWS; y++) { const ri = Math.min(3, Math.floor(y / RH));
          for (let x = 0; x < COLS; x++) {
            const on = mask[y * COLS + x], px = pad + (x + 0.5) * pw, py = oy + (y + 0.5) * pw;
            const sweep = clamp(reveal * 1.4 - x / COLS * 0.4);
            if (on && sweep > 0.5) ctx.fillStyle = x < COLS * 0.42 ? litRoute[ri] : litTime[ri];
            else { const near = mouse.on ? Math.exp(-((px - mouse.x) ** 2 + (py - mouse.y) ** 2) / 1800) : 0; ctx.fillStyle = near > 0.05 ? `rgba(255,162,26,${(0.08 + near * 0.5).toFixed(3)})` : dim[ri]; }
            ctx.fillRect(px - r, py - r, r * 2, r * 2);
          }
        }
      },
    };
  }

  // ═══ BIS: 내 손안의 지도 ═══
  function map() {
    let roads = [], route = [], me = 0.82, busP = 0, ripples = [], mx = 0, my = 0, pv = 0, pu = 0.82;
    const pt = (u) => { const n = route.length - 1, q = clamp(u) * n, i = Math.min(n - 1, Math.floor(q)), f = q - i; return [route[i][0] + (route[i + 1][0] - route[i][0]) * f, route[i][1] + (route[i + 1][1] - route[i][1]) * f]; };
    // (x, y) 에서 가장 가까운 노선 위 점. 지도가 마우스를 따라 살짝 밀려 있으므로(mx, my) 그만큼 되돌려서 찾음
    const nearest = (x, y) => { let bu = 0, bd = 1e9; for (let i = 0; i <= 200; i++) { const [px, py] = pt(i / 200), d = (px - (x - mx)) ** 2 + (py - (y - my)) ** 2; if (d < bd) { bd = d; bu = i / 200; } } return Math.max(0.2, bu); };
    return {
      init() {
        seed = 41; roads = [];
        for (let i = -2; i < 14; i++) { const x = (i / 11) * w; roads.push([[x, -20], [x + w * 0.12, h + 20], i % 4 === 0 ? 2.2 : 1]); }
        for (let i = -2; i < 12; i++) { const y = (i / 9) * h; roads.push([[-20, y], [w + 20, y - h * 0.08], i % 3 === 0 ? 2.2 : 1]); }
        route = Array.from({ length: 60 }, (_, i) => { const u = i / 59; return [w * (0.06 + 0.86 * u), h * (0.78 - 0.5 * u + 0.12 * Math.sin(u * 7))]; });
      },
      click(x, y) { me = nearest(x, y); if (busP > me - 0.05) busP = 0; const [px, py] = pt(me); ripples.push({ x: px, y: py, t: 0 }); },
      draw(dt) {
        if (!reduce) { busP += dt * 0.045; if (busP > me + 0.06) busP = 0; ripples.forEach((r) => (r.t += dt)); ripples = ripples.filter((r) => r.t < 1.6); }
        const km = ease(dt, 5); mx += ((mouse.on ? (mouse.x / w - 0.5) * -14 : 0) - mx) * km; my += ((mouse.on ? (mouse.y / h - 0.5) * -14 : 0) - my) * km;
        if (mouse.on) pu = nearest(mouse.x, mouse.y);
        pv += ((mouse.on && Math.abs(pu - me) > 0.025 ? 1 : 0) - pv) * ease(dt);
        ctx.fillStyle = '#f4f4f9'; ctx.fillRect(0, 0, w, h); ctx.save(); ctx.translate(mx, my);
        roads.forEach(([a, b, lw]) => { ctx.strokeStyle = lw > 2 ? 'rgba(10,12,16,.13)' : 'rgba(10,12,16,.06)'; ctx.lineWidth = lw * 2; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); });
        // 노선
        const grow = clamp(reveal * 1.3);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(106,76,255,.22)'; ctx.lineWidth = 10; ctx.beginPath(); for (let i = 0; i <= 120 * grow; i++) { const [x, y] = pt(i / 120); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
        ctx.strokeStyle = acc; ctx.lineWidth = 4; ctx.beginPath(); for (let i = Math.floor(busP * 120); i <= 120 * Math.min(me, grow); i++) { const [x, y] = pt(i / 120); i === Math.floor(busP * 120) ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke();
        // 미리 보기: 클릭하면 내 위치가 될 자리 (커서 → 노선 위 가장 가까운 점)
        if (pv > 0.02 && grow > 0.98) { const [qx, qy] = pt(pu);
          ctx.globalAlpha = pv * 0.7; ctx.strokeStyle = acc; ctx.lineWidth = 1.2; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(mouse.x - mx, mouse.y - my); ctx.lineTo(qx, qy); ctx.stroke(); ctx.setLineDash([]);
          ctx.globalAlpha = pv; ctx.beginPath(); ctx.arc(qx, qy, 9, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
        // 나
        const [ex, ey] = pt(me), pr = (t * 0.7) % 1;
        for (let q = 0; q < 2; q++) { const u = (pr + q * 0.5) % 1; ctx.beginPath(); ctx.arc(ex, ey, 10 + u * 46, 0, TAU); ctx.strokeStyle = acc; ctx.globalAlpha = (1 - u) * 0.5; ctx.lineWidth = 1.5; ctx.stroke(); }
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(ex, ey, 11, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.beginPath(); ctx.arc(ex, ey, 7, 0, TAU); ctx.fillStyle = acc; ctx.fill();
        // 버스
        if (grow > 0.98 && busP < me + 0.04) { const [bx, by] = pt(Math.min(busP, me)), [ax, ay] = pt(Math.min(busP, me) + 0.005), ang = Math.atan2(ay - by, ax - bx);
          ctx.save(); ctx.translate(bx, by); ctx.rotate(ang); ctx.scale(0.82, 0.82); drawBus(ctx); ctx.restore();
          // 남은 시간 말풍선
          const left = Math.max(0, me - busP), min = Math.ceil(left * 12), label = left < 0.02 ? '도착' : min <= 1 ? '곧 도착' : `${min}분`;
          ctx.font = `600 15px ${KR}`; const tw = ctx.measureText(label).width + 26, bxx = ex - tw / 2, byy = ey - 58;
          ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(bxx, byy, tw, 32, 16); ctx.fill(); ctx.beginPath(); ctx.moveTo(ex - 6, byy + 32); ctx.lineTo(ex + 6, byy + 32); ctx.lineTo(ex, byy + 39); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, ex, byy + 16.5); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; }
        ripples.forEach((r) => { ctx.beginPath(); ctx.arc(r.x, r.y, 12 + r.t * 60, 0, TAU); ctx.strokeStyle = acc; ctx.globalAlpha = 1 - r.t / 1.6; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1; });
        ctx.restore();
      },
    };
  }

  resize();
  return {
    cv, resize,
    draw(dt) {
      t += reduce ? 0 : dt;
      const open = sec?.classList.contains('is-in'); reveal = reduce ? 1 : clamp(reveal + (open ? dt / 1.6 : 0));
      if (cv.width !== Math.round(cv.clientWidth * dpr) || cv.height !== Math.round(cv.clientHeight * dpr)) resize();
      // 커서를 캔버스 안 좌표로 (그림이 다 열린 뒤에만 반응)
      if (ptr.has && reveal > 0.6) { const [x, y] = local(ptr.x, ptr.y); mouse.x = x; mouse.y = y; mouse.on = x >= 0 && y >= 0 && x <= w && y <= h; } else mouse.on = false;
      ctx.clearRect(0, 0, w, h); S.draw(dt);
    },
  };
}
