// Alfateh "living world": one canvas of dots behind the whole page.
// Each <section data-shape="..."> picks the shape shown while it is in view;
// dots glow on .band-dark sections and turn solid emerald on light ones.
// Code samples use documentation IP ranges only (192.0.2.0/24, 203.0.113.0/24).

const TAU = Math.PI * 2;
const MOBILE_MAX = 760;
const DPR_MAX = 1.5;
const NEAR_MAX = 1.6; // perspective scale above this is too close to the viewer to draw
const COUNTS = { desktop: { dots: 1000, code: 18, attacks: 60 }, mobile: { dots: 600, code: 9, attacks: 30 } };
const CODE_LINES = [
  '$ nmap -sV 192.0.2.10', '22/tcp open  ssh', '443/tcp open  https', 'EventID=4625 Failed logon',
  'EventID=4624 Logon success', 'index=sysmon EventCode=1', 'GET /login 401', 'POST /api/session 429',
  'curl -I https://alfatehcyber.dev', 'Strict-Transport-Security: max-age=31536000',
  'SELECT id, role FROM users WHERE id = $1', 'ALERT new device sign-in', 'tcpdump -i eth0 icmp',
  'ICMP echo 203.0.113.7', 'ufw deny 23/tcp', 'sha256sum evidence.log', '>_ whoami', 'session revoked: IR-02',
];
const RGB = { mint: '143,191,168', gold: '212,168,79', emerald: '8,99,79', darkGold: '184,134,40' };

const rnd = (a, b) => a + Math.random() * (b - a);
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const ease = (t) => t * t * (3 - 2 * t);

// ---------- shapes (each returns n points [x, y, z]) ----------
function along(poly, t) {
  const segs = poly.slice(1).map((b, i) => [poly[i], b, Math.hypot(b[0] - poly[i][0], b[1] - poly[i][1])]);
  let d = t * segs.reduce((sum, s) => sum + s[2], 0);
  for (const [a, b, l] of segs) {
    if (d <= l) return [a[0] + (b[0] - a[0]) * (d / l), a[1] + (b[1] - a[1]) * (d / l)];
    d -= l;
  }
  return poly[poly.length - 1];
}

function gateShape(n) {
  const arch = [[15, 85], [15, 36], [50, 11], [85, 36], [85, 85]];
  const chevron = [[32, 42], [47, 54], [32, 66]];
  const under = [[54, 66], [69, 66]];
  const svg = ([x, y], z) => [(x - 50) / 12, (50 - y) / 12, z];
  return seq(n, (i) => {
    const r = i / n, z = rnd(-0.35, 0.35);
    if (r < 0.66) return svg(along(arch, r / 0.66), z);
    if (r < 0.88) return svg(along(chevron, (r - 0.66) / 0.22), z + 0.5);
    return svg(along(under, (r - 0.88) / 0.12), z + 0.5);
  });
}

function networkShape(n) {
  const hubs = seq(30, () => {
    const u = rnd(-1, 1), a = rnd(0, TAU), rr = rnd(2.2, 4.4), s = Math.sqrt(1 - u * u);
    return [Math.cos(a) * s * rr, u * rr * 0.8, Math.sin(a) * s * rr];
  });
  const pts = seq(n, (i) => {
    const h = hubs[i % hubs.length];
    return i < hubs.length ? h.slice() : h.map((v) => v + rnd(-0.25, 0.25));
  });
  const lines = [];
  hubs.forEach((a, i) => hubs.forEach((b, j) => {
    if (j > i && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 2.6) lines.push([i, j]);
  }));
  pts.lines = lines;
  return pts;
}

function shieldShape(n) {
  return seq(n, (i) => {
    const a = (i / n) * TAU * 7, k = i / n, r = 3.4 * (1 - k * 0.15);
    const hx = Math.cos(Math.round(a / (TAU / 6)) * (TAU / 6));
    return [Math.cos(a) * r, (k - 0.5) * 7.2 * (0.6 + 0.4 * Math.abs(hx)), Math.sin(a) * r * 0.35];
  });
}

function packetsShape(n) {
  const lanes = [-1.6, 0, 1.6];
  const pts = seq(n, (i) => [rnd(-6, 6), lanes[i % 3] + rnd(-0.12, 0.12), rnd(-0.4, 0.4)]);
  pts.flow = true;
  return pts;
}

function globeShape(n, arc) {
  const ll = (lat, lon, r) => {
    const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180;
    return [r * Math.cos(la) * Math.cos(lo), r * Math.sin(la), r * Math.cos(la) * Math.sin(lo)];
  };
  const golden = Math.PI * (3 - Math.sqrt(5)), rest = n - arc;
  return seq(n, (i) => {
    if (i < arc) { // Sana'a -> Kuala Lumpur, lifted off the surface
      const t = i / (arc - 1);
      return ll(15.4 + (3.1 - 15.4) * t, 44.2 + (101.7 - 44.2) * t, 3.2 + Math.sin(t * Math.PI) * 1.1);
    }
    const g = i - arc, y = 1 - (g / (rest - 1)) * 2, r = Math.sqrt(1 - y * y), th = golden * g;
    return [Math.cos(th) * r * 3.2, y * 3.2, Math.sin(th) * r * 3.2];
  });
}

// ---------- glow sprites: drawn once, stamped per dot ----------
function sprite(rgb, glow) {
  const s = 32, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d'), gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, `rgba(${rgb},1)`);
  gr.addColorStop(glow ? 0.18 : 0.4, `rgba(${rgb},${glow ? 0.9 : 1})`);
  gr.addColorStop(glow ? 0.45 : 0.5, `rgba(${rgb},${glow ? 0.25 : 0})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(0, 0, s, s);
  return c;
}

// ---------- world ----------
function buildScene(mobile) {
  const c = mobile ? COUNTS.mobile : COUNTS.desktop, n = c.dots, arc = Math.round(n * 0.11);
  return {
    mobile, n, arc, hiFrom: Math.floor(n * 0.66),
    shapes: { gate: gateShape(n), network: networkShape(n), shield: shieldShape(n), packets: packetsShape(n), globe: globeShape(n, arc) },
    codes: CODE_LINES.slice(0, c.code).map((t) => ({ t, x: rnd(-9, 9), y: rnd(-6, 6), z: rnd(-7, 3), v: rnd(0.08, 0.2), d: rnd(0, 6) })),
    attacks: seq(c.attacks, () => {
      const a = rnd(0, TAU), e = rnd(-0.6, 0.6);
      return { dir: [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], o: rnd(0, 1), sp: rnd(0.28, 0.5) };
    }),
  };
}

function start(canvas) {
  const ctx = canvas.getContext('2d');
  const sections = [...document.querySelectorAll('section[data-shape]')];
  if (!ctx || !sections.length) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const flip = document.documentElement.dir === 'rtl' ? 1 : -1;
  const SPR = { darkDot: sprite(RGB.mint, true), darkHi: sprite(RGB.gold, true), lightDot: sprite(RGB.emerald, false), lightHi: sprite(RGB.darkGold, false) };
  let W = 0, H = 0, scene = null, bands = [], mx = 0, my = 0, raf = 0;

  const fit = () => {
    const dpr = Math.min(devicePixelRatio || 1, DPR_MAX);
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    // match CSS size to the bitmap: 100vh is taller than innerHeight on mobile while the URL bar shows
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mobile = W < MOBILE_MAX;
    if (!scene || scene.mobile !== mobile) scene = buildScene(mobile);
  };
  const readBands = () => {
    bands = sections.map((s) => { const r = s.getBoundingClientRect(); return [r.top, r.bottom, s.classList.contains('band-dark'), r.height]; });
  };
  const darkAt = (y) => { for (const [t, b, d] of bands) if (y >= t && y < b) return d; return true; };

  // progress: index of the section whose middle has passed the screen middle, plus how far past
  const progress = () => {
    const mid = H / 2; let p = 0;
    bands.forEach(([t, b], i) => {
      const c = (t + b) / 2; if (c > mid) return;
      const nb = bands[i + 1]; if (!nb) { p = i; return; }
      const next = (nb[0] + nb[1]) / 2; // the morph ends exactly when the next centre reaches the middle
      p = i + Math.min(1, (mid - c) / Math.max(1, next - c));
    });
    return Math.min(sections.length - 1, Math.max(0, p));
  };

  function draw(time, still) {
    readBands();
    const S = scene, p = progress(), i0 = Math.floor(p), i1 = Math.min(sections.length - 1, i0 + 1), k = ease(p - i0);
    const A = S.shapes[sections[i0].dataset.shape] || S.shapes.gate, B = S.shapes[sections[i1].dataset.shape] || S.shapes.gate;
    const rotY = time * 0.18 + p * 0.9 + mx * 0.6, rotX = 0.18 + my * 0.3;
    const cy = Math.cos(rotY), sy = Math.sin(rotY), cxr = Math.cos(rotX), sxr = Math.sin(rotX);
    // even sections: text at inline-start, world on the other side (left in RTL, right in LTR)
    const side = S.mobile ? 0 : flip * ((i0 % 2 === 0 ? -1 : 1) * (1 - k) + (i1 % 2 === 0 ? -1 : 1) * k);
    const ox = W / 2 + side * W * 0.27, oy = H / 2, F = Math.min(W, H) * (S.mobile ? 0.085 : 0.11);
    const dim = S.mobile ? 0.55 : 1;
    const rot = (x, y, z) => { const X = x * cy - z * sy, Z = x * sy + z * cy, Y = y * cxr - Z * sxr, Z2 = y * sxr + Z * cxr, s = 9 / (9 + Z2); return [ox + X * F * s, oy - Y * F * s, s]; };
    ctx.clearRect(0, 0, W, H);
    if (!still) drawCode(time, rotY, oy, F, dim);

    const pk = A.flow ? 1 - k : B.flow ? k : 0;
    const proj = new Array(S.n);
    for (let n = 0; n < S.n; n++) {
      const a = A[n], b = B[n];
      let x = a[0] + (b[0] - a[0]) * k;
      if (pk) x = x * (1 - pk) + ((((time * 1.4 + n * 0.013) % 12) + 12) % 12 - 6) * pk;
      proj[n] = rot(x, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
    }
    const wNet = A.lines ? 1 - k : B.lines ? k : 0, lines = A.lines || B.lines;
    if (wNet > 0) {
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = darkAt(oy) ? `rgba(${RGB.mint},${0.35 * wNet * dim})` : `rgba(${RGB.emerald},${0.3 * wNet * dim})`;
      ctx.beginPath();
      for (const [i, j] of lines) { ctx.moveTo(proj[i][0], proj[i][1]); ctx.lineTo(proj[j][0], proj[j][1]); }
      ctx.stroke();
    }
    const hiGlobe = A === S.shapes.globe || B === S.shapes.globe, hiGate = A === S.shapes.gate || B === S.shapes.gate;
    for (let n = 0; n < S.n; n++) {
      const [X, Y, s] = proj[n], hi = hiGlobe ? n < S.arc : hiGate ? n > S.hiFrom : false, dk = darkAt(Y);
      const spr = dk ? (hi ? SPR.darkHi : SPR.darkDot) : (hi ? SPR.lightHi : SPR.lightDot);
      const size = (dk ? 7 : 5.2) * s * (hi ? 1.35 : 1);
      ctx.globalAlpha = Math.max(0.12, Math.min(1, (dk ? 0.45 : 0.48) + 0.6 * (s - 0.7))) * dim;
      ctx.drawImage(spr, X - size / 2, Y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    const wSh = sections[i0].dataset.shape === 'shield' ? 1 - k : sections[i1].dataset.shape === 'shield' ? k : 0;
    if (!still && wSh > 0.02) drawAttacks(time, wSh * dim, rot);
  }

  function drawCode(time, rotY, oy, F, dim) {
    const c = Math.cos(rotY * 0.35), s0 = Math.sin(rotY * 0.35);
    ctx.textAlign = 'center';
    for (const line of scene.codes) {
      const shown = Math.floor(((time - line.d) * 14) % (line.t.length + 40));
      if (shown <= 0) continue;
      const y = ((line.y + time * line.v + 6) % 12) - 6, X = line.x * c - line.z * s0, Z = line.x * s0 + line.z * c, s = 9 / (15 + Z);
      const px = W / 2 + X * F * s * 1.3, py = oy - y * F * s * 1.1;
      ctx.font = `${Math.round(13 * s * 1.6)}px ui-monospace,Consolas,monospace`;
      ctx.fillStyle = darkAt(py) ? `rgba(${RGB.mint},${((0.1 + 0.22 * s) * dim).toFixed(3)})` : `rgba(${RGB.emerald},${((0.08 + 0.16 * s) * dim).toFixed(3)})`;
      ctx.fillText(line.t.slice(0, Math.min(shown, line.t.length)) + (shown < line.t.length ? '▌' : ''), px, py);
    }
  }

  function drawAttacks(time, w, rot) {
    for (const q of scene.attacks) {
      const ph = (time * q.sp + q.o) % 1, R = ph < 0.8 ? 11 - 7.1 * (ph / 0.8) : 3.9, [dx, dy, dz] = q.dir;
      const [px, py, s] = rot(dx * R, dy * R, dz * R);
      if (s <= 0 || s > NEAR_MAX) continue; // too close to the camera: would be drawn huge
      if (ph < 0.8) {
        const [tx, ty] = rot(dx * R * 1.08, dy * R * 1.08, dz * R * 1.08);
        ctx.strokeStyle = `rgba(230,70,60,${0.8 * w})`; ctx.lineWidth = Math.min(3, 2 * s);
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
      } else {
        const b = (ph - 0.8) / 0.2;
        ctx.strokeStyle = `rgba(${RGB.gold},${(1 - b) * 0.9 * w})`; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(px, py, 3 + b * 16 * s, 0, TAU); ctx.stroke();
      }
    }
  }

  let dead = false;
  // a frame error stops the world for good and clears it, so a half-drawn frame never stays on screen
  const safeDraw = (t, isStill) => {
    try { draw(t, isStill); return true; } catch (error) {
      dead = true; cancelAnimationFrame(raf); raf = 0;
      ctx.clearRect(0, 0, W, H); document.documentElement.dataset.world = 'off';
      return false;
    }
  };
  const loop = (t) => { raf = 0; if (dead || document.hidden || reduce.matches) return; if (safeDraw(t / 1000, false)) raf = requestAnimationFrame(loop); };
  const still = () => { if (!raf && !dead) raf = requestAnimationFrame(() => { raf = 0; safeDraw(0, true); }); };
  const run = () => { cancelAnimationFrame(raf); raf = 0; if (dead) return; if (reduce.matches) still(); else if (!document.hidden) raf = requestAnimationFrame(loop); };

  fit();
  addEventListener('resize', () => { fit(); if (reduce.matches) still(); }, { passive: true });
  addEventListener('scroll', () => { if (reduce.matches) still(); }, { passive: true });
  addEventListener('pointermove', (e) => { mx = e.clientX / W - 0.5; my = e.clientY / H - 0.5; }, { passive: true });
  document.addEventListener('visibilitychange', run);
  reduce.addEventListener('change', run);
  run();
  document.documentElement.dataset.world = 'on';
}

try {
  const canvas = document.getElementById('world');
  if (canvas) start(canvas);
} catch (error) {
  // The world is decoration: on failure the page stays exactly as it is without it.
  document.documentElement.dataset.world = 'off';
}
