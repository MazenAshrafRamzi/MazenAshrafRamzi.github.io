// NIDAVELLIR: the tools as hammered iron. One small WebGL2 canvas behind the words draws a plate under each one: planishing
// marks, chamfered edges, rivets, and heat that spreads from where the hammer lands and cools like real iron. The names stay
// ordinary text on top. You hold the hammer while the mouse is over the rack; left alone, the dwarves keep working.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const hoard = $(".hoard"), items = $$(".trove button", hoard), reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = matchMedia("(hover: hover) and (pointer: fine)").matches, G = window.gsap, BLEED = 80, MAR = 46, DENTS = 5;
const clamp01 = v => Math.min(1, Math.max(0, v)), rnd = (a, b) => a + Math.random() * (b - a);
// the forge proves the work: striking a tool names the deeds made with it (data-in in the page, taken from the deeds' own facts)
const proof = $(".proof"), deeds = window.PROJECTS || []; let struck = null, resting = 0;
const rest = () => { if (proof.matches(":hover, :focus-within")) resting = setTimeout(rest, 2000); else { proof.classList.remove("on"); struck = null; } };   // it covers the lowest row: step aside when nobody is using it
const links = () => $$("a, button", proof);
hoard.addEventListener("keydown", e => { if (e.key === "Tab" && !e.shiftKey && e.target === struck && links().length) { e.preventDefault(); links()[0].focus(); } });   // Tab goes from the struck tool to its answer, and back
proof.addEventListener("keydown", e => { if (e.key !== "Tab" || !struck) return; const l = links(), i = l.indexOf(e.target) + (e.shiftKey ? -1 : 1); if (i >= 0 && i < l.length) return;
  const to = i < 0 ? struck : items[items.indexOf(struck) + 1]; struck = null; if (to) { e.preventDefault(); to.focus(); } });
function prove(el) {
  const made = (el.dataset.in || "").split(" ").filter(Boolean); proof.classList.add("on"); struck = el; clearTimeout(resting); resting = setTimeout(rest, 8000); if (proof.dataset.of === el.textContent) return;
  proof.dataset.of = el.textContent; proof.innerHTML = !made.length ? `<span><b></b> is in my kit, but no deed here shows it</span><a href="blackwing/#send">Ask me about it</a>` : `<span>Forged with <b></b></span>` + made.map((id, i) => { const p = deeds.find(d => d.id === id), s = `style="--i:${i}"`;
    return id === "site" ? `<i ${s}>this very page</i>` : id === "raven" ? `<a ${s} href="blackwing/#send">this page's contact form</a>` : id === "motahida" ? `<a ${s} href="blackwing/#memory">Al Motahida Education</a>` : `<button type="button" ${s} data-details="${id}">${p.title.split(":")[0].replace(/ \(.*/, "")}</button>`; }).join("");
  $("b", proof).textContent = el.textContent;
}
hoard.addEventListener("click", e => { const b = e.target.closest("button"); if (b && !document.documentElement.classList.contains("iron-on")) prove(b); });   // before the plates are lit, or without WebGL2, a plain click still gets its answer

// the forge is lit as soon as the well is ready (or when you get close first), so its shaders never compile under your scroll
let begun = false; const begin = () => { if (!begun) { begun = true; near.disconnect(); build(); } };
const near = new IntersectionObserver(es => { if (es[0].isIntersecting) begin(); }, { rootMargin: "900px 0px" });
near.observe(hoard); window.__bwWell ? begin() : addEventListener("bw:well", begin, { once: true });

const HEAD = `#version 300 es
precision highp float;`;
const PLATE_VS = `${HEAD}
uniform vec4 uRect; uniform vec2 uView; out vec2 p;
void main(){ vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; p = c * (uRect.zw + ${MAR}.); vec2 s = (uRect.xy + p) / uView * 2. - 1.; gl_Position = vec4(s.x, -s.y, 0, 1); }`;
const PLATE_FS = `${HEAD}
in vec2 p; out vec4 o;
uniform vec4 uRect, uSpot[${DENTS}]; uniform vec3 uHand, uFlash; uniform float uHeat, uSeed;
float hash(vec2 q){ q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
vec2 hash2(vec2 q){ return vec2(hash(q), hash(q + 19.7)); }
float ns(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fb(vec2 q){ return .5 * ns(q) + .28 * ns(q * 2.1 + 3.) + .15 * ns(q * 4.3 + 7.) + .07 * ns(q * 8.7); }
float edge(vec2 q){ vec2 b = uRect.zw, a = abs(q) - b; float d = length(max(a, 0.)) + min(max(a.x, a.y), 0.); d = max(d, (abs(q.x) + abs(q.y) - b.x - b.y + 11.) * .7071); return d + (ns(q * .06 + uSeed) - .5) * 4.5 + (ns(q * .21 + uSeed) - .5) * 1.6; }
vec3 body(float t){ return vec3(pow(smoothstep(.04, .60, t), 1.75) * 1.1, pow(smoothstep(.14, 1.25, t), 1.35) * .90, smoothstep(.80, 1.7, t) * .55); }
float ggx(vec3 n, vec3 l, float r){ vec3 h = normalize(l + vec3(0, 0, 1)); float a = r * r, k = max(dot(n, h), 0.); k = k * k * (a * a - 1.) + 1.; return a * a / (3.1416 * k * k) * max(dot(n, l), 0.); }
void main(){
  float d = edge(p); vec2 q = p + uSeed * 91.;
  float heat = uHeat; vec2 g = vec2(0);
  for (int i = 0; i < ${DENTS}; i++) { vec4 s = uSpot[i]; if (s.w <= 0.) continue; vec2 v = p - s.xy; float r = length(v), k = r / 15.;
    heat += s.z * exp(-r * r / (s.w * s.w)); g -= v / 15. * 1.15 * smoothstep(1., .72, k); g += v / 15. * .7 * smoothstep(1.32, 1.12, k) * smoothstep(.92, 1.08, k); }
  vec3 glow = body(heat * .9) * vec3(1., .72, .5) * exp(-max(d, 0.) / 13.) * .62 * clamp(heat, 0., 1.) * smoothstep(46., 14., d);
  if (d > 0.) {                                          // around the plate: its shadow, and the light it throws when hot
    float fade = smoothstep(${MAR}., 14., d), sh = .62 * exp(-max(edge(p - vec2(0, 5)), 0.) / 7.) * fade;
    o = vec4(glow, sh); return; }
  vec2 e = vec2(1.2, 0), gr = vec2(edge(p + e.xy) - d, edge(p + e.yx) - d) / 1.2; float bev = 1. - clamp(-d / 8., 0., 1.);
  g += gr * bev * 1.5;
  vec2 cell = floor(q / 27.), best = vec2(0); float m = 1e9; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec2 c = cell + vec2(x, y); vec2 v = q - (c + .15 + .7 * hash2(c)) * 27.; float l = dot(v, v); if (l < m) { m = l; best = v; } }
  g -= best * .019;                                       // each hammer mark is a shallow dish
  g += (vec2(fb(q * .16 + 1.), fb(q * .16 + 40.)) - .5) * .30 + (vec2(ns(q * .8), ns(q * .8 + 9.)) - .5) * .10;
  vec2 rv = vec2(abs(p.x) - uRect.z + 13., p.y); float rr = length(rv), dome = smoothstep(5.2, 4.4, rr); g = mix(g, vec2(rv.x * sign(p.x), rv.y) / 5. * 1.3, dome); float groove = smoothstep(7.4, 5.6, rr) * (1. - dome);
  vec3 n = normalize(vec3(g, 1.)); float f = fb(q * .045), scale = smoothstep(.46, .66, fb(q * .09 + 20.));
  vec3 iron = mix(vec3(.105, .102, .112), vec3(.17, .165, .17), f); iron = mix(iron, vec3(.15, .075, .045), scale * .55); float ro = mix(.36, .58, scale);
  vec3 c = iron * (.42 + .5 * max(dot(n, normalize(vec3(-.4, -.75, .6))), 0.) * vec3(1.05, .86, .74));
  c += ggx(n, normalize(vec3(-.45, -.75, .5)), ro) * vec3(1., .72, .52) * .17 + ggx(n, normalize(vec3(.35, .85, .32)), ro) * vec3(1., .38, .12) * .13 * smoothstep(-.2, 1., p.y / uRect.w) + ggx(n, normalize(vec3(.8, -.5, .4)), ro) * vec3(.5, .6, .9) * .12;
  vec3 hv = vec3(uHand.xy - p, 38.); float hd = dot(hv, hv); c += (iron * 1.6 * max(dot(n, normalize(hv)), 0.) + ggx(n, normalize(hv), ro) * .5) * vec3(1., .58, .26) * uHand.z / (1. + hd / 5200.);
  vec3 fv = vec3(uFlash.xy - p, 30.); float fd = dot(fv, fv); c += (iron * 3. * max(dot(n, normalize(fv)), 0.) + ggx(n, normalize(fv), ro)) * vec3(1., .74, .42) * uFlash.z / (1. + fd / 7000.);
  c *= (1. - .72 * groove) * mix(.35, 1., smoothstep(0., -2.2, d));
  float t = heat * (1. - .30 * bev * step(heat, 1.)) - scale * .035 * smoothstep(1.1, .3, heat) - (f - .4) * .05; t *= 1. - .25 * groove;   // edges and scale cool first
  vec3 em = body(t); c = c * (1. - .75 * clamp(t, 0., 1.)) + em * (.80 + .34 * dot(n, normalize(vec3(-.3, -.6, .7))) - .10);
  o = vec4(c / (1. + .22 * max(max(c.r, c.g), c.b)) * 1.12, 1.) * smoothstep(.0, -1.1, d) + vec4(glow, .55) * (1. - smoothstep(.0, -1.1, d)); }`;
const SPARK_VS = `${HEAD}
layout(location = 0) in vec4 a; uniform vec2 uView; out vec2 v; void main(){ v = a.zw; vec2 s = a.xy / uView * 2. - 1.; gl_Position = vec4(s.x, -s.y, 0, 1); }`;
const SPARK_FS = `${HEAD}
in vec2 v; out vec4 o; void main(){ float k = (1. - v.x * v.x) * smoothstep(0., .35, v.y); o = vec4(mix(vec3(1., .30, .05), vec3(1., .90, .62), smoothstep(.35, .95, v.y)) * k, 0.); }`;

async function build() {
  const still = async () => { await window.blackwing?.still?.(); }; await still();
  const cv = document.createElement("canvas"); cv.className = "iron"; cv.setAttribute("aria-hidden", "true");
  const gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return;   // without WebGL2 the plates are plain CSS
  const prog = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); } gl.linkProgram(p); return p; };
  const done = p => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn("Forge:", gl.getProgramInfoLog(p)); return null; } return new Proxy({ p }, { get: (o, k) => k in o ? o[k] : o[k] = gl.getUniformLocation(p, k) }); };
  const made = [prog(PLATE_VS, PLATE_FS), prog(SPARK_VS, SPARK_FS)], par = gl.getExtension("KHR_parallel_shader_compile");
  while (par && !gl.isContextLost() && !made.every(p => gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR))) await new Promise(r => setTimeout(r, 50));   // asking for the link status any earlier would block the page
  await still(); const [plate, spark] = made.map(done); if (!plate || !spark) return;
  hoard.prepend(cv); document.documentElement.classList.add("iron-on");
  cv.addEventListener("webglcontextlost", e => { e.preventDefault(); cv.remove(); hammer?.remove(); document.documentElement.classList.remove("iron-on"); live = false; });
  const buf = gl.createBuffer(), vao = gl.createVertexArray(), none = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const plates = items.map((el, i) => ({ el, i, h: 0, to: 0, y: 0, vy: 0, hits: 0, lit: false, seed: (i * .618) % 1 + .1, spots: Array.from({ length: DENTS }, () => [0, 0, 0, 0]), n: 0, x: 0, cy: 0, w: 0, hh: 0 }));
  const sparks = []; let W = 0, H = 0, live = false, raf = 0, last = 0, hand = null, handK = 0, flash = [0, 0, 0], opened = false;
  const spotData = new Float32Array(DENTS * 4);

  function fit() {
    const r = hoard.getBoundingClientRect(); W = r.width + BLEED * 2; H = r.height + BLEED * 2;
    const dpr = Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.5 : 1.75); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + "px"; cv.style.height = H + "px";
    for (const p of plates) { p.el.style.transform = ""; const b = p.el.getBoundingClientRect(); p.x = b.left - r.left + BLEED + b.width / 2; p.cy = b.top - r.top + BLEED + b.height / 2; p.w = b.width / 2; p.hh = b.height / 2; }
    draw(!opened);   // the first time every plate is drawn, off screen, so the first real frame has nothing left to prepare
  }
  function draw(all) {
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(plate.p); gl.bindVertexArray(none); gl.uniform2f(plate.uView, W, H);
    const top = -cv.getBoundingClientRect().top;
    for (const p of plates) { if (!all && (p.cy + 90 < top || p.cy - 90 > top + innerHeight)) continue;
      gl.uniform4f(plate.uRect, p.x, p.cy + p.y, p.w, p.hh); gl.uniform1f(plate.uHeat, p.h); gl.uniform1f(plate.uSeed, p.seed); spotData.set(p.spots.flat()); gl.uniform4fv(plate["uSpot[0]"], spotData);
      gl.uniform3f(plate.uHand, hand ? hand[0] - p.x : 0, hand ? hand[1] - p.cy : 0, handK); gl.uniform3f(plate.uFlash, flash[0] - p.x, flash[1] - p.cy, flash[2]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    if (sparks.length) { const a = new Float32Array(sparks.length * 24); let k = 0;
      for (const s of sparks) { const v = Math.hypot(s.vx, s.vy) || 1, L = Math.min(26, v * .035) + 2, ux = s.vx / v, uy = s.vy / v, w = s.w, l = 1 - s.age / s.life, x0 = s.x - ux * L, y0 = s.y - uy * L, nx = -uy * w, ny = ux * w;
        for (const [x, y, u] of [[x0 - nx, y0 - ny, -1], [x0 + nx, y0 + ny, 1], [s.x - nx, s.y - ny, -1], [s.x - nx, s.y - ny, -1], [x0 + nx, y0 + ny, 1], [s.x + nx, s.y + ny, 1]]) { a[k++] = x; a[k++] = y; a[k++] = u; a[k++] = l; } }
      gl.useProgram(spark.p); gl.uniform2f(spark.uView, W, H); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STREAM_DRAW); gl.drawArrays(gl.TRIANGLES, 0, sparks.length * 6); }
  }
  const dist = (p, x, y) => Math.hypot(Math.max(0, Math.abs(x - p.x) - p.w), Math.max(0, Math.abs(y - p.cy) - p.hh));
  function tick(now) {
    raf = 0; if (!live) return; if (document.hidden || window.blackwing?.isPaused?.()) { last = 0; raf = requestAnimationFrame(tick); return; }
    const dt = Math.min(.04, (now - (last || now)) / 1000); last = now; let busy = !!hand || sparks.length > 0 || swinging;
    handK += ((hand ? 1 : 0) - handK) * (1 - Math.exp(-dt * 8)); flash[2] *= Math.exp(-dt * 9);
    for (const p of plates) {
      p.to = hand ? .46 * clamp01(1 - dist(p, hand[0], hand[1]) / 150) ** 1.5 : 0;
      p.h = p.h < p.to ? p.h + (p.to - p.h) * (1 - Math.exp(-dt * 6)) : p.to + (p.h - p.to) * Math.exp(-dt / 2.4);
      for (const s of p.spots) if (s[3] > 0) { s[2] *= Math.exp(-dt / 1.1); if (s[2] > .01) { s[3] = Math.min(60, s[3] + dt * 26); busy = true; } else s[2] = 0; }     // heat spreads out as it fades; the dent stays
      p.vy += (-p.y * 620 - p.vy * 22) * dt; p.y += p.vy * dt; if (Math.abs(p.y) + Math.abs(p.vy) * .02 < .03) p.y = p.vy = 0; p.el.style.transform = p.y ? `translateY(${p.y.toFixed(2)}px)` : "";
      let mid = p.h; for (const s of p.spots) if (s[2] > 0) mid += s[2] * Math.exp(-(s[0] * s[0] + s[1] * s[1]) / (s[3] * s[3])) * .8;
      const lit = mid > (p.lit ? .54 : .56); if (lit !== p.lit) p.el.classList.toggle("hot", p.lit = lit);                        // on bright metal the name turns dark, like a stamp
      if (p.h > .006 || p.y) busy = true; else p.h = 0;
    }
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.age += dt; if (s.age > s.life) { sparks.splice(i, 1); continue; } s.vy += 1150 * dt; s.vx *= 1 - .9 * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
    draw(); if (busy || flash[2] > .01 || handK > .01) raf = requestAnimationFrame(tick); else last = 0;
  }
  const wake = () => { if (live) raf ||= requestAnimationFrame(tick); };
  addEventListener("scroll", wake, { passive: true });   // draw() skips plates out of view: at rest, or with reduced motion, nothing else would bring them in

  // the dwarves on the ridge strike with you: they hurry to their next blow (sledge at 1280 ms, hand hammer at 2560 ms of the 3200)
  let calm = 0;
  function hurry() {
    const all = $(".smithy")?.getAnimations({ subtree: true }) || []; if (!all.length) return;
    const t = all[0].currentTime % 3200, left = (t < 1280 ? 1280 : t < 2560 ? 2560 : 4480) - t, pace = v => all.forEach(a => { a.playbackRate = v; });
    pace(Math.max(1, left / 200)); clearTimeout(calm); calm = setTimeout(pace, 200, 1);
  }

  // one blow: the plate jumps, the iron under it goes white, light and sparks fly, the plates beside it warm up
  function blow(x, y, mine) {
    const p = plates.reduce((a, b) => dist(b, x, y) < dist(a, x, y) ? b : a), on = dist(p, x, y) < 8;
    flash = [x, y, on ? 1.5 : .5];
    if (on) {
      const s = p.spots[p.n++ % DENTS]; s[0] = Math.max(-p.w + 24, Math.min(p.w - 24, x - p.x)); s[1] = Math.max(-p.hh + 12, Math.min(p.hh - 12, y - p.cy)); s[2] = 1.15; s[3] = 20;
      p.h = Math.min(1, p.h + .5); p.vy = 210; for (const o of plates) if (o !== p) { const k = clamp01(1 - dist(o, x, y) / 130); o.h = Math.min(1, o.h + .22 * k * k); o.vy += 60 * k * k; }
      if (mine) { prove(p.el); hurry(); }
      if (mine && ++p.hits === 3) { p.el.classList.add("inlaid"); p.h = 1; const rack = p.el.closest(".trove"); if ($$("button", rack).every(l => l.classList.contains("inlaid"))) rack.classList.add("done"); }
    }
    for (let i = 0, n = on ? (mine && p.hits === 3 ? 70 : 34) : 8; i < n; i++) { const a = rnd(-Math.PI * 1.02, .02), v = rnd(120, on ? 760 : 320); sparks.push({ x: x + rnd(-6, 6), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .8, w: rnd(.6, 1.7), life: rnd(.25, .95), age: 0 }); }
    wake();
  }

  // the hammer: face of the head at the strike point, swinging from the pommel
  let hammer = null, swinging = false; const pos = { x: 0, y: 0, r: 30 };
  if (G && !reduce) { hammer = document.createElement("img"); hammer.src = "blackwing/hammer.webp"; hammer.alt = ""; hammer.className = "dwarf-hammer"; hammer.setAttribute("aria-hidden", "true"); hoard.append(hammer); }
  const place = () => { hammer.style.transform = `translate(${(pos.x - BLEED).toFixed(1)}px,${(pos.y - BLEED).toFixed(1)}px) rotate(${pos.r.toFixed(2)}deg)`; };
  function swing(x, y, mine) {
    if (!hammer) return blow(x, y, mine);
    swinging = true; pos.x = x; pos.y = y; G.killTweensOf(pos); wake();
    G.timeline({ onUpdate: place }).to(pos, { r: 40, duration: mine ? .05 : .2, ease: "power2.out" }).to(pos, { r: 0, duration: .085, ease: "power3.in" }).call(() => blow(x, y, mine)).to(pos, { r: 11, duration: .09, ease: "power2.out" }).to(pos, { r: 30, duration: .32, ease: "power2.inOut", onComplete: () => { swinging = false; } });
  }
  const local = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let lastHand = -1e9;
  if (fine) {
    hoard.addEventListener("pointermove", e => { hand = local(e); lastHand = performance.now(); if (hammer) { if (!hammer.classList.contains("mine")) { G.killTweensOf(pos); swinging = false; hammer.classList.add("mine", "up"); pos.r = 30; } pos.x = hand[0]; pos.y = hand[1]; place(); } wake(); }, { passive: true });
    hoard.addEventListener("pointerleave", () => { hand = null; lastHand = performance.now(); hammer?.classList.remove("mine", "up"); wake(); });
  }
  hoard.addEventListener("pointerdown", e => { if (e.button) return; if (e.pointerType !== "touch") { swing(...local(e), true); return; } }, { passive: true });
  hoard.addEventListener("click", e => {
    if (!e.detail) { const p = plates.find(p => p.el === e.target); if (p) { lastHand = performance.now(); swing(p.x, p.cy, true); hammer?.classList.add("up"); } return; }   // Enter or Space
    if (fine) return; lastHand = performance.now(); hammer?.classList.add("up"); swing(...local(e), true); });   // touch: a tap, never a scroll

  // the dwarves: three blows along one plate, then on to another
  let turn = 0;
  function dwarves() {
    const my = ++turn; if (!hammer) return;
    const next = () => {
      if (my !== turn || !live) return;
      if (hand || document.hidden || window.blackwing?.isPaused?.() || performance.now() - lastHand < 2600) { G.delayedCall(.6, next); return; }
      const top = -cv.getBoundingClientRect().top, seen = plates.filter(p => p.cy > top + 130 && p.cy < top + innerHeight - 60); if (!seen.length) { G.delayedCall(.6, next); return; }
      const p = seen[(Math.random() * seen.length) | 0], at = k => [p.x + (k - 1) * p.w * .42, p.cy + rnd(-4, 4)], a = at(0); hammer.classList.add("up");
      G.to(pos, { x: a[0], y: a[1] - 26, r: 32, duration: .75, ease: "power2.inOut", onUpdate: place });
      [0, 1, 2].forEach(k => G.delayedCall(.85 + k * .62, () => { if (my === turn && live && !hand) swing(...at(k), false); }));
      G.delayedCall(3.1, next);
    };
    G.delayedCall(1.2, next);
  }
  new IntersectionObserver(([e]) => {
    live = e.isIntersecting; if (!live) { turn++; hammer?.classList.remove("up"); return; }
    if (!opened) { opened = true; if (!reduce) plates.forEach(p => { p.h = 1.05 + rnd(0, .25); }); const f = plates[0]; pos.x = f.x; pos.y = f.cy - 60; hammer && place(); }   // they come out of the fire as you arrive
    last = 0; draw(); wake(); dwarves();
  }, { rootMargin: "0px 0px -18% 0px" }).observe(hoard);
  new ResizeObserver(fit).observe(hoard); document.fonts?.ready.then(fit); fit();
}
