/* relief.js: paint heights, get a photograph of them. relief.py runs this in Chrome.

   A scene file is plain JavaScript that receives `r` (this) and `draw` (draw.js):
     r.size(1440, 900)
     r.ground({ color: '#d99a78' })
     r.raise(draw.rect(200, 200, 60, 400), 120)                    // a wall 120 px high
     r.raise(draw.circle(700, 400, 90), (x, y) => -40)             // a pit
     r.tint(draw.bar(0, 700, 1440, 700, 3), '#f6efe4')             // a line with no height
     r.hour(9, { latitude: 26.92, top: 'south' })                  // the real sun at nine
     r.sunSize = 8                                                 // or a wide lamp: far shadow edges go soft
   Everything is in design pixels, z points at the viewer. The light is worked out, not drawn:
   sun, sky, bounced light and soft shadow edges all follow from the heights. */
const makeRelief = (draw) => {
  const RAD = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v))

  // ------------------------------------------------ sun and sky through real air
  const RAY = [5.802e-6, 13.558e-6, 33.1e-6], OZONE = [.65e-6, 1.881e-6, .085e-6], SUNLIGHT = [1.474, 1.8504, 1.91198]
  const EARTH = 6360e3, AIR = 6460e3, sum3 = f => [f(0), f(1), f(2)]
  const reach = (h, up) => {                // distance to the top of the air from height h; -1 if the ground is in the way
    const r = EARTH + h, b = r * up, ground = b * b - r * r + EARTH * EARTH
    if (up < 0 && ground > 0) return -1
    return -b + Math.sqrt(b * b - r * r + AIR * AIR)
  }
  const airAt = (h, dust) => [Math.exp(-h / 8e3), dust * Math.exp(-h / 1.2e3), Math.max(0, 1 - Math.abs(h - 25e3) / 15e3)]
  const through = (h, up, dust, steps = 24) => {        // how much light survives the trip in from space
    const far = reach(h, up)
    if (far < 0) return [0, 0, 0]
    const od = [0, 0, 0], r = EARTH + h
    for (let i = 0; i < steps; i++) {
      const a = i / steps, b = (i + 1) / steps, s = far * (a * a + b * b) / 2, ds = far * (b * b - a * a)
      const air = airAt(Math.sqrt(r * r + s * s + 2 * r * s * up) - EARTH, dust)
      for (let k = 0; k < 3; k++) od[k] += air[k] * ds
    }
    return sum3(c => Math.exp(-(RAY[c] * od[0] + 4.44e-6 * od[1] + OZONE[c] * od[2])))
  }
  const skyLight = (dir, sun, dust) => {    // colour of the sky in one direction
    const far = reach(0, Math.max(.01, dir[2])), up = Math.max(.01, dir[2]), steps = 20
    const mu = dir[0] * sun[0] + dir[1] * sun[1] + dir[2] * sun[2]
    const pr = 3 / (16 * Math.PI) * (1 + mu * mu), g = .78, pm = 3 / (8 * Math.PI) * (1 - g * g) * (1 + mu * mu) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * mu, 1.5))
    const out = [0, 0, 0], od = [0, 0, 0]
    for (let i = 0; i < steps; i++) {
      const a = i / steps, b = (i + 1) / steps, s = far * (a * a + b * b) / 2, ds = far * (b * b - a * a)
      const r = Math.sqrt(EARTH * EARTH + s * s + 2 * EARTH * s * up), h = r - EARTH, air = airAt(h, dust)
      for (let k = 0; k < 3; k++) od[k] += air[k] * ds
      const lit = through(h, (sun[2] * EARTH + s * mu) / r, dust, 10)
      for (let c = 0; c < 3; c++) {
        const here = Math.exp(-(RAY[c] * od[0] + 4.44e-6 * od[1] + OZONE[c] * od[2]))
        out[c] += here * ds * SUNLIGHT[c] * (lit[c] * (RAY[c] * air[0] * pr + 3.996e-6 * air[1] * pm) +
          .035 * (RAY[c] * air[0] + 3.996e-6 * air[1]) * Math.max(0, lit[c] * .8 + .2 * lit[1]))      // light scattered twice, roughly
      }
    }
    return out
  }

  // ------------------------------------------------ noise tiles, so stone looks like stone
  const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
  const tile = (size, waves) => {           // seamless, -1 to 1
    const out = new Float32Array(size * size)
    let total = 0
    for (const [cells, weight, seed] of waves) {
      total += weight
      const g = new Float32Array(cells * cells)
      for (let i = 0; i < g.length; i++) g[i] = hash(i % cells, (i / cells) | 0, seed) * 2 - 1
      const at = new Int32Array(size), next = new Int32Array(size), f = new Float32Array(size)
      for (let i = 0; i < size; i++) { const u = i / size * cells, a = Math.floor(u), t = u - a; at[i] = a % cells; next[i] = (a + 1) % cells; f[i] = t * t * (3 - 2 * t) }
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const a = g[at[y] * cells + at[x]], b = g[at[y] * cells + next[x]], c = g[next[y] * cells + at[x]], d = g[next[y] * cells + next[x]]
        out[y * size + x] += weight * mix(mix(a, b, f[x]), mix(c, d, f[x]), f[y])
      }
    }
    for (let i = 0; i < out.length; i++) out[i] /= total
    return out
  }

  // ------------------------------------------------ the scene
  class Relief {
    constructor(options) {
      this.set = options.set || {}          // values given on the command line with --set
      this.res = options.detail || 3        // height samples per design pixel
      this.view = options.view || null
      this.margin = 200
      this.w = 1440; this.h = 900
      this.stone = { color: '#cfc6ba', rough: 1, fine: .22, coarse: .55, mottle: .1 }
      this.jobs = []; this.bodies = []
      this.light = () => ({ altitude: 40, azimuth: 315 })
      this.look = () => ({})
      this.lens = null
      this.bounces = 2
      this.spill = 1e3                      // low sun: walls glare at the sunlit ground beside them. 1 tames that and leaves the shade glowing
    }
    size(w, h) { this.w = w; this.h = h; return this }
    ground(o) { Object.assign(this.stone, o); return this }
    raise(path, height, o = {}) { this.jobs.push({ path, height, ...o }); return this }   // o: color, rough, join: 'max' | 'min' | 'add'
    tint(path, color, o = {}) { this.jobs.push({ path, color, ...o }); return this }
    // at: where a joint falls. shift: how far every other row slides. whole: [[x, y, w, h], ...], uncut stones for words to sit on
    slabs(size, o = {}) { this.paving = { size, gap: .8, depth: .7, vary: .05, at: [0, 0], whole: [], ...o }; return this }
    // Light from a bearing on the page: 0 is the top of the page, 90 the right. Give a function of y to change it down the page.
    sun(o) { this.light = typeof o === 'function' ? o : () => o; return this }
    hour(hour, { latitude = 0, declination = 0, top = 'north' } = {}) {
      const turn = { north: 0, east: 90, south: 180, west: 270 }[top]
      const f = h => { const s = draw.sunAt({ latitude, declination, hour: h }); return { altitude: s.altitude, azimuth: (s.azimuth - turn + 360) % 360, hour: h } }
      this.light = typeof hour === 'function' ? (y => f(hour(y))) : (() => f(hour))
      return this
    }
    // Exposure. bright: how bright sunlit ground should end up, 0 to 1. fill: how much sky gets into the shade.
    // sky: [r, g, b] tints that light. dust: 1 is clean air, 3 a hazy, redder sun. saturation, contrast, tint: [r, g, b] for the whole picture.
    grade(o) { this.look = typeof o === 'function' ? o : () => o; return this }
    camera(o) { this.lens = { tilt: 0, turn: 0, ...o }; return this }
    // Rods and balls: [x1, y1, z1, x2, y2, z2, radius, colour]
    rods(list) { this.bodies.push(list); return this }
    person({ at: [x, y], z = 0, face = 0, tall = 24, wear = '#f2ede6', legs = '#3a3038', skin = '#7a4a33', pose = 'walk', skirt = false, turban = null, stick = false, umbrella = null }) {
      const k = tall / 1.72, c = Math.cos(face * RAD), s = Math.sin(face * RAD), out = []
      const rod = (a, b, r, color) => out.push([x + (a[0] * c - a[1] * s) * k, y + (a[0] * s + a[1] * c) * k, z + a[2] * k, x + (b[0] * c - b[1] * s) * k, y + (b[0] * s + b[1] * c) * k, z + b[2] * k, r * k, color])
      const step = pose === 'walk' ? .3 : .02, drop = pose === 'sit' ? .45 : 0        // forward is +x
      if (skirt) { rod([0, 0, .95 - drop], [0, 0, .62 - drop * .5], .19, wear); rod([0, 0, .6 - drop * .5], [.03, 0, .3], .26, wear) } else {
        rod([0, .09, .9 - drop], [step, .09, .06], .075, legs); rod([0, -.09, .9 - drop], [-step, -.09, .06], .075, legs)
      }
      rod([0, 0, .98 - drop], [.02, 0, 1.34 - drop], .16, wear)
      rod([.02, .16, 1.38 - drop], [.02, -.16, 1.38 - drop], .075, wear)
      rod([.02, .22, 1.36 - drop], [-step * .8, .27, .88 - drop], .045, wear); rod([.02, -.22, 1.36 - drop], [step * .8, -.27, .88 - drop], .045, wear)
      rod([.04, 0, 1.56 - drop], [.05, 0, 1.6 - drop], .105, turban || skin)
      if (turban) rod([.03, .05, 1.66 - drop], [.03, -.05, 1.66 - drop], .13, turban)
      if (stick) rod([.32, -.3, .9], [.42, -.32, .02], .02, legs)
      if (umbrella) { rod([.1, -.1, 1.2], [.1, -.1, 2.05], .015, legs); for (let i = 0; i < 12; i++) rod([.1, -.1, 2.12], [.1 + .5 * Math.cos(i * 30 * RAD), -.1 + .5 * Math.sin(i * 30 * RAD), 1.95], .1, umbrella) }
      return this.rods(out)
    }
    bird({ at: [x, y], z = 60, face = 0, span = 10, color = '#5b5866', lift = .3 }) {
      const c = Math.cos(face * RAD), s = Math.sin(face * RAD), p = (a, b, h) => [x + (a * c - b * s) * span, y + (a * s + b * c) * span, z + h * span]
      return this.rods([[...p(-.28, 0, 0), ...p(.24, 0, .02), .07 * span, color], [...p(.05, .04, 0), ...p(-.02, .3, lift), .045 * span, color], [...p(-.02, .3, lift), ...p(-.14, .52, lift * .7), .03 * span, color],
        [...p(.05, -.04, 0), ...p(-.02, -.3, lift), .045 * span, color], [...p(-.02, -.3, lift), ...p(-.14, -.52, lift * .7), .03 * span, color]])
    }
  }

  // ------------------------------------------------ heights to pixels
  const inks = new Map(), inkCtx = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })
  const ink = c => {
    if (!inks.has(c)) {
      inkCtx.clearRect(0, 0, 1, 1); inkCtx.fillStyle = '#000'; inkCtx.fillStyle = c; inkCtx.fillRect(0, 0, 1, 1)
      inks.set(c, [...inkCtx.getImageData(0, 0, 1, 1).data.slice(0, 3)])
    }
    return inks.get(c)
  }

  const paint = (r, box) => {
    const { x0, y0, w, h } = box, res = r.res, z = new Float32Array(w * h), rgba = new Uint8Array(w * h * 4), base = ink(r.stone.color)
    for (let i = 0; i < w * h; i++) { rgba[i * 4] = base[0]; rgba[i * 4 + 1] = base[1]; rgba[i * 4 + 2] = base[2]; rgba[i * 4 + 3] = 255 * r.stone.rough }
    const smooth = new Uint8Array(w * h)    // 1 where paving joints and wear shouldn't show
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), probe = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    svg.append(probe); document.body.append(svg)
    if (r.paving) {
      const p = r.paving, half = p.gap / 2
      for (let j = 0; j < h; j++) {
       const Y = y0 + (j + .5) / res, here = p.whole.map((q, n) => [...q, n]).filter(q => Y >= q[1] && Y < q[1] + q[3])
       for (let i = 0; i < w; i++) {
        const X = x0 + (i + .5) / res, big = here.length && here.find(q => X >= q[0] && X < q[0] + q[2])
        const x = X - p.at[0], y = Y - p.at[1], k = j * w + i
        let row = Math.floor(y / p.size), sx = x + (row & 1 ? p.size * (p.shift ?? .5) : 0), col = Math.floor(sx / p.size)
        let u = sx - col * p.size, v = y - row * p.size, wide = p.size, high = p.size
        if (big) { u = X - big[0]; v = Y - big[1]; wide = big[2]; high = big[3]; row = 9000 + big[4]; col = 9000 }
        if (u < half || v < half || u > wide - half || v > high - half) z[k] = -p.depth
        else z[k] = (hash(col, row, 7) - .5) * p.depth * .5
        const f = 1 + (hash(col, row, 3) - .5) * 2 * p.vary
        for (let c = 0; c < 3; c++) rgba[k * 4 + c] = clamp(rgba[k * 4 + c] * f, 0, 255)
       }
      }
    }
    for (const job of r.jobs) {
      probe.setAttribute('d', job.path)
      const b = probe.getBBox()
      const i0 = clamp(Math.floor((b.x - x0) * res) - 1, 0, w), j0 = clamp(Math.floor((b.y - y0) * res) - 1, 0, h)
      const i1 = clamp(Math.ceil((b.x + b.width - x0) * res) + 1, 0, w), j1 = clamp(Math.ceil((b.y + b.height - y0) * res) + 1, 0, h)
      if (i1 <= i0 || j1 <= j0) continue
      const bw = i1 - i0, bh = j1 - j0, ctx = new OffscreenCanvas(bw, bh).getContext('2d', { willReadFrequently: true })
      ctx.setTransform(res, 0, 0, res, -x0 * res - i0, -y0 * res - j0)
      ctx.fill(new Path2D(job.path), job.rule || 'nonzero')
      const a = ctx.getImageData(0, 0, bw, bh).data, color = job.color && ink(job.color), H = job.height, fn = typeof H === 'function'
      for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
        const cover = a[(j * bw + i) * 4 + 3]
        if (!cover) continue
        const k = (j + j0) * w + i + i0
        if (H !== undefined && cover >= 128) {
          let v = fn ? H(x0 + (i + i0 + .5) / res, y0 + (j + j0 + .5) / res, z[k]) : H
          if (job.join === 'max') v = Math.max(v, z[k]); else if (job.join === 'min') v = Math.min(v, z[k]); else if (job.join === 'add') v += z[k]
          z[k] = v; smooth[k] = job.wear === false ? 1 : 0
        }
        if (color) { const f = cover / 255 * (job.opacity ?? 1); for (let c = 0; c < 3; c++) rgba[k * 4 + c] = mix(rgba[k * 4 + c], color[c], f) }
        else if (H !== undefined && cover >= 128 && !job.keep) for (let c = 0; c < 3; c++) rgba[k * 4 + c] = base[c]
        if (job.rough !== undefined && cover >= 128) rgba[k * 4 + 3] = 255 * job.rough
      }
    }
    svg.remove()
    const { fine, coarse, mottle } = r.stone, X = Math.round(x0 * res), Y = Math.round(y0 * res)
    if (fine || coarse || mottle) {
      const A = 1024, B = 1500, ta = tile(A, [[512, .5, 1], [256, .8, 2], [96, .6, 5]]), tb = tile(B, [[60, .5, 3], [24, .8, 4], [9, 1, 6]])
      for (let j = 0; j < h; j++) {
        const ja = (((j + Y) % A) + A) % A * A, jb = (((j + Y) % B) + B) % B * B
        for (let i = 0; i < w; i++) {
          const k = j * w + i, a = ta[ja + (((i + X) % A) + A) % A], b = tb[jb + (((i + X) % B) + B) % B]
          if (!smooth[k]) z[k] += a * fine * 2 + b * coarse
          const f = 1 + mottle * (b * 1.6 + a * .7)
          for (let c = 0; c < 3; c++) rgba[k * 4 + c] = clamp(rgba[k * 4 + c] * f, 0, 255)
        }
      }
    }
    for (let i = 0; i < z.length; i++) z[i] *= res      // from here on everything is in height samples
    return { z, rgba }
  }

  const VERT = `#version 300 es
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0, 1); }`

  const TRACE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
uniform sampler2D H, C, F, S; uniform sampler3D SKY;
uniform ivec2 MAP; uniform int LV, SPP, SEED, NF, BOUNCE; uniform vec3 VIEW, EYE, RIGHT, DOWN, INTO; uniform float ZTOP, SUNCOS, SPILL;
out vec4 color;
uint state;
uint pcg() { uint s = state; state = s * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float rnd() { return float(pcg() >> 8) / 16777216.; }
struct Hit { float t; vec3 n; vec3 a; float rough; };
float ht(ivec2 c) { return texelFetch(H, clamp(c, ivec2(0), MAP - 1), 0).r; }

vec3 slope(ivec2 c) {                       // which way flat ground leans; a jump is an edge, not a slope
  float h = ht(c);
  vec4 v = vec4(ht(c + ivec2(1, 0)), ht(c - ivec2(1, 0)), ht(c + ivec2(0, 1)), ht(c - ivec2(0, 1))) - h;
  v *= vec4(lessThan(abs(v), vec4(3.)));
  return normalize(vec3(v.y - v.x, v.w - v.z, 2.));
}
vec3 facing(ivec2 c, float h, vec3 d) {     // which way a wall looks: towards the lower ground around it
  vec2 g = vec2(0);
  for (int k = 0; k < 16; k++) {
    float a = float(k) * .3926991; vec2 q = vec2(cos(a), sin(a));
    g += q * min(max(h - ht(c + ivec2(round(q * 5.))), 0.), 12.);
  }
  vec3 n = normalize(vec3(g + 1e-5, .02 * length(g) + 1e-4));
  return dot(n, d) > 0. ? normalize(vec3(-d.xy + 1e-5, 0)) : n;
}

// Exact steps through the height map, jumping over blocks too low to matter.
bool field(vec3 o, vec3 d, float far, bool any, inout Hit hit) {
  vec2 ahead = vec2(greaterThanEqual(d.xy, vec2(0))), way = ahead * 2. - 1., inv = way / (abs(d.xy) + 1e-9), nudge = way * 2e-3;
  float t = o.z > ZTOP ? (d.z >= 0. ? 1e9 : (ZTOP - o.z) / d.z) : 0.; int lv = 2;
  for (int i = 0; i < 900; i++) {
    vec3 p = o + d * t;
    if (t > far || (p.z > ZTOP && d.z >= 0.)) return false;
    float s = float(1 << lv);
    ivec2 c = ivec2(floor((p.xy + nudge) / s)), m = MAP >> lv;
    if (c.x < 0 || c.y < 0 || c.x >= m.x || c.y >= m.y) {
      if (d.z >= 0. || any) return false;   // past the edge of the map: open, flat ground
      t = max(t, -o.z / d.z); if (t > far) return false;
      hit = Hit(t, vec3(0, 0, 1), texelFetch(C, ivec2(1), 0).rgb, 1.); return true;
    }
    float hm = texelFetch(H, c, lv).r;
    vec2 e = ((vec2(c) + ahead) * s - o.xy) * inv;
    float te = max(min(e.x, e.y), t), z1 = o.z + d.z * te;
    if (min(p.z, z1) > hm) { t = te + 1e-3; lv = min(lv + 1, LV - 1); continue; }
    if (lv > 0) { lv--; continue; }
    bool side = p.z <= hm; float at = side ? t : (hm - o.z) / d.z;
    if (at > far) return false;             // something standing on the ground is in front of it
    if (any) return true;
    vec4 a = texelFetch(C, c, 0);
    hit = Hit(at, side ? facing(c, hm, d) : slope(c), a.rgb, a.a);
    return true;
  }
  return false;
}

float rod(vec3 o, vec3 d, vec3 a, vec3 b, float r) {
  vec3 ba = b - a, oa = o - a;
  float A = dot(ba, ba), B = dot(ba, d), D = dot(ba, oa), E = dot(d, oa), G = dot(oa, oa), k = A - B * B;
  if (k > 1e-4 * A) {
    float h = A * E - D * B, c = A * G - D * D - r * r * A, q = h * h - k * c;
    if (q < 0.) return -1.;
    float t = (-h - sqrt(q)) / k, y = D + t * B;
    if (y > 0. && y < A) return t;
    vec3 oc = y <= 0. ? oa : o - b; h = dot(d, oc); q = h * h - dot(oc, oc) + r * r;
    return q > 0. ? -h - sqrt(q) : -1.;
  }
  vec3 oc = B <= 0. ? o - b : oa;           // looking straight down the rod: only its near end shows
  float h = dot(d, oc), q = h * h - dot(oc, oc) + r * r;
  return q > 0. ? -h - sqrt(q) : -1.;
}
bool bodies(vec3 o, vec3 d, inout float far, bool any, inout Hit hit) {
  bool found = false;
  for (int i = 0; i < NF; i++) {
    vec4 b = texelFetch(F, ivec2(i, 0), 0); vec3 q = o - b.xyz; float m = dot(q, d), e = dot(q, q) - b.w * b.w;
    if ((e > 0. && m > 0.) || m * m < e) continue;
    vec2 r = texelFetch(F, ivec2(i, 1), 0).xy;
    for (int j = int(r.x); j < int(r.y); j++) {
      vec4 a = texelFetch(F, ivec2(j, 2), 0); vec3 z = texelFetch(F, ivec2(j, 3), 0).xyz;
      float t = rod(o, d, a.xyz, z, a.w);
      if (t < 1e-2 || t > far) continue;
      if (any) return true;
      vec3 p = o + d * t - a.xyz, ba = z - a.xyz;
      far = t; found = true;
      hit = Hit(t, normalize(p - ba * clamp(dot(p, ba) / max(dot(ba, ba), 1e-9), 0., 1.)), texelFetch(F, ivec2(j, 4), 0).rgb, 1.);
    }
  }
  return found;
}
bool scene(vec3 o, vec3 d, inout Hit hit) {
  float far = 1e8; bool b = bodies(o, d, far, false, hit);
  return field(o, d, far, false, hit) || b;
}
bool blocked(vec3 o, vec3 d) { Hit h; float far = 1e8; return bodies(o, d, far, true, h) || field(o, d, 1e8, true, h); }

mat3 around(vec3 n) { vec3 u = normalize(abs(n.z) < .9 ? cross(n, vec3(0, 0, 1)) : cross(n, vec3(1, 0, 0))); return mat3(u, cross(n, u), n); }
vec3 cone(vec3 n, float c) { float z = 1. - rnd() * (1. - c), r = sqrt(max(0., 1. - z * z)), a = 6.2831853 * rnd(); return around(n) * vec3(r * cos(a), r * sin(a), z); }
vec3 spread(vec3 n) { float u = rnd(), r = sqrt(u), a = 6.2831853 * rnd(); return around(n) * vec3(r * cos(a), r * sin(a), sqrt(1. - u)); }
vec3 sky(vec3 d, float slice) { return texture(SKY, vec3(atan(d.y, d.x) / 6.2831853, sqrt(asin(clamp(d.z, 0., 1.)) / 1.5707963), slice)).rgb; }

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);        // row 0 is the top of the picture
  vec4 sun = texelFetch(S, ivec2(px.y, 0), 0), glow = texelFetch(S, ivec2(px.y, 1), 0); vec3 air = texelFetch(S, ivec2(px.y, 4), 0).rgb * glow.a;
  vec3 sum = vec3(0);
  for (int k = 0; k < SPP; k++) {
    state = (uint(px.x) * 1973u + uint(px.y) * 9277u + uint(SEED + k) * 26699u) | 1u; pcg(); pcg();
    vec2 q = (vec2(px) + vec2(rnd(), rnd())) * VIEW.z + VIEW.xy;
    vec3 o = EYE + RIGHT * q.x + DOWN * q.y, d = INTO, keep = vec3(1), light = vec3(0); Hit hit; bool lit = false;
    if (!scene(o, d, hit)) continue;
    for (int b = 0; b <= BOUNCE; b++) {
      vec3 p = o + d * hit.t + hit.n * 1.25, l = cone(sun.xyz, SUNCOS);
      float nl = dot(hit.n, l);
      if (lit) nl = min(nl, SPILL * sun.z);  // see spill, above
      if (glow.r > 0. && nl > 0. && !blocked(p, l)) {
        light += keep * hit.a * .3183099 * glow.rgb * nl;
        if (b == 0) lit = true;
        if (hit.rough < .95 && b == 0) {    // a polished surface also mirrors the sun, softly
          vec3 h = normalize(l - d); float a = hit.rough * hit.rough, nh = max(dot(hit.n, h), 0.), g = nh * nh * (a * a - 1.) + 1.;
          light += keep * glow.rgb * nl * .04 * a * a / (3.14159 * g * g) / 4.;
        }
      }
      if (b == BOUNCE) break;
      keep *= hit.a; o = p; d = spread(hit.n);
      if (!scene(o, d, hit)) { light += keep * sky(d, sun.w) * air; break; }
    }
    sum += light;
  }
  color = vec4(sum, float(SPP));
}`

  const DEVELOP = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D A, S; uniform int ROWS;
out vec4 color;
void main() {
  ivec2 px = ivec2(gl_FragCoord.x, float(ROWS) - gl_FragCoord.y);
  vec4 a = texelFetch(A, px, 0), look = texelFetch(S, ivec2(px.y, 2), 0), tint = texelFetch(S, ivec2(px.y, 3), 0);
  vec3 x = max(a.rgb / max(a.a, 1.) * look.x * tint.rgb, 0.);
  float g = dot(x, vec3(.2126, .7152, .0722));
  x = max(mix(vec3(g), x, look.y), 0.);
  x = .18 * pow(x / .18, vec3(look.z));                 // contrast, around mid grey
  float top = max(x.r, max(x.g, x.b)), t = top < .6 ? top : .6 + .4 * (1. - exp(-(top - .6) / .4));
  x *= t / max(top, 1e-5);                              // roll the brightest part off without changing its colour much
  x = mix(x, vec3(t), smoothstep(.8, 1.6, top) * .35);
  x = mix(12.92 * x, 1.055 * pow(max(x, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, x));
  float n = fract(sin(dot(vec2(px), vec2(12.9898, 78.233))) * 43758.5453);
  color = vec4(x + (n - .5) / 255., 1);
}`

  const program = (gl, fs) => {
    const p = gl.createProgram()
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s))
      gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader: ' + gl.getProgramInfoLog(p))
    return p
  }

  // Take the photograph. state is updated as it goes, so relief.py can follow along.
  const shoot = async (r, { scale = 2, samples = 64, type = 'image/jpeg', quality = .92, raw = false }, state) => {
    const view = r.view || [0, 0, r.w, r.h], cols = Math.round(view[2] * scale), rows = Math.round(view[3] * scale)
    const canvas = new OffscreenCanvas(cols, rows), gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })
    if (!gl) throw new Error('This browser has no WebGL 2')
    for (const e of ['EXT_color_buffer_float', 'EXT_float_blend']) if (!gl.getExtension(e)) throw new Error(`This graphics card has no ${e}`)
    const most = gl.getParameter(gl.MAX_TEXTURE_SIZE)
    if (cols > most || rows > most) throw new Error(`The picture is too big: ${cols} x ${rows}, and the limit is ${most}`)

    const area = r.lens ? [0, 0, r.w, r.h] : view, LV = 8, block = 1 << (LV - 1), m = r.margin
    const x0 = area[0] - m, y0 = area[1] - m
    let w, h
    for (;;) {
      w = Math.ceil((area[2] + 2 * m) * r.res / block) * block; h = Math.ceil((area[3] + 2 * m) * r.res / block) * block
      if (w <= most && h <= most) break
      r.res *= .9                           // too fine for this card: use fewer height samples
    }
    state.step = 'painting heights'; await new Promise(f => setTimeout(f))
    const { z, rgba } = paint(r, { x0, y0, w, h })

    const texture = (unit, internal, tw, th, format, kind, data, levels = 1) => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texStorage2D(gl.TEXTURE_2D, levels, internal, tw, th)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.NEAREST_MIPMAP_NEAREST : gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      if (data) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, tw, th, format, kind, data)
      return t
    }
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    texture(0, gl.R32F, w, h, gl.RED, gl.FLOAT, z, LV)
    let top = -Infinity, prev = z, pw = w, ph = h
    for (let l = 1; l < LV; l++) {          // each level keeps the highest of four
      const nw = pw >> 1, nh = ph >> 1, next = new Float32Array(nw * nh)
      for (let j = 0; j < nh; j++) for (let i = 0; i < nw; i++) { const k = (j * 2) * pw + i * 2; next[j * nw + i] = Math.max(prev[k], prev[k + 1], prev[k + pw], prev[k + pw + 1]) }
      gl.texSubImage2D(gl.TEXTURE_2D, l, 0, 0, nw, nh, gl.RED, gl.FLOAT, next); prev = next; pw = nw; ph = nh
    }
    for (const v of prev) top = Math.max(top, v)
    texture(1, gl.SRGB8_ALPHA8, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rgba)

    // Rods, grouped into bodies with a ball around each so most rays can skip them.
    const rods = r.bodies.flat(), wide = Math.max(1, r.bodies.length, rods.length), bodyData = new Float32Array(wide * 5 * 4), lin = v => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)
    let high = top, first = 0
    r.bodies.forEach((list, i) => {
      const pts = list.flatMap(q => [[q[0], q[1], q[2], q[6]], [q[3], q[4], q[5], q[6]]]), mid = [0, 1, 2].map(a => (Math.min(...pts.map(p => p[a])) + Math.max(...pts.map(p => p[a]))) / 2)
      const rad = Math.max(...pts.map(p => Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]) + p[3]))
      bodyData.set([(mid[0] - x0) * r.res, (mid[1] - y0) * r.res, mid[2] * r.res, rad * r.res], i * 4)
      bodyData.set([first, first + list.length, 0, 0], (wide + i) * 4); first += list.length; high = Math.max(high, (mid[2] + rad) * r.res)
    })
    rods.forEach((q, i) => {
      bodyData.set([(q[0] - x0) * r.res, (q[1] - y0) * r.res, q[2] * r.res, q[6] * r.res], (wide * 2 + i) * 4)
      bodyData.set([(q[3] - x0) * r.res, (q[4] - y0) * r.res, q[5] * r.res, 0], (wide * 3 + i) * 4)
      bodyData.set([...ink(q[7] || '#888').map(v => lin(v / 255)), 1], (wide * 4 + i) * 4)
    })
    texture(2, gl.RGBA32F, wide, 5, gl.RGBA, gl.FLOAT, bodyData)

    // Light for every row of the picture. Rows can have different times of day.
    state.step = 'working out the sky'; await new Promise(f => setTimeout(f))
    const vec = l => { const a = l.altitude * RAD, b = l.azimuth * RAD; return [Math.sin(b) * Math.cos(a), -Math.cos(b) * Math.cos(a), Math.sin(a)] }
    const lights = Array.from({ length: rows }, (_, j) => r.light(view[1] + (j + .5) / scale)), looks = Array.from({ length: rows }, (_, j) => ({ bright: .78, fill: 1, saturation: 1, contrast: 1, dust: 1.6, tint: [1, 1, 1], sky: [1, 1, 1], ...r.look(view[1] + (j + .5) / scale) }))
    const key = l => l.hour ?? l.altitude, ks = lights.map(key), lo = Math.min(...ks), hi = Math.max(...ks)
    const slices = hi - lo < 1e-6 ? 1 : clamp(Math.ceil((hi - lo) * 6), 8, 72), SW = 48, SH = 20, skyData = new Float32Array(SW * SH * slices * 4), suns = []
    const whole = (light, dust) => {        // light landing on flat ground, for exposure and white balance
      const s = vec(light), direct = through(0, s[2], dust).map((v, c) => v * SUNLIGHT[c]), dome = [0, 0, 0]
      for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) {
        const el = (j + .5) / 6 * Math.PI / 2, az = (i + .5) / 8 * 2 * Math.PI, c = skyLight([Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)], s, dust)
        for (let k = 0; k < 3; k++) dome[k] += c[k] * Math.sin(el) * Math.cos(el) * (Math.PI / 12) * (Math.PI / 4)
      }
      return { s, direct, dome }
    }
    const noon = whole({ altitude: 62, azimuth: 0 }, 1.6), white = sum3(c => 1 / (noon.direct[c] * noon.s[2] + noon.dome[c]))
    for (let k = 0; k < slices; k++) {
      const want = lo + (hi - lo) * (slices === 1 ? 0 : k / (slices - 1))
      let j = 0; for (let i = 1; i < rows; i++) if (Math.abs(ks[i] - want) < Math.abs(ks[j] - want)) j = i
      const dust = looks[j].dust, got = whole(lights[j], dust); suns.push(got)
      for (let b = 0; b < SH; b++) for (let a = 0; a < SW; a++) {
        const v = (b + .5) / SH, el = v * v * Math.PI / 2, az = (a + .5) / SW * 2 * Math.PI, c = skyLight([Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)], got.s, dust)
        skyData.set([c[0] * white[0], c[1] * white[1], c[2] * white[2], 1], ((k * SH + b) * SW + a) * 4)
      }
    }
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_3D, gl.createTexture())
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA16F, SW, SH, slices, 0, gl.RGBA, gl.FLOAT, skyData)
    for (const [k, v] of [['TEXTURE_MIN_FILTER', 'LINEAR'], ['TEXTURE_MAG_FILTER', 'LINEAR'], ['TEXTURE_WRAP_S', 'REPEAT'], ['TEXTURE_WRAP_T', 'CLAMP_TO_EDGE'], ['TEXTURE_WRAP_R', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_3D, gl[k], gl[v])
    const table = new Float32Array(rows * 5 * 4), stone = ink(r.stone.color).map(v => lin(v / 255))
    for (let j = 0; j < rows; j++) {
      const f = slices === 1 ? 0 : (ks[j] - lo) / (hi - lo) * (slices - 1), a = Math.floor(f), b = Math.min(slices - 1, a + 1), t = f - a, s = vec(lights[j]), look = looks[j]
      const direct = sum3(c => mix(suns[a].direct[c], suns[b].direct[c], t) * white[c]), dome = sum3(c => mix(suns[a].dome[c], suns[b].dome[c], t) * white[c])
      const lit = sum3(c => stone[c] / Math.PI * (Math.max(0, s[2]) * direct[c] + look.fill * look.sky[c] * dome[c])), bright = .2126 * lit[0] + .7152 * lit[1] + .0722 * lit[2]
      table.set([...s, (f + .5) / slices], j * 4)
      table.set([...(s[2] > 0 ? direct : [0, 0, 0]), look.fill], (rows + j) * 4)
      table.set([look.exposure ?? look.bright / Math.max(bright, 1e-7), look.saturation, look.contrast, 0], (rows * 2 + j) * 4)
      table.set([...look.tint, 1], (rows * 3 + j) * 4)
      table.set([...look.sky, 1], (rows * 4 + j) * 4)
    }
    texture(3, gl.RGBA32F, rows, 5, gl.RGBA, gl.FLOAT, table)

    const sheet = texture(5, gl.RGBA32F, cols, rows), fbo = gl.createFramebuffer(), trace = program(gl, TRACE), U = n => gl.getUniformLocation(trace, n)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sheet, 0)
    gl.viewport(0, 0, cols, rows); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.useProgram(trace); gl.bindVertexArray(gl.createVertexArray())
    ;[['H', 0], ['C', 1], ['F', 2], ['S', 3], ['SKY', 4]].forEach(([n, u]) => gl.uniform1i(U(n), u))
    gl.uniform2i(U('MAP'), w, h); gl.uniform1i(U('LV'), LV); gl.uniform1i(U('NF'), r.bodies.length); gl.uniform1i(U('BOUNCE'), r.bounces); gl.uniform1f(U('SPILL'), r.spill)
    gl.uniform1f(U('ZTOP'), top + .01); gl.uniform1f(U('SUNCOS'), Math.cos((r.sunSize ?? .2665) * RAD))
    const lens = r.lens
    if (!lens) {
      gl.uniform3f(U('VIEW'), (view[0] - x0) * r.res, (view[1] - y0) * r.res, r.res / scale)
      gl.uniform3f(U('EYE'), 0, 0, high + 9); gl.uniform3f(U('RIGHT'), 1, 0, 0); gl.uniform3f(U('DOWN'), 0, 1, 0); gl.uniform3f(U('INTO'), 0, 0, -1)
    } else {                                // from far away, leaning back by tilt and walking round by turn
      const a = lens.tilt * RAD, b = lens.turn * RAD, zoom = lens.zoom || 1, [cx, cy, cz = 0] = lens.at || [r.w / 2, r.h / 2]
      const right = [Math.cos(b), Math.sin(b), 0], down = [-Math.sin(b) * Math.cos(a), Math.cos(b) * Math.cos(a), -Math.sin(a)], into = [-Math.sin(b) * Math.sin(a), Math.cos(b) * Math.sin(a), Math.cos(a)].map((v, i) => i === 2 ? -v : -v)
      const eye = [(cx - x0) * r.res, (cy - y0) * r.res, cz * r.res].map((v, i) => v - into[i] * (high * 2 + (w + h) * 1.2))
      gl.uniform3f(U('VIEW'), -cols / 2 * r.res / scale / zoom, -rows / 2 * r.res / scale / zoom, r.res / scale / zoom)
      gl.uniform3f(U('EYE'), ...eye); gl.uniform3f(U('RIGHT'), ...right); gl.uniform3f(U('DOWN'), ...down); gl.uniform3f(U('INTO'), ...into)
    }
    gl.enable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
    const TILE = 256, tiles = []
    for (let y = 0; y < rows; y += TILE) for (let x = 0; x < cols; x += TILE) tiles.push([x, y])
    const done = async () => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (;;) { const s = gl.clientWaitSync(f, 0, 0); if (s !== gl.TIMEOUT_EXPIRED) break; await new Promise(q => setTimeout(q, 1)) } gl.deleteSync(f) }
    state.step = 'tracing light'
    let spp = 2, count = 0
    for (const [x, y] of tiles) {
      gl.scissor(x, y, TILE, TILE)
      for (let k = 0; k < samples;) {       // short bursts, so the graphics card never seems to hang
        const now = Math.min(spp, samples - k), t0 = performance.now()
        gl.uniform1i(U('SPP'), now); gl.uniform1i(U('SEED'), k); gl.drawArrays(gl.TRIANGLES, 0, 3); await done()
        const ms = performance.now() - t0; k += now
        spp = clamp(Math.round(spp * clamp(120 / Math.max(ms, 1), .5, 2)), 1, 32)
      }
      state.done = ++count / tiles.length
    }
    if (gl.isContextLost()) throw new Error('The graphics card gave up. Try fewer --samples or a smaller --scale')
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST)
    if (raw) {                              // for tests: light per pixel, before any grading
      const out = new Float32Array(cols * rows * 4); gl.readPixels(0, 0, cols, rows, gl.RGBA, gl.FLOAT, out)
      return { cols, rows, values: Array.from({ length: cols * rows }, (_, i) => [0, 1, 2].map(c => +(out[i * 4 + c] / out[i * 4 + 3]).toPrecision(5))) }
    }
    const dev = program(gl, DEVELOP); gl.useProgram(dev); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cols, rows)
    gl.uniform1i(gl.getUniformLocation(dev, 'A'), 5); gl.uniform1i(gl.getUniformLocation(dev, 'S'), 3); gl.uniform1i(gl.getUniformLocation(dev, 'ROWS'), rows)
    gl.drawArrays(gl.TRIANGLES, 0, 3); await done()
    const blob = await canvas.convertToBlob({ type, quality }), bytes = new Uint8Array(await blob.arrayBuffer())
    let text = ''; for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
    const error = gl.getError(); if (error) throw new Error('WebGL error ' + error)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return { cols, rows, data: btoa(text) }
  }

  const start = (source, options) => {
    const state = window.reliefState = { step: 'reading the scene', done: 0 }
    ;(async () => {
      const r = new Relief(options)
      await new Function('r', 'draw', `return (async () => { ${source}\n })()`)(r, draw)
      if (options.view) r.view = options.view
      state.result = await shoot(r, options, state)
    })().catch(e => { state.error = String(e && e.message || e) })
  }
  return { start, Relief, skyLight, through }
}
