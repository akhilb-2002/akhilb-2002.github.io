/**
 * Hike window for the travel map.
 *
 * For each hike in HIKES (hikes.js) it builds a topographic map from real
 * terrain heights (AWS Terrain Tiles, "terrarium" encoding), cuts it into
 * contour bands, lays the route and waypoints on it, and shows distance,
 * ascent, time, an elevation profile, a sun slider and the waypoints /
 * plan. Clicking a waypoint moves the sun to the time
 * you would reach it.
 *
 * Public: window.HikeWindow.open(hike), .close()
 */
(() => {
  "use strict";
  if (typeof HIKES === "undefined" || typeof d3 === "undefined") return;

  const MAP = 660;   // map square, CSS px
  const N = 220;     // terrain samples per side
  const TILE_URL = (z, x, y) =>
    `https://elevation-tiles-prod.s3.amazonaws.com/terrarium/${z}/${x}/${y}.png`;

  const PALETTE = {
    summer: {
      base: "#7ea27c",
      ramp: ["#8fb085", "#b2c592", "#d5d1a2", "#e7ddbf", "#f3eddf", "#fbf8f1"],
      minor: "rgba(40,50,30,.19)",
      label: "rgba(40,50,30,.7)",
    },
    winter: {
      base: "#aebdcc",
      ramp: ["#bccad7", "#cdd7e2", "#dde4ec", "#eaeff4", "#f5f7fa", "#ffffff"],
      minor: "rgba(34,52,80,.17)",
      label: "rgba(34,52,80,.8)",
    },
  };
  const SUN_GRADIENT = d3.scaleLinear()
    .domain([0, 0.2, 0.45, 0.7, 0.88, 0.93, 1])
    .range(["#f3a25b", "#f6d98b", "#fdf6dc", "#f6d98b", "#ee7e4a", "#3b4a78", "#1f2847"]);

  // ---------------------------------------------------------------- helpers

  const $ = (root, sel) => root.querySelector(sel);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (m) => {
    const s = String(Math.round(m));
    return s.length > 3 ? s.slice(0, -3) + " " + s.slice(-3) : s;
  };
  const toRad = (d) => (d * Math.PI) / 180;

  function haversine(a, b) {
    const dLat = toRad(b[0] - a[0]), dLng = toRad(b[1] - a[1]);
    const s = Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(s)));
  }

  // Web Mercator "global pixel" coordinates at zoom z (256 px tiles).
  function mercator(lat, lng, z) {
    const n = 256 * 2 ** z;
    const s = Math.sin(toRad(clamp(lat, -85, 85)));
    return [((lng + 180) / 360) * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n];
  }

  // Smooth a few hand-placed [lat, lng] points into a dense line (Catmull-Rom).
  function densify(ctrl) {
    if (ctrl.length < 2) return ctrl.map((p) => [p[0], p[1]]);
    const out = [];
    const at = (i) => ctrl[clamp(i, 0, ctrl.length - 1)];
    for (let i = 0; i < ctrl.length - 1; i++) {
      const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
      const steps = Math.max(2, Math.ceil(haversine(p1, p2) / 10));
      for (let s = 0; s < steps; s++) {
        const t = s / steps, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t +
          (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
          (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
      }
    }
    out.push([ctrl[ctrl.length - 1][0], ctrl[ctrl.length - 1][1]]);
    return out;
  }

  // Track points from a GPX file: [lat, lng, ele?, time ms?], thinned to >= 5 m apart.
  async function loadGpx(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`GPX ${url}: ${res.status}`);
    const doc = new DOMParser().parseFromString(await res.text(), "application/xml");
    let nodes = [...doc.getElementsByTagName("trkpt")];
    if (!nodes.length) nodes = [...doc.getElementsByTagName("rtept")];
    const pts = [];
    for (const n of nodes) {
      const lat = +n.getAttribute("lat"), lng = +n.getAttribute("lon");
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const e = n.getElementsByTagName("ele")[0];
      const t = n.getElementsByTagName("time")[0];
      const p = [lat, lng, e ? +e.textContent : NaN, t ? Date.parse(t.textContent) : NaN];
      if (!pts.length || haversine(pts[pts.length - 1], p) >= 5) pts.push(p);
    }
    return pts;
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("tile " + src));
      img.src = src;
    });
  }

  // DIN 33466 walking time: 4 km/h on the flat, 300 m/h up, 500 m/h down;
  // the smaller of the two parts counts half.
  function walkHours(km, up, down) {
    const tH = km / 4, tV = up / 300 + down / 500;
    return Math.max(tH, tV) + Math.min(tH, tV) / 2;
  }
  // "06:30" -> 6.5 ;  "5 h 40" / "5:40" / "5h" -> 5.67 (durations)
  function parseClock(t) {
    const m = /^\s*(\d{1,2})[:.h]\s*(\d{1,2})?/.exec(String(t || ""));
    return m ? +m[1] + (m[2] ? +m[2] / 60 : 0) : NaN;
  }
  function parseDuration(t) {
    const m = /(\d+(?:\.\d+)?)\s*(?:h|:)\s*(\d{1,2})?/.exec(String(t || ""));
    return m ? +m[1] + (m[2] ? +m[2] / 60 : 0) : NaN;
  }
  const clockText = (h) => {
    const mins = Math.round(((h % 24) + 24) % 24 * 60);
    return `${String(Math.floor(mins / 60) % 24).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
  };

  // ---------------------------------------------------------------- terrain model

  const models = new Map();
  function getModel(hike) {
    if (!models.has(hike.id)) {
      const p = buildModel(hike);
      p.catch(() => models.delete(hike.id)); // allow a retry next time
      models.set(hike.id, p);
    }
    return models.get(hike.id);
  }

  async function buildModel(hike) {
    // 1. the route
    let pts;
    if (hike.gpx) pts = await loadGpx(hike.gpx);
    else pts = densify(hike.route || []);
    if (pts.length < 2) throw new Error("This hike has no route yet.");
    const wpsIn = hike.waypoints || [];

    // 2. a square frame around route + waypoints
    const lats = [...pts.map((p) => p[0]), ...wpsIn.map((w) => w.lat)];
    const lngs = [...pts.map((p) => p[1]), ...wpsIn.map((w) => w.lng)];
    const lat0 = (Math.min(...lats) + Math.max(...lats)) / 2;
    const lng0 = (Math.min(...lngs) + Math.max(...lngs)) / 2;
    const cos = Math.cos(toRad(lat0));
    const spanM = Math.max(
      (Math.max(...lats) - Math.min(...lats)) * 111320,
      (Math.max(...lngs) - Math.min(...lngs)) * 111320 * cos);
    const sideM = Math.max(2200, spanM * 1.5);
    const z = clamp(Math.floor(Math.log2((156543.034 * cos * 600) / sideM)), 8, 15);
    const mpp = (156543.034 * cos) / 2 ** z;
    const [cx, cy] = mercator(lat0, lng0, z);
    const size = sideM / mpp;
    const x0 = cx - size / 2, y0 = cy - size / 2;
    const toMap = (lat, lng) => {
      const [gx, gy] = mercator(lat, lng, z);
      return [((gx - x0) / size) * MAP, ((gy - y0) / size) * MAP];
    };

    // 3. terrain tiles -> height grid
    const tx0 = Math.floor(x0 / 256), tx1 = Math.floor((x0 + size) / 256);
    const ty0 = Math.floor(y0 / 256), ty1 = Math.floor((y0 + size) / 256);
    const cols = tx1 - tx0 + 1, rows = ty1 - ty0 + 1;
    const mosaic = document.createElement("canvas");
    mosaic.width = cols * 256;
    mosaic.height = rows * 256;
    const mctx = mosaic.getContext("2d", { willReadFrequently: true });
    const jobs = [];
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        jobs.push(loadImage(TILE_URL(z, tx, ty)).then((img) =>
          mctx.drawImage(img, (tx - tx0) * 256, (ty - ty0) * 256)));
      }
    }
    await Promise.all(jobs);
    const px = mctx.getImageData(0, 0, mosaic.width, mosaic.height).data;
    const decode = (X, Y) => {
      X = clamp(X, 0, mosaic.width - 1);
      Y = clamp(Y, 0, mosaic.height - 1);
      const i = (Y * mosaic.width + X) * 4;
      return px[i] * 256 + px[i + 1] + px[i + 2] / 256 - 32768;
    };
    const sampleGlobal = (gx, gy) => {
      const fx = gx - tx0 * 256 - 0.5, fy = gy - ty0 * 256 - 0.5;
      const ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy;
      const a = decode(ix, iy), b = decode(ix + 1, iy), c = decode(ix, iy + 1), d = decode(ix + 1, iy + 1);
      return a + (b - a) * ax + (c - a) * ay + (a - b - c + d) * ax * ay;
    };
    const raw = new Float32Array(N * N);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        raw[j * N + i] = sampleGlobal(x0 + ((i + 0.5) / N) * size, y0 + ((j + 0.5) / N) * size);
      }
    }
    // a lightly blurred copy for contours, so bands have soft edges, not pixel steps
    const soft = new Float32Array(N * N);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        let s = 0, n = 0;
        for (let dj = -1; dj <= 1; dj++) {
          for (let di = -1; di <= 1; di++) {
            const ii = i + di, jj = j + dj;
            if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue;
            s += raw[jj * N + ii]; n++;
          }
        }
        soft[j * N + i] = s / n;
      }
    }
    const gridAt = (g, x, y) => {
      const gx = clamp((x / MAP) * N - 0.5, 0, N - 1.0001);
      const gy = clamp((y / MAP) * N - 0.5, 0, N - 1.0001);
      const i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j;
      const a = g[j * N + i], b = g[j * N + i + 1], c = g[(j + 1) * N + i], d = g[(j + 1) * N + i + 1];
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    };
    const elev = (x, y) => gridAt(raw, x, y);
    const elevSoft = (x, y) => gridAt(soft, x, y);

    // 4. contour levels: about 8 to 14 bands, at a round interval
    let hMin = Infinity, hMax = -Infinity, top = 0;
    for (let k = 0; k < soft.length; k++) {
      if (soft[k] < hMin) hMin = soft[k];
      if (soft[k] > hMax) { hMax = soft[k]; top = k; }
    }
    const STEP = [10, 20, 25, 50, 100, 200, 250, 500].find((s) => (hMax - hMin) / s <= 14) || 1000;
    const BASE = Math.ceil((hMin + 1) / STEP) * STEP;
    const levels = [];
    for (let v = BASE; v < hMax; v += STEP) levels.push(v);
    const bandOf = (e) => d3.bisectRight(levels, e); // 0 = base sheet, 1..levels.length

    const geo = d3.geoPath(d3.geoIdentity().scale(MAP / N));
    const fills = d3.contours().size([N, N]).thresholds(levels)(soft);
    const minorStep = STEP / 5;
    const minorLevels = [];
    for (let v = Math.ceil(hMin / minorStep) * minorStep; v < hMax; v += minorStep) {
      if (Math.abs(v / STEP - Math.round(v / STEP)) > 1e-6) minorLevels.push(v);
    }
    const minors = d3.contours().size([N, N]).thresholds(minorLevels)(soft);

    const bands = [{ index: 0, level: null, fill: null, minor: "", labels: [] }];
    levels.forEach((lv, i) => bands.push({ index: i + 1, level: lv, fill: geo(fills[i]) || "", minor: "", labels: [] }));
    for (const m of minors) {
      const b = bands[bandOf(m.value)];
      const d = geo(m);
      if (b && d) b.minor += d;
    }

    // 5. route on the map, elevation along it
    const useGpxEle = pts.every((p) => Number.isFinite(p[2]));
    const route = [];
    let meters = 0;
    for (let i = 0; i < pts.length; i++) {
      if (i) meters += haversine(pts[i - 1], pts[i]);
      const [x, y] = toMap(pts[i][0], pts[i][1]);
      route.push({ x, y, km: meters / 1000, e: useGpxEle ? pts[i][2] : elev(x, y), t: pts[i][3] });
    }
    // Heights along a line are noisy (GPS, or terrain cells the path cuts across):
    // average over about 60 m, then only count climbs and drops of 8 m or more.
    {
      const e = route.map((p) => p.e);
      route.forEach((p, i) => {
        let s = 0, n = 0;
        for (let k = i; k >= 0 && p.km - route[k].km <= 0.03; k--) { s += e[k]; n++; }
        for (let k = i + 1; k < e.length && route[k].km - p.km <= 0.03; k++) { s += e[k]; n++; }
        p.e = s / n;
      });
    }
    let up = 0, down = 0, ref = route[0].e;
    for (const p of route) {
      const d = p.e - ref;
      if (d >= 8) { up += d; ref = p.e; } else if (d <= -8) { down -= d; ref = p.e; }
      p.up = up; p.down = down; // climbed / descended so far
    }
    const km = meters / 1000;
    const hours = walkHours(km, up, down);
    // a GPS track with timestamps: moving time = all gaps between points except stops over 10 min
    const timed = route.every((p) => Number.isFinite(p.t));
    let moving = null;
    if (timed) {
      moving = 0;
      for (let i = 1; i < route.length; i++) {
        const dt = (route[i].t - route[i - 1].t) / 3.6e6;
        if (dt > 0 && dt <= 1 / 6) moving += dt;
      }
    }

    // 6. waypoints (a summit snaps to the highest ground nearby)
    let from = 0;
    const ways = wpsIn.map((w, n) => {
      let [x, y] = toMap(w.lat, w.lng);
      const [ox, oy] = [x, y]; // where you placed it: used to find when you were there
      if (/summit|peak/i.test(w.kind || "")) {
        const r = (150 / sideM) * MAP;
        let best = -Infinity, bx = x, by = y;
        for (let yy = y - r; yy <= y + r; yy += 1.5) {
          for (let xx = x - r; xx <= x + r; xx += 1.5) {
            if (Math.hypot(xx - x, yy - y) > r) continue;
            const e = elev(xx, yy);
            if (e > best) { best = e; bx = xx; by = yy; }
          }
        }
        x = bx; y = by;
      }
      // nearest route point, looking forward from the previous waypoint
      let bi = from, bd = Infinity;
      for (let i = from; i < route.length; i++) {
        const d = Math.hypot(route[i].x - ox, route[i].y - oy);
        if (d < bd) { bd = d; bi = i; }
      }
      from = bi;
      return {
        n: n + 1, name: w.name, kind: w.kind || "", note: w.note || "",
        x, y, e: Number.isFinite(w.ele) ? w.ele : elev(x, y), km: route[bi].km, i: bi, time: w.time || null,
      };
    });

    // 7. contour labels down a fall line away from the top, turned along the contour
    const sx = ((top % N) + 0.5) / N * MAP, sy = (Math.floor(top / N) + 0.5) / N * MAP;
    const corners = [[40, 40], [MAP - 40, 40], [40, MAP - 40], [MAP - 40, MAP - 40]];
    const far = corners.sort((a, b) => Math.hypot(b[0] - sx, b[1] - sy) - Math.hypot(a[0] - sx, a[1] - sy))[0];
    const len = Math.hypot(far[0] - sx, far[1] - sy) || 1;
    const dir = [(far[0] - sx) / len, (far[1] - sy) / len];
    const clear = (x, y) =>
      ways.every((w) => Math.hypot(x - w.x, y - (w.y - 22)) > 48) &&
      route.every((p, i) => i % 6 || Math.hypot(x - p.x, y - p.y) > 16);
    for (let b = 1; b < bands.length; b++) {
      for (let s = 10; s < len; s += 1.5) {
        const x = sx + dir[0] * s, y = sy + dir[1] * s;
        if (x < 16 || y < 16 || x > MAP - 16 || y > MAP - 16) break;
        if (bandOf(elevSoft(x, y)) === b && bandOf(elevSoft(x + dir[0] * 9, y + dir[1] * 9)) === b &&
            bandOf(elevSoft(x - dir[0] * 5, y - dir[1] * 5)) === b && clear(x, y)) {
          const gx = elevSoft(x + 2, y) - elevSoft(x - 2, y), gy = elevSoft(x, y + 2) - elevSoft(x, y - 2);
          let ang = (Math.atan2(gx, -gy) * 180) / Math.PI;
          if (ang > 90) ang -= 180;
          if (ang < -90) ang += 180;
          bands[b].labels.push({ x, y, ang, text: fmt(bands[b].level) });
          break;
        }
      }
    }

    return {
      hike, bands, levels, STEP, route, ways, elev, elevSoft, bandOf,
      stats: { km, up, down, hours, moving }, timed, hMin, hMax,
    };
  }

  // ---------------------------------------------------------------- DOM

  let root = null, ui = null;
  const state = {
    hike: null, model: null, season: "summer", sun: 640,
    anim: 0, lastFocus: null, token: 0,
  };

  const MOUNTAIN_ICON =
    '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M1.5 16.5 7.6 5l3.3 5.6 2-2.9 5.6 8.8z" fill="#1c2330"/>' +
    '<path d="M7.6 5l1.9 3.3-1.6 1.2-1.5-1.2z" fill="#fff" opacity=".9"/></svg>';

  function ensureDom() {
    if (root) return;
    root = document.createElement("div");
    root.className = "hk";
    root.hidden = true;
    root.innerHTML = `
      <div class="hk-backdrop"></div>
      <div class="hk-frame">
        <div class="hk-page" role="dialog" aria-modal="true" aria-labelledby="hkTitle">
          <div class="hk-sheet"></div>
          <button class="hk-close" type="button" aria-label="Close">&times;</button>
          <div class="hk-mapbox">
            <div class="hk-mapinner">
              <div class="hk-scene"><div class="hk-clip"><div class="hk-stack"></div></div></div>
              <div class="hk-status">Loading terrain…</div>
            </div>
          </div>
          <aside class="hk-side">
            <section class="hk-card">
              <div class="hk-brand">${MOUNTAIN_ICON}<b>Hike log</b><span class="hk-sample" hidden>Sample route</span><span class="meta hk-meta"></span></div>
              <div class="hk-eyebrow hk-where"></div>
              <h2 class="hk-title" id="hkTitle"></h2>
              <p class="hk-summary"></p>
            </section>
            <section class="hk-card hk-stats">
              <div class="hk-nums">
                <div><span class="hk-eyebrow">Distance</span><output class="hk-km">–</output></div>
                <div><span class="hk-eyebrow">Ascent</span><output class="hk-up">–</output></div>
                <div><span class="hk-eyebrow">Time</span><output class="hk-h">–</output></div>
              </div>
              <svg class="hk-profile" viewBox="0 0 444 86" role="img" aria-label="Elevation along the route"></svg>
            </section>
            <section class="hk-card">
              <div class="hk-row"><label class="hk-eyebrow" for="hkSun">Sun</label><output class="hk-clock" for="hkSun"></output></div>
              <input class="hk-sun" id="hkSun" type="range" min="0" max="1000" step="1" aria-label="Time of day">
              <div class="hk-ends"><span>Sunrise</span><span>Night</span></div>
            </section>
            <section class="hk-card hk-way">
              <div class="hk-way-head" role="tablist">
                <button class="hk-tab" type="button" role="tab" aria-selected="true" data-tab="ways">Waypoints</button>
                <button class="hk-tab" type="button" role="tab" aria-selected="false" data-tab="plan">Plan</button>
              </div>
              <div class="hk-panel" data-panel="ways"><div class="hk-ways"></div></div>
              <div class="hk-panel" data-panel="plan" hidden><ol class="hk-plan"></ol></div>
            </section>
          </aside>
        </div>
      </div>`;
    document.body.appendChild(root);

    ui = {
      frame: $(root, ".hk-frame"), page: $(root, ".hk-page"), mapbox: $(root, ".hk-mapbox"),
      inner: $(root, ".hk-mapinner"), scene: $(root, ".hk-scene"), stack: $(root, ".hk-stack"),
      status: $(root, ".hk-status"), title: $(root, ".hk-title"), where: $(root, ".hk-where"),
      summary: $(root, ".hk-summary"), sample: $(root, ".hk-sample"), meta: $(root, ".hk-meta"),
      km: $(root, ".hk-km"), up: $(root, ".hk-up"), h: $(root, ".hk-h"), profile: $(root, ".hk-profile"),
      sun: $(root, ".hk-sun"), clock: $(root, ".hk-clock"), ways: $(root, ".hk-ways"),
      plan: $(root, ".hk-plan"), close: $(root, ".hk-close"),
    };
    ui.hiker = document.createElement("div");
    ui.hiker.className = "hk-hiker";
    ui.hiker.hidden = true;

    ui.close.addEventListener("click", close);
    $(root, ".hk-backdrop").addEventListener("click", close);
    ui.frame.addEventListener("click", (e) => { if (e.target === ui.frame) close(); });
    root.addEventListener("keydown", (e) => { if (e.key === "Tab") trapFocus(e); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !root.hidden) { e.stopPropagation(); close(); }
    });

    ui.sun.addEventListener("input", () => { cancelAnimationFrame(state.anim); state.exact = null; state.sun = +ui.sun.value; applyLight(); });
    root.querySelectorAll(".hk-tab").forEach((t) => t.addEventListener("click", () => showTab(t.dataset.tab)));

    setupProfile();
    window.addEventListener("resize", layout);
  }

  function trapFocus(e) {
    const f = [...root.querySelectorAll("button, input, [tabindex]")]
      .filter((el) => !el.disabled && el.offsetParent !== null && el.tabIndex >= 0);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function showTab(name) {
    root.querySelectorAll(".hk-tab").forEach((t) => t.setAttribute("aria-selected", String(t.dataset.tab === name)));
    root.querySelectorAll(".hk-panel").forEach((p) => (p.hidden = p.dataset.panel !== name));
  }

  // Fit the 1200 x 700 page to the screen, or switch to the stacked phone layout.
  function layout() {
    if (!root || root.hidden) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const k = Math.min((vw - 48) / 1200, (vh - 110) / 700);
    const narrow = k < 0.6;
    root.classList.toggle("narrow", narrow);
    if (narrow) {
      ui.page.style.removeProperty("--k");
      ui.inner.style.transform = `scale(${ui.mapbox.clientWidth / MAP})`;
    } else {
      ui.page.style.setProperty("--k", Math.min(k, 1.2).toFixed(4));
      ui.inner.style.transform = "";
    }
  }

  // ---------------------------------------------------------------- open / close

  async function open(hike) {
    ensureDom();
    const token = ++state.token;
    state.hike = hike;
    state.model = null;
    state.season = hike.season === "winter" ? "winter" : "summer";
    state.sun = 640;
    state.exact = null;
    cancelAnimationFrame(state.anim);
    state.lastFocus = document.activeElement;
    if (!new RegExp("[#&]hike=" + hike.id + "\\b").test(location.hash)) history.replaceState(null, "", "#hike=" + hike.id);

    // text that does not need terrain
    ui.title.textContent = hike.name;
    ui.where.textContent = [hike.zone, hike.date].filter(Boolean).join(" · ");
    ui.summary.textContent = hike.summary || "";
    ui.sample.hidden = !hike.placeholder;
    ui.meta.textContent = "";
    ui.km.textContent = ui.up.textContent = ui.h.textContent = "–";
    ui.profile.innerHTML = "";
    ui.stack.innerHTML = "";
    ui.layers = []; ui.pins = []; ui.wayBtns = []; ui.top = null; prof = null;
    ui.ways.innerHTML = "";
    ui.status.hidden = false;
    ui.status.textContent = "Loading terrain…";
    ui.sun.value = state.sun;
    const plan = hike.plan || [];
    ui.plan.innerHTML = plan.map((p) =>
      `<li><button type="button" class="hk-planitem" data-h="${parseClock(p.time)}">` +
      `<time>${esc(p.time)}</time><span>${esc(p.text)}</span></button></li>`).join("");
    ui.plan.querySelectorAll(".hk-planitem").forEach((b) => b.addEventListener("click", () => {
      ui.plan.querySelectorAll(".hk-planitem").forEach((o) => o.classList.toggle("hot", o === b));
      if (Number.isFinite(+b.dataset.h)) setClock(+b.dataset.h);
    }));
    root.querySelector('.hk-tab[data-tab="plan"]').hidden = !plan.length;
    showTab("ways");

    root.hidden = false;
    layout();
    requestAnimationFrame(() => root.classList.add("open"));
    ui.close.focus({ preventScroll: true });

    try {
      const model = await getModel(hike);
      if (token !== state.token) return;
      state.model = model;
      render(model);
      ui.status.hidden = true;
    } catch (err) {
      if (token !== state.token) return;
      ui.status.textContent = /route/.test(err.message)
        ? err.message
        : "Couldn't load the terrain. Check your connection and open the hike again.";
      console.error(err);
    }
    applyLight();
  }

  function close() {
    if (!root || root.hidden) return;
    state.token++;
    cancelAnimationFrame(state.anim);
    root.classList.remove("open");
    if (/hike=/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search);
    setTimeout(() => {
      if (!root.classList.contains("open")) root.hidden = true;
    }, 300);
    if (state.lastFocus && state.lastFocus.focus) state.lastFocus.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- render

  // When you reach each waypoint: its own `time`, else start time + walking time so far
  // (scaled to your real total time if the hike has one).
  function arrivalTimes(m) {
    const h = m.hike;
    if (m.timed) {
      // hours since midnight of the first day, in the hike's time zone
      const tz = h.tz || undefined;
      const parts = (ms) => Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
        timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23",
      }).formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
      const dayNo = (q) => Date.UTC(+q.year, +q.month - 1, +q.day) / 864e5;
      const d0 = dayNo(parts(m.route[0].t));
      for (const w of m.ways) {
        const own = parseClock(w.time);
        const q = parts(m.route[w.i].t);
        w.at = Number.isFinite(own) ? own : (dayNo(q) - d0) * 24 + +q.hour + +q.minute / 60;
      }
      return;
    }
    const start = parseClock(h.start);
    const firstPlan = parseClock((h.plan || [])[0]?.time);
    const t0 = Number.isFinite(start) ? start : Number.isFinite(firstPlan) ? firstPlan : 8;
    const real = parseDuration(h.time);
    const k = Number.isFinite(real) && m.stats.hours > 0 ? real / m.stats.hours : 1;
    for (const w of m.ways) {
      const p = m.route[w.i];
      const own = parseClock(w.time);
      w.at = Number.isFinite(own) ? own : t0 + walkHours(p.km, p.up, p.down) * k;
    }
  }

  function render(m) {
    arrivalTimes(m);
    ui.meta.textContent = `Contours every ${m.STEP} m`;

    // stats
    ui.km.innerHTML = `${m.stats.km.toFixed(1)}<span>km</span>`;
    ui.up.innerHTML = `${fmt(m.stats.up)}<span>m</span>`;
    ui.h.title = "";
    if (m.hike.time) {
      ui.h.textContent = m.hike.time;
    } else if (m.stats.moving) {
      const h = Math.floor(m.stats.moving), min = Math.round((m.stats.moving - h) * 60 / 5) * 5;
      ui.h.innerHTML = `${min === 60 ? h + 1 : h}:${String(min % 60).padStart(2, "0")}<span>h</span>`;
      ui.h.title = "Moving time from the GPS track (stops over 10 minutes left out)";
    } else {
      const h = Math.floor(m.stats.hours), min = Math.round((m.stats.hours - h) * 60 / 5) * 5;
      ui.h.innerHTML = `${min === 60 ? h + 1 : h}:${String(min % 60).padStart(2, "0")}<span>h</span>`;
      ui.h.title = "Estimated from distance and climb";
    }

    // sheets, lowest first
    const NS = "http://www.w3.org/2000/svg";
    ui.stack.innerHTML = "";
    ui.layers = m.bands.map((b) => {
      const layer = document.createElement("div");
      layer.className = "hk-layer" + (b.index === 0 ? " base" : "");
      const fill = b.index === 0
        ? `<rect class="fill base-fill" x="0" y="0" width="${MAP}" height="${MAP}"/>`
        : `<path class="fill" d="${b.fill}"/>`;
      const labels = b.labels.map((l) =>
        `<text x="${l.x.toFixed(1)}" y="${l.y.toFixed(1)}" transform="rotate(${l.ang.toFixed(1)} ${l.x.toFixed(1)} ${l.y.toFixed(1)})">${l.text}</text>`).join("");
      layer.innerHTML =
        `<svg xmlns="${NS}" viewBox="0 0 ${MAP} ${MAP}" aria-hidden="true">${fill}` +
        (b.minor ? `<path class="minor" d="${b.minor}"/>` : "") +
        labels + `</svg>`;
      ui.stack.appendChild(layer);
      return layer;
    });
    // the route and all pins on a sheet above everything
    const full = "M" + m.route.filter((p, i) => i % 2 === 0 || i === m.route.length - 1)
      .map((p) => p.x.toFixed(1) + " " + p.y.toFixed(1)).join("L");
    ui.top = document.createElement("div");
    ui.top.className = "hk-layer top";
    ui.top.innerHTML = `<svg xmlns="${NS}" viewBox="0 0 ${MAP} ${MAP}" aria-hidden="true">` +
      `<path class="casing" d="${full}"/><path class="route" d="${full}"/></svg>`;
    ui.stack.appendChild(ui.top);

    // pins on the sheet they stand on
    ui.pins = m.ways.map((w) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hk-pin";
      btn.style.left = w.x.toFixed(1) + "px";
      btn.style.top = w.y.toFixed(1) + "px";
      btn.innerHTML = `<span><em>${esc(w.name)}</em><small>${fmt(w.e)} m</small></span>`;
      btn.setAttribute("aria-label", `${w.name}, ${fmt(w.e)} metres`);
      btn.addEventListener("click", () => focusWay(w));
      btn.addEventListener("mouseenter", () => hotWay(w, true));
      btn.addEventListener("mouseleave", () => hotWay(w, false));
      ui.top.appendChild(btn);
      // keep the label inside the map; the pointer stays on the spot
      const half = btn.offsetWidth / 2;
      const dx = Math.max(0, 6 - (w.x - half)) + Math.min(0, MAP - 6 - (w.x + half));
      if (dx) btn.style.setProperty("--dx", dx.toFixed(1) + "px");
      return btn;
    });
    ui.hiker.hidden = true;
    ui.top.appendChild(ui.hiker);

    // waypoint list
    ui.ways.innerHTML = "";
    const multiDay = m.ways.some((w) => w.at >= 24);
    ui.wayBtns = m.ways.map((w) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hk-w";
      btn.innerHTML = `<b>${w.n}</b><span class="hk-wn"><em>${esc(w.name)}</em>` +
        `<small>${esc(w.kind)}${w.kind ? " · " : ""}${fmt(w.e)} m${w.note ? " · " + esc(w.note) : ""}</small></span>` +
        `<span class="hk-at">${multiDay ? `<small>Day ${Math.floor(w.at / 24) + 1}</small>` : ""}` +
        `<time title="Arrival time">${clockText(w.at)}</time><code>${w.km.toFixed(1)} km</code></span>`;
      btn.addEventListener("click", () => focusWay(w));
      btn.addEventListener("mouseenter", () => hotWay(w, true));
      btn.addEventListener("mouseleave", () => hotWay(w, false));
      ui.ways.appendChild(btn);
      return btn;
    });
    if (!m.ways.length) ui.ways.innerHTML = '<p class="hk-empty">No waypoints yet.</p>';

    drawProfile(m);
    applyLight();
  }

  // ---------------------------------------------------------------- profile

  const PW = 444, PH = 86, PT = 12, PB = 14;
  let prof = null;

  function drawProfile(m) {
    const r = m.route;
    const maxKm = r[r.length - 1].km || 1;
    let lo = Infinity, hi = -Infinity;
    for (const p of r) { if (p.e < lo) lo = p.e; if (p.e > hi) hi = p.e; }
    const pad = Math.max(10, (hi - lo) * 0.08);
    const x = d3.scaleLinear().domain([0, maxKm]).range([0, PW]);
    const y = d3.scaleLinear().domain([lo - pad, hi + pad]).range([PH - PB, PT]);
    const stride = Math.max(1, Math.floor(r.length / 400));
    const pts = r.filter((_, i) => i % stride === 0 || i === r.length - 1);
    const line = d3.line().x((p) => x(p.km)).y((p) => y(p.e))(pts);
    const area = d3.area().x((p) => x(p.km)).y0(PH - PB).y1((p) => y(p.e))(pts);
    const dots = m.ways.map((w) => {
      const cx = clamp(x(w.km), 8, PW - 8), cy = clamp(y(w.e), 8, PH - PB);
      return `<line class="tick" x1="${cx}" x2="${cx}" y1="${cy}" y2="${PH - PB}"/>` +
        `<circle class="dot" cx="${cx}" cy="${cy}" r="8"/><text x="${cx}" y="${cy}">${w.n}</text>`;
    }).join("");
    ui.profile.innerHTML =
      `<path class="area" d="${area}"/><path class="line" d="${line}"/>${dots}` +
      `<text class="ax" x="0" y="${PH - 3}">${fmt(lo)} m</text>` +
      `<text class="ax r" x="${PW}" y="${PH - 3}">${maxKm.toFixed(1)} km</text>` +
      `<circle class="cur" r="5" visibility="hidden"/>`;
    prof = { x, y, maxKm, cur: ui.profile.querySelector(".cur") };
  }

  function setupProfile() {
    const pick = (e) => {
      const m = state.model;
      if (!m || !prof) return;
      const box = ui.profile.getBoundingClientRect();
      const km = clamp(((e.clientX - box.left) / box.width) * prof.maxKm, 0, prof.maxKm);
      const i = d3.bisector((p) => p.km).center(m.route, km);
      showHiker(m.route[i]);
    };
    ui.profile.addEventListener("pointermove", pick);
    ui.profile.addEventListener("pointerdown", pick);
    ui.profile.addEventListener("pointerleave", () => showHiker(null));
  }

  function showHiker(p) {
    const m = state.model;
    if (!m || !ui.hiker) return;
    if (!p) {
      ui.hiker.hidden = true;
      if (prof) prof.cur.setAttribute("visibility", "hidden");
      return;
    }
    const layer = ui.top;
    if (ui.hiker.parentNode !== layer) layer.appendChild(ui.hiker);
    ui.hiker.style.left = p.x.toFixed(1) + "px";
    ui.hiker.style.top = p.y.toFixed(1) + "px";
    ui.hiker.hidden = false;
    if (prof) {
      prof.cur.setAttribute("cx", prof.x(p.km));
      prof.cur.setAttribute("cy", prof.y(p.e));
      prof.cur.setAttribute("visibility", "visible");
    }
  }

  function hotWay(w, on) {
    const i = w.n - 1;
    ui.pins?.[i]?.classList.toggle("hot", on);
    ui.wayBtns?.[i]?.classList.toggle("hot", on);
  }

  function focusWay(w) {
    const m = state.model;
    if (!m) return;
    m.ways.forEach((o) => hotWay(o, o === w));
    const i = d3.bisector((p) => p.km).center(m.route, w.km);
    showHiker({ ...m.route[i], x: w.x, y: w.y, e: w.e });
    setClock(w.at);
  }

  // ---------------------------------------------------------------- light

  function sunAt(v) {
    const t = v / 1000;
    const summer = state.season === "summer";
    const rise = summer ? 4.75 : 6.6, set = summer ? 18.9 : 16.6;
    const day = Math.min(t / 0.9, 1);
    const hour = t <= 0.9 ? rise + (set - rise) * day : set + ((t - 0.9) / 0.1) * 3.2;
    const night = clamp((t - 0.9) / 0.06, 0, 1);
    const maxAlt = summer ? 76 : 32;
    const alt = night >= 1 ? 0 : maxAlt * Math.sin(Math.PI * day);
    const az = 90 + 180 * day; // east -> south -> west
    return { t, hour, day, night, alt, az };
  }

  // slider value (0..1000) for a clock time, the inverse of sunAt()
  function sunValue(hour) {
    hour = ((hour % 24) + 24) % 24;
    const summer = state.season === "summer";
    const rise = summer ? 4.75 : 6.6, set = summer ? 18.9 : 16.6;
    const t = hour <= set
      ? 0.9 * clamp((hour - rise) / (set - rise), 0, 1)
      : 0.9 + 0.1 * clamp((hour - set) / 3.2, 0, 1);
    return Math.round(t * 1000);
  }

  // glide the sun slider to a clock time
  function setClock(hour) {
    if (!Number.isFinite(hour)) return;
    cancelAnimationFrame(state.anim);
    state.exact = hour; // show this exact time, not the slider's rounded one
    const from = state.sun, to = sunValue(hour), t0 = performance.now();
    const dur = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 600;
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 3);
      state.sun = from + (to - from) * e;
      ui.sun.value = Math.round(state.sun);
      applyLight();
      if (t < 1) state.anim = requestAnimationFrame(step);
    };
    state.anim = requestAnimationFrame(step);
  }

  function multiply(a, b) {
    const x = d3.rgb(a), y = d3.rgb(b);
    return d3.rgb((x.r * y.r) / 255, (x.g * y.g) / 255, (x.b * y.b) / 255);
  }

  function applyLight() {
    if (!root) return;
    const s = sunAt(state.sun);
    ui.clock.textContent = clockText(state.exact ?? s.hour);
    ui.sun.style.setProperty("--th", SUN_GRADIENT(s.t));

    const pal = PALETTE[state.season];
    ui.page.style.setProperty("--minor", pal.minor);
    ui.page.style.setProperty("--label", pal.label);

    // warm light near sunrise / sunset, blue at night
    const warm = Math.pow(1 - Math.sin(Math.PI * s.day), 3) * (1 - s.night) * 0.42;
    const tint = (c) => {
      let col = d3.interpolateRgb(c, multiply(c, "#f4b07a"))(warm);
      return d3.interpolateRgb(col, multiply(col, "#3a4a7c"))(s.night * 0.75);
    };

    // shadows fall away from the sun, longer when it is low
    const L = s.night >= 1 ? 0.8 : 1.2 + 7 * Math.pow(Math.cos(toRad(s.alt)), 3);
    const lift = 1;
    const sx = -Math.sin(toRad(s.az)) * L * lift, sy = Math.cos(toRad(s.az)) * L * lift;
    const alpha = (0.16 + 0.22 * (1 - s.alt / 90)) * (1 - s.night * 0.6);
    ui.page.style.setProperty("--sx", sx.toFixed(2) + "px");
    ui.page.style.setProperty("--sy", sy.toFixed(2) + "px");
    ui.page.style.setProperty("--sb", (1 + L * 0.35 * lift).toFixed(2) + "px");
    ui.page.style.setProperty("--sc", `rgba(28,35,48,${alpha.toFixed(3)})`);

    const m = state.model;
    if (!m || !ui.layers) return;
    const ramp = d3.interpolateRgbBasis(pal.ramp);
    const nb = m.bands.length - 1;
    ui.layers.forEach((layer, i) => {
      const fill = layer.querySelector(".fill");
      if (!fill) return;
      const c = i === 0 ? pal.base : ramp(nb <= 1 ? 1 : (i - 1) / (nb - 1));
      fill.style.fill = tint(c);
    });
  }

  // Deep link: travel/index.html#hike=<id> opens that hike.
  function fromHash() {
    const m = /[#&]hike=([\w-]+)/.exec(location.hash);
    const hike = m && HIKES.find((h) => h.id === m[1]);
    if (hike) open(hike);
  }
  window.addEventListener("hashchange", fromHash);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fromHash);
  else fromHash();

  window.HikeWindow = { open, close };
})();
