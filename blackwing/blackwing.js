/* BLACKWING: the portfolio told as one day in Odin's hall.
   Dawn: the All-Father's eye opens and Huginn and Muninn (real 3D ravens, raven3d.js) leave Hliðskjálf as you scroll.
   Midgard: the deeds, carved as runestones. Mímir's Well: Odin's sacrificed eye watching from the water.
   Nidavellir: the forge. Dusk: the ravens fly home and land on Odin's shoulders.
   The world behind it is one fjord at five times of day (world/*.webp, rendered offline by tools/fjord.html).
   Performance: the world is only crossfaded and moved; one gameplay loop plays at a time; the small particle canvas,
   the well and the 3D ravens draw only while they are on screen, at most 30 times a second. */
(() => {
const PROJECTS = window.PROJECTS || [];
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const G = window.gsap, ST = window.ScrollTrigger, MP = window.MotionPathPlugin;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
const small = innerWidth < 700;
const motion = !!G && !reduce;
if (G) G.registerPlugin(...[ST, MP].filter(Boolean));
const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; };
const rnd = (a, b) => a + Math.random() * (b - a), clamp01 = t => Math.max(0, Math.min(1, t));
const onView = (target, cb, opts = {}) => { const io = new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting, e)), opts); io.observe(target); return io; };
let paused = false;
window.blackwing = { isPaused: () => paused };
const three = () => window.blackwing3d || {};

/* ---------- Elder Futhark ---------- */
const RUNE = { a: "ᚨ", b: "ᛒ", c: "ᚲ", d: "ᛞ", e: "ᛖ", f: "ᚠ", g: "ᚷ", h: "ᚺ", i: "ᛁ", j: "ᛃ", k: "ᚲ", l: "ᛚ", m: "ᛗ", n: "ᚾ", o: "ᛟ", p: "ᛈ", q: "ᚲ", r: "ᚱ", s: "ᛊ",
  t: "ᛏ", u: "ᚢ", v: "ᚹ", w: "ᚹ", x: "ᛉ", y: "ᛃ", z: "ᛉ", "í": "ᛁ", "á": "ᚨ", "ð": "ᚦ", "ö": "ᛟ", "é": "ᛖ", "þ": "ᚦ" };
const RUNES = Object.values(RUNE);
const toRunes = s => s.toLowerCase().replace(/th/g, "ᚦ").replace(/ng/g, "ᛜ").replace(/./g, c => RUNE[c] || (c === " " ? " ᛫ " : /[a-z]/.test(c) ? c : ""));

// Text arrives carved in runes and resolves, letter by letter, into English.
function runify(node) {
  const text = node.textContent; node.dataset.text = text; node.setAttribute("aria-label", text);
  node.innerHTML = [...text].map(c => { const r = RUNE[c.toLowerCase()]; return r ? `<span class="rn" data-r="${r}" aria-hidden="true">${c}</span>` : `<span aria-hidden="true">${c}</span>`; }).join("");
}
function decode(node, dur = 900) {
  const text = node.dataset.text; if (!text) return;
  const spans = [...node.children], n = spans.length, t0 = performance.now();
  const id = setInterval(() => {
    const t = performance.now() - t0; let left = 0;
    spans.forEach((s, i) => {
      if (!s.classList.contains("rn")) return;
      if (t > (i / n) * dur * .75 + 120) s.classList.remove("rn");
      else { left++; if (Math.random() < .35) s.dataset.r = RUNES[(Math.random() * RUNES.length) | 0]; }
    });
    if (!left) { clearInterval(id); node.textContent = text; node.removeAttribute("aria-label"); }
  }, 45);
}
const runeEls = reduce ? [] : $$("[data-runes]");
runeEls.forEach(runify);

/* =====================================================================================
   1. FLYING RAVENS: one wingbeat in 16 frames, rendered in Blender (one 125 KB sprite sheet)
   ===================================================================================== */
const SPAN = 82;   // length, bill to tail, of the flying raven inside its 88 x 160 px box
function makeFlyer(fixed = true, cls = "") {
  const d = document.createElement("i"); d.className = "sprite" + (fixed ? " flyer" : "") + (cls ? " " + cls : ""); d.setAttribute("aria-hidden", "true");
  d.style.animationDelay = -rnd(0, .5).toFixed(2) + "s"; if (fixed) document.body.appendChild(d); return d;
}
const killFlyer = f => { if (G) G.killTweensOf(f); f.remove(); };

/* =====================================================================================
   2. THE WORLD: one fjord at five times of day. Scrolling crossfades the hour and drifts the view; where there is
      something to read the world dims, and between the realms it opens up again.
   ===================================================================================== */
const world = $("#world"), drift = $(".drift", world), dimEl = $(".dim", world), mistEl = $(".mist", world), realms = $$(".realm", world);
const REALM_AT = [$(".hero"), $("#thought"), $("#memory"), $("#hoard"), $("#send")], DIM = [.62, .7, .62, .6, .5];
const smooth = t => t * t * (3 - 2 * t);
let mx = 0, my = 0, worldRaf = 0;
function paintWorld() {
  worldRaf = 0;
  const vh = innerHeight, tops = REALM_AT.map(s => s.getBoundingClientRect().top), on = tops.map((t, i) => i ? smooth(clamp01((vh * .9 - t) / (vh * .8))) : 1);
  let dim = 0;
  realms.forEach((r, i) => {
    r.style.opacity = on[i].toFixed(3); r.style.visibility = on[i] > 0 && !(on[i + 1] >= 1) ? "visible" : "hidden";   // never more than two layers to composite
    dim += (DIM[i] * smooth(clamp01((-tops[i] - vh * .22) / (vh * .5))) - dim) * on[i];
  });
  realms[3].classList.toggle("work", on[3] > .15 && on[4] < 1);   // the dwarves hammer only while their sky shows
  dimEl.style.opacity = dim.toFixed(3); mistEl.style.opacity = (.2 * clamp01(1 - dim * 2)).toFixed(3); mistEl.style.visibility = dim < .5 ? "visible" : "hidden";   // no haze behind text: it is the widest layer on the page
  const p = clamp01(scrollY / (document.documentElement.scrollHeight - vh));
  drift.style.transform = reduce ? "" : `translate3d(${(-mx * 10).toFixed(1)}px,${(-p * vh * .07 - my * 6).toFixed(1)}px,0)`;
}
const askWorld = () => { worldRaf ||= requestAnimationFrame(paintWorld); };
addEventListener("scroll", askWorld, { passive: true }); addEventListener("resize", askWorld); paintWorld();
if (fine && motion) { const o = { x: 0, y: 0 }, set = () => { mx = o.x; my = o.y; askWorld(); };
  addEventListener("pointermove", e => G.to(o, { x: e.clientX / innerWidth * 2 - 1, y: e.clientY / innerHeight * 2 - 1, duration: 1.6, ease: "power2.out", overwrite: true, onUpdate: set }), { passive: true }); }
// dawn is preloaded; the later hours load once the page has settled
addEventListener("load", () => (window.requestIdleCallback || setTimeout)(() => world.classList.add("all-hours"), { timeout: 1500 }));
if (!reduce && G) { const shoot = document.createElement("i"); shoot.className = "shoot"; drift.appendChild(shoot);
  const fire = () => { if (!document.hidden && !paused) G.fromTo(shoot, { x: rnd(innerWidth * .4, innerWidth), y: rnd(20, innerHeight * .25), rotation: 155, opacity: 0, scaleX: .3 },
    { keyframes: [{ opacity: .8, scaleX: 1, duration: .25 }, { x: "-=420", y: "+=190", opacity: 0, duration: .75, ease: "power1.in" }] });
    G.delayedCall(rnd(9, 18), fire); };
  G.delayedCall(5, fire); }
let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(sizeFeathers, 200); });

/* =====================================================================================
   3. FEATHERS: a few drifting down, plus bursts. One canvas at device-pixel ratio 1, 30 fps, paused when hidden.
   ===================================================================================== */
const fc = $("#feathers"), fx = fc.getContext("2d");
let W = 0, H = 0;
function sizeFeathers() { W = fc.width = innerWidth; H = fc.height = innerHeight; }
sizeFeathers();
const vane = new Path2D("M0 .16L0 0C.1-.04.17-.2.17-.36L.12-.35L.165-.47C.15-.7.09-.88 0-1C-.07-.9-.115-.72-.12-.55L-.075-.53L-.125-.42C-.13-.24-.08-.06 0 0Z"), shaft = new Path2D("M0 .16Q.02-.4 0-.94");
const flock = [];
const addDrifter = y => flock.push({ x: rnd(0, W), y, z: rnd(.35, 1), rot: rnd(0, 6.3), vr: rnd(-.6, .6), sway: rnd(0, 6.3), sp: rnd(.4, 1), sheen: Math.random() < .5 ? "130,145,230" : "90,170,165" });
function burst(x, y, n = 10, power = 1) {
  if (reduce) return;
  for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(1.5, 5) * power;
    flock.push({ x, y, z: rnd(.5, 1.1), rot: rnd(0, 6.3), vr: rnd(-3, 3), sway: rnd(0, 6.3), sp: rnd(.4, 1), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, life: rnd(2, 3.4), age: 0, sheen: Math.random() < .5 ? "130,145,230" : "201,164,92" }); }
}
let scrollV = 0, lastY = scrollY;
addEventListener("scroll", () => { scrollV += scrollY - lastY; lastY = scrollY; }, { passive: true });
for (let i = 0; i < (small ? 4 : 8); i++) addDrifter(rnd(0, H));
let last = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (paused || document.hidden || now - last < 33) return;
  const dt = Math.min(.1, (now - (last || now)) / 1000); last = now;
  fx.clearRect(0, 0, W, H);
  const wind = Math.max(-40, Math.min(40, scrollV)) * .06; scrollV *= .85;
  for (let i = flock.length - 1; i >= 0; i--) {
    const f = flock[i];
    if (f.vx !== undefined) { f.age += dt; f.vx *= .97; f.vy = f.vy * .97 + .06; f.x += f.vx; f.y += f.vy; if (f.age > f.life) { flock.splice(i, 1); continue; } }
    else { f.sway += dt * f.sp; f.y += (.35 + f.z * .55) * f.sp - wind * f.z; f.x += Math.sin(f.sway) * .6 * f.z; if (f.y > H + 40) { f.y = -40; f.x = rnd(0, W); } if (f.y < -60) f.y = H + 30; }
    f.rot += f.vr * dt * .6 + Math.sin(f.sway) * .004;
    const L = 22 + f.z * 24;
    fx.setTransform(Math.cos(f.rot) * L, Math.sin(f.rot) * L, -Math.sin(f.rot) * L, Math.cos(f.rot) * L, f.x, f.y);
    fx.globalAlpha = f.vx !== undefined ? clamp01(1 - f.age / f.life) : .45 + f.z * .4;
    fx.fillStyle = "#08070d"; fx.fill(vane); fx.lineWidth = .8 / L; fx.strokeStyle = `rgba(${f.sheen},.28)`; fx.stroke(vane); fx.strokeStyle = `rgba(${f.sheen},.6)`; fx.stroke(shaft);
  }
  fx.setTransform(1, 0, 0, 1, 0, 0); fx.globalAlpha = 1;
}
if (!reduce) requestAnimationFrame(loop);

/* =====================================================================================
   4. DAWN: the eye opens, the name is read from the runes, and the ravens are lit
   ===================================================================================== */
let seen = false;   // the eye opens on every visit (once-per-tab made refreshes look frozen); CV links skip it below
const WORK_ID = new URLSearchParams(location.search).get("work");   // CV project link: skip the long intro, go to that deed
if (WORK_ID) seen = true;
const html = document.documentElement;
let heroDone = false;
function heroIn() {
  if (heroDone) return; heroDone = true;
  window.__bwHero = true; dispatchEvent(new Event("bw:hero"));
  const title = $(".title .word");
  if (!motion) { decode(title, 600); return; }
  G.timeline({ onComplete: startIdle })
    .fromTo(".birds", { y: 46 }, { y: 0, duration: 2.6, ease: "power3.out" }, 0)
    .fromTo(".runes", { opacity: 0, scale: .85, rotation: -20 }, { opacity: .55, scale: 1, rotation: 0, duration: 2.4, ease: "power3.out" }, 0)
    .fromTo(title, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 1, ease: "power3.out", onStart: () => decode(title, 1500) }, .3)
    .fromTo([".role", ".tagline", ".cta", ".omens"], { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .9, stagger: .1, ease: "power3.out" }, 1);
}
function startIdle() {
  G.to(".runes", { rotation: 360, duration: 160, ease: "none", repeat: -1 });
  if (ST) {
    G.to(".runes", { yPercent: -12, scale: .88, opacity: .12, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: .6 } });
    // Huginn and Muninn take off as you leave the high seat, and are back when you return.
    let gone = false;
    ST.create({ trigger: ".hero", start: "top top", end: "bottom top", onUpdate(s) {
      if (!gone && s.progress > .08 && three().ok) { gone = true; takeoff(); }
      else if (gone && s.progress < .03) { gone = false; G.to(".birds", { opacity: 1, duration: .8 }); three().setHeroAway?.(false); }
    } });
  }
  G.delayedCall(4, sendFlyer);
}
function takeoff() {
  const heads = three().heroHeads?.() || [], s = $(".birds").clientHeight * .42 / SPAN;
  G.to(".birds", { opacity: 0, duration: .35, onComplete: () => three().setHeroAway?.(true) });
  heads.forEach(([x, y], i) => {
    if (y < 40) return;   // a jump down the page already took him out of view: only his wing tips would show
    const f = makeFlyer(), dirn = i === 0 ? 1 : -1;   // Huginn to the right, Muninn to the left
    burst(x, y, 8, 1);
    G.timeline({ onComplete: () => killFlyer(f) })
      .set(f, { x, y, scaleY: s, scaleX: s * dirn, opacity: 1 })
      .to(f, { duration: 1.7, ease: "power2.in", motionPath: { path: [{ x: x + dirn * 140, y: y - 120 }, { x: dirn > 0 ? innerWidth + 200 : -200, y: -180 }], curviness: 1.2 }, scaleY: .3, scaleX: .3 * dirn });
  });
}
// now and then a raven crosses the dawn sky, behind the content
function sendFlyer() {
  if (!motion) return;
  if (!paused && !document.hidden && scrollY < innerHeight * .8) {
    const f = makeFlyer(true, "ambient"), dirn = Math.random() < .5 ? 1 : -1, s = rnd(.3, .62), y0 = rnd(innerHeight * .08, innerHeight * .34);
    G.fromTo(f, { x: dirn > 0 ? -120 : innerWidth + 120, y: y0, scaleY: s, scaleX: s * dirn, opacity: .5 + s * .5 },
      { x: dirn > 0 ? innerWidth + 120 : -120, y: y0 + rnd(-60, 30), duration: rnd(9, 13) / (s + .4), ease: "none", onComplete: () => killFlyer(f) });
  }
  G.delayedCall(rnd(7, 13), sendFlyer);
}
// Every visit starts at the top with Odin, whatever the URL's #section or the scroll a refresh would restore
// (CV ?work= links are the exception: they go to their deed).
if (!WORK_ID) {
  history.scrollRestoration = "manual";
  ST && ST.clearScrollMemory && ST.clearScrollMemory("manual");   // ScrollTrigger restores the old scroll on reload by itself
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  let moved = false; for (const t of ["wheel", "touchmove", "keydown", "pointerdown"]) addEventListener(t, () => { moved ||= !html.classList.contains("intro-on"); }, { passive: true });
  const top = () => { if (!moved) scrollTo(0, 0); };   // a page that finishes loading late must not pull back someone already reading
  top(); addEventListener("load", () => { top(); requestAnimationFrame(top); }, { once: true });
  ST && ST.addEventListener && ST.addEventListener("refreshInit", function once() { ST.removeEventListener("refreshInit", once); top(); });
}
if (!motion || seen) { $("#intro").remove(); html.classList.remove("intro-on"); requestAnimationFrame(heroIn); }
else {
  // The eye always plays out: clicks and keys no longer skip it
  const skip = () => { if (introTl.progress() < 1) introTl.progress(1); };
  const behind = $$(".skip, .nav, .tree, main, .foot"); behind.forEach(n => n.inert = true);   // Tab and Enter must not act on the page behind the eye
  const introTl = G.timeline({ paused: true, onComplete: () => { $("#intro")?.remove(); html.classList.remove("intro-on"); behind.forEach(n => n.inert = false); heroIn(); } });
  introTl.set(".eye .pupil", { scale: 1.7, transformOrigin: "50% 50%" })
    .to(".lid-top", { scaleY: 0, transformOrigin: "50% 0%", duration: 1, ease: "power3.inOut" }, .25)
    .to(".lid-bot", { scaleY: 0, transformOrigin: "50% 100%", duration: 1, ease: "power3.inOut" }, .25)
    .to(".eye .pupil", { scale: 1, duration: .8, ease: "elastic.out(1, .4)" }, 1.05)
    .to(".intro-line span", { opacity: 1, duration: .5, stagger: .35 }, .6)
    .to(".intro-line", { opacity: 0, duration: .35 }, 2.25)
    .to("#intro .eye", { scale: 9, duration: 1.15, ease: "power3.in", transformOrigin: "50% 50%" }, 2.3)
    .to("#intro .eye", { opacity: 0, duration: .35, ease: "none" }, 3.05)
    .call(heroIn, null, 2.75)                                                                          // dawn is already breaking on the other side
    .fromTo("#intro", { "--hole": "0vmax" }, { "--hole": "120vmax", duration: 1.15, ease: "power2.in" }, 2.6);   // and you go in through the pupil
  // the eye stays shut until the ravens are ready behind it (at most 3 s), so nothing stalls once it opens
  let awake = false;
  const wake = () => { if (awake) return; awake = true; $("#intro").classList.remove("asleep"); introTl.play(); setTimeout(skip, 6000); };   // safety net: if animation frames stall (throttled tab, slow device) the eye never blocks the page
  if (three().ready) wake(); else { addEventListener("bw:ravens", wake, { once: true }); setTimeout(wake, 3000); }
}

/* =====================================================================================
   5. YGGDRASIL: the world-tree navigation (gold sap = how far down the worlds you are)
   ===================================================================================== */
const tree = $(".tree"), treeLinks = $$(".tree a");
if (tree) {
  const sap = () => tree.style.setProperty("--sap", clamp01(scrollY / (document.documentElement.scrollHeight - innerHeight)).toFixed(3));
  addEventListener("scroll", () => requestAnimationFrame(sap), { passive: true }); sap();
  const setWorld = w => treeLinks.forEach(a => a.classList.toggle("on", a.dataset.world === w));
  const secIO = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && setWorld(e.target.dataset.worldSec)), { rootMargin: "-45% 0px -50% 0px" });
  $$("[data-world-sec]").forEach(s => secIO.observe(s)); setWorld("top");
}

/* =====================================================================================
   6. MIDGARD: the deeds as runestones
   ===================================================================================== */
// Two deeds have no footage I can show, so they are drawn: the trainer's meter on its 30-point tester, and a part going from drawing to solid.
const svgPath = (pts, close = true) => "M" + pts.map(p => p.map(n => n.toFixed(1)).join(" ")).join("L") + (close ? "Z" : "");
const ART = {
  auto: (() => {
    const pt = (c, r) => [352 + c * 46, 74 + r * 53], dots = Array.from({ length: 30 }, (_, i) => pt(i % 6, (i / 6) | 0)), on = [dots[8], dots[22]];
    const ticks = Array.from({ length: 13 }, (_, i) => { const a = (150 + i * 20) * Math.PI / 180; return svgPath([[150 + Math.cos(a) * 45, 222 + Math.sin(a) * 45], [150 + Math.cos(a) * 52, 222 + Math.sin(a) * 52]], false); }).join("");
    const part = (a, b, kind) => { const [x0, y] = a, x1 = b[0], m = (x0 + x1) / 2; return kind === "r" ? `M${x0 + 9} ${y}h6l3-7 5 14 5-14 5 14 3-7H${x1 - 9}` : kind === "c" ? `M${x0 + 9} ${y}H${m - 4}M${m - 4} ${y - 9}v18M${m + 4} ${y - 9}v18M${m + 4} ${y}H${x1 - 9}` : `M${x0 + 9} ${y}H${x1 - 9}M${x0 + 13} ${y - 6}H${x1 - 13}V${y + 6}H${x0 + 13}Z`; };
    return `<svg class="art" viewBox="0 0 640 360" aria-hidden="true"><rect class="f" x="78" y="42" width="144" height="276" rx="16"/><rect class="s" x="78" y="42" width="144" height="276" rx="16" pathLength="1"/><rect class="s" x="96" y="62" width="108" height="62" rx="5" pathLength="1"/><text x="194" y="106">470 Ω</text>
      <circle class="s" cx="150" cy="222" r="37" pathLength="1"/><path class="s" d="${ticks}"/><path class="s hot" d="M150 222L171 196" pathLength="1"/><circle class="d" cx="128" cy="296" r="5"/><circle class="d" cx="172" cy="296" r="5"/>
      <rect class="f" x="322" y="42" width="290" height="276" rx="10"/><rect class="s" x="322" y="42" width="290" height="276" rx="10" pathLength="1"/><path class="s" d="${part(dots[1], dots[2], "r")}${part(dots[9], dots[10], "c")}${part(dots[18], dots[19], "f")}${part(dots[14], dots[15], "r")}${part(dots[26], dots[27], "c")}${part(dots[4], dots[5], "f")}"/>
      ${dots.map(([x, y]) => `<circle class="d" cx="${x}" cy="${y}" r="4.5"/>`).join("")}<path class="s hot" pathLength="1" d="M128 296C128 372 300 352 ${on[1][0] - 60} ${on[1][1] + 34}L${on[1][0]} ${on[1][1]}"/><path class="s hot" pathLength="1" d="M172 296C200 330 262 210 ${on[0][0] - 62} ${on[0][1] + 30}L${on[0][0]} ${on[0][1]}"/>
      ${on.map(([x, y]) => `<circle class="live" cx="${x}" cy="${y}" r="9"/>`).join("")}</svg>`;
  })(),
  research: (() => {
    const L = [[0, 0], [100, 0], [100, 22], [22, 22], [22, 80], [0, 80]], D = 62, iso = (x, y, z) => [462 + (x - z) * 1.32, 206 + (x + z) * .76 - y * 1.55 - 20];
    const face = (pts, k) => `<path class="solid s${k}" d="${svgPath(pts.map(p => iso(...p)))}" pathLength="1"/>`, ring = Array.from({ length: 28 }, (_, i) => iso(62 + Math.cos(i / 28 * 6.283) * 15, 22, D / 2 + Math.sin(i / 28 * 6.283) * 15));
    const front = L.map(([x, y]) => [60 + x * 1.25, 152 - y * 1.25]);
    return `<svg class="art" viewBox="0 0 640 360" aria-hidden="true"><path class="s thin" d="M60 162V214M185 162V214M88 162V214M195 152H226M195 124H226M195 52H226"/>
      <path class="s" pathLength="1" d="${svgPath(front)}"/><path class="s" pathLength="1" d="M60 220H185V298H60Z"/><path class="s" d="M87.5 220V298"/><circle class="s" cx="138" cy="259" r="18" pathLength="1"/><path class="s thin" d="M138 233V285M112 259H164"/><path class="s" pathLength="1" d="M232 52H310V152H232Z"/><path class="s" d="M232 124H310"/><path class="s thin" d="M252 124V152M290 124V152"/>
      <path class="s thin" d="M60 34H185M60 28V40M185 28V40M40 52V152M34 52H46M34 152H46"/><path class="s hot" pathLength="1" d="M322 180H366M357 171L368 180L357 189"/>
      ${face([[22, 22, 0], [22, 80, 0], [22, 80, D], [22, 22, D]], 2)}${face([[22, 22, 0], [100, 22, 0], [100, 22, D], [22, 22, D]], 1)}<path class="solid s0" d="${svgPath(ring)}" pathLength="1"/>${face([[0, 80, 0], [22, 80, 0], [22, 80, D], [0, 80, D]], 1)}${face([[100, 0, 0], [100, 22, 0], [100, 22, D], [100, 0, D]], 2)}${face(L.map(([x, y]) => [x, y, D]), 3)}</svg>`;
  })(),
};
function mediaHTML(p) {
  if (!p.img) return ART[p.id];
  const base = p.still ? `<img src="${p.still}" alt="${esc(p.title)}, running" loading="lazy" decoding="async">`
    : p.portrait ? `<img src="${p.img}" alt="${esc(p.title)}" loading="lazy" decoding="async">`
    : `<img src="${p.img}" srcset="${p.img.replace(/\.jpg$/, "-640.jpg")} 640w, ${p.img} 1120w" sizes="(max-width: 680px) 100vw, 620px" alt="${esc(p.title)}" loading="lazy" decoding="async">`;
  return base + (p.loop ? `<video class="preview" muted loop playsinline preload="none" tabindex="-1" aria-hidden="true" data-src="${p.loop}"></video>` : "");
}
// The playable worlds are full-width portals with their own gameplay running inside; the other deeds are runestones below them.
const paperBtn = p => `<a class="btn gold" href="${p.paper}" target="_blank" rel="noopener">Read the paper ↗</a>`;
function cardHTML(p) {
  const acts = [];
  if (p.play) acts.push(`<button class="btn gold" data-play="${p.id}">Play in browser</button>`);
  if (p.video) acts.push(`<button class="btn gold" data-watch="${p.id}">Watch</button>`);
  acts.push(`<button class="btn" data-details="${p.id}">Details</button>`);
  if (p.paper) acts.unshift(paperBtn(p));
  return `<article class="card${p.play || p.portal ? " portal" : p.portrait ? " tall" : ""}" data-id="${p.id}" data-cats="${p.cats.join(" ")}" style="--tint:${p.tint}">
    <div class="media${p.play && p.portrait ? " trio" : ""}" style="--ratio:${p.play ? "16 / 9" : p.ratio || "16 / 9"}" data-open="${p.id}" role="button" tabindex="0" aria-label="${esc((p.play ? "Play " : p.video ? "Watch " : "Details: ") + p.title)}">${mediaHTML(p)}</div>
    <div class="body"><h3>${esc(p.title)}</h3><span class="kicker">${esc(p.kicker)}</span><p>${esc(p.blurb)}</p>
    <p class="tools">${p.tools.map(esc).join("&nbsp;· ")}</p>
    <div class="actions">${acts.join("")}${p.play ? `<small class="size">${p.size}</small>` : ""}</div><span class="runeband" aria-hidden="true">${toRunes(p.title)}</span></div></article>`;
}
$("#grid").innerHTML = PROJECTS.map(cardHTML).join("");
const byId = id => PROJECTS.find(p => p.id === id);
const cards = $$(".card");
// two stones to a row; an odd one out stands in the middle, so no filter leaves a gap
const layoutStones = () => { for (const sel of [".tall:not(.hide)", ".card:not(.portal, .tall, .hide)"]) { const v = cards.filter(c => c.matches(sel)); v.forEach((c, i) => c.classList.toggle("solo", v.length % 2 === 1 && i === v.length - 1)); }
  cards.filter(c => c.matches(".portal:not(.hide)")).forEach((c, i) => c.classList.toggle("flip", i % 2 === 1)); };
layoutStones();

// A click always wins: it interrupts the running fade instead of being dropped (a lock here ignored clicks for ~1.3 s).
let filterFx = [];
$$(".chip").forEach(ch => ch.addEventListener("click", () => {
  if (ch.classList.contains("on")) return;
  $$(".chip").forEach(c => { c.classList.toggle("on", c === ch); c.setAttribute("aria-pressed", c === ch); });
  const f = ch.dataset.f, keep = c => f === "all" || c.dataset.cats.split(" ").includes(f);
  const apply = () => { const g = $("#grid"), was = g.dataset.f; g.dataset.f = f;
    if (f === "xr" || was === "xr") { playing?.v.pause(); playing = null; g.append(...cards); if (f === "xr") g.prepend(cards.find(c => c.dataset.id === "vr")); }   // VR leads its own filter
    cards.forEach(c => c.classList.toggle("hide", !keep(c))); layoutStones(); };
  // the deeds start below the fold: bring the labels up under the nav, so what they changed is in view
  const up = ch.parentElement.getBoundingClientRect().top - 84;
  if (up > 40) scrollBy({ top: up, behavior: motion ? "smooth" : "auto" });
  if (!motion) { apply(); ST && ST.refresh(); return; }
  filterFx.forEach(t => t.kill()); G.killTweensOf(cards);   // also stops a pending scroll-reveal from fighting the filter's fade
  filterFx = [G.to(cards.filter(c => !c.classList.contains("hide")), { opacity: 0, y: 16, duration: .16, stagger: .01, ease: "power2.in", onComplete() {
    apply();
    filterFx.push(G.fromTo(cards.filter(c => !c.classList.contains("hide")), { opacity: 0, y: 34 }, { opacity: 1, y: 0, duration: .6, stagger: .04, ease: "power3.out", clearProps: "transform", onComplete: () => ST && ST.refresh() }));
    const r = ch.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 5, .6);
  } })];
}));
// Gameplay loops: only the deed nearest the middle of the screen plays (or the one under the mouse); everything else is paused.
window.blackwing.still = async () => { const end = performance.now() + 1500; do await new Promise(r => setTimeout(r, 40)); while (scrolling && performance.now() < end); };   // the well and the forge prepare between scrolls
const lean = navigator.connection?.saveData, reel = cards.map(c => ({ card: c, v: $("video.preview", c), seen: false })).filter(r => r.v);
let playing = null, hovered = null;
function pickReel() {
  if (reduce || lean || (scrolling && !paused)) return;
  let best = null, bd = innerHeight * .55;
  if (!paused && !document.hidden) for (const r of reel) { if (!r.seen || r.card.classList.contains("hide")) continue; if (r === hovered) { best = r; break; }
    if (fine && !r.card.classList.contains("portal")) continue;
    const b = r.card.getBoundingClientRect(), d = Math.abs(b.top + b.height / 2 - innerHeight / 2); if (d < bd) { bd = d; best = r; } }
  if (best === playing) return;
  playing?.v.pause(); playing = best; if (!best) return;
  if (!best.v.src) best.v.src = best.v.dataset.src;
  best.v.play().then(() => best.card.classList.add("playing")).catch(() => {});
}
const reelIO = new IntersectionObserver(es => { es.forEach(e => { const r = reel.find(r => r.card === e.target); r.seen = e.isIntersecting; }); pickReel(); });
reel.forEach(r => { reelIO.observe(r.card); if (fine) { r.card.addEventListener("pointerenter", () => { hovered = r; pickReel(); }); r.card.addEventListener("pointerleave", () => { hovered = null; pickReel(); }); } });
// a clip starts only once scrolling rests: opening a video decoder in the middle of a scroll drops frames on weak graphics
let reelT = 0, scrolling = false; addEventListener("scroll", () => { scrolling = true; clearTimeout(reelT); reelT = setTimeout(() => { scrolling = false; pickReel(); }, 140); }, { passive: true });
 document.addEventListener("visibilitychange", pickReel);

/* ---------- modal ---------- */
const modal = $("#modal"), mBody = $("#modal-body"), mTitle = $("#modal-title");
let lastFocus = null; const outside = $$(".skip, .nav, .tree, main, .foot");   // unreachable by Tab while a window is open
function openModal(title, inner, from) {
  const set = () => { mTitle.textContent = title; mBody.innerHTML = inner; modal.hidden = false;
    mBody.scrollTop = 0; modal.setAttribute("aria-labelledby", $("#deed-name", mBody) ? "deed-name" : "modal-title"); paused = true; $("#modal-fs").hidden = !mBody.querySelector("iframe"); mBody.classList.toggle("playing", !!mBody.querySelector(".frame")); outside.forEach(n => n.inert = true);
    document.documentElement.classList.add("in-modal");   // the gold cursor would freeze over the game (an iframe swallows pointer events): hide it until the modal closes
    $("#modal-close").focus(); pickReel(); };
  if (modal.hidden) lastFocus = document.activeElement;
  if (motion && from && document.startViewTransition) {   // the deed's picture grows into the window
    from.style.viewTransitionName = "deed";
    const to = () => $(".frame, .details .lead, video", mBody), vt = document.startViewTransition(() => { from.style.viewTransitionName = ""; set(); const t = to(); if (t) t.style.viewTransitionName = "deed"; });
    vt.finished.finally(() => { from.style.viewTransitionName = ""; const t = to(); if (t) t.style.viewTransitionName = ""; });
    return;
  }
  set(); if (motion) G.fromTo(modal, { opacity: 0 }, { opacity: 1, duration: .3 });
}
function closeModal() { modal.hidden = true; mBody.innerHTML = ""; outside.forEach(n => n.inert = false); paused = false; document.documentElement.classList.remove("in-modal"); lastFocus && lastFocus.focus({ preventScroll: true }); pickReel(); }
$("#modal-close").onclick = closeModal;
$("#modal-fs").onclick = () => { mBody.requestFullscreen?.(); };
const onEsc = e => { if (e.key === "Escape" && !modal.hidden && !document.fullscreenElement) closeModal(); };
addEventListener("keydown", onEsc);
// a build swallows every key once you click into it: listen inside it too, or a keyboard could never leave
mBody.addEventListener("load", e => { const w = e.target.contentWindow; w?.addEventListener("keydown", k => { if (!w.document.pointerLockElement) onEsc(k); }, true); }, true);
const picture = p => modal.hidden ? $(`.card[data-id="${p.id}"]:not(.hide) .media`) : null;
const shape = p => { const [w, h] = p.ratio.split(" / "); return `--w:${w};--h:${h}`; };
const play = p => openModal(`${p.title} · live WebGL · ${p.size}`, `<div class="frame${p.portrait ? " upright" : ""}" style="${shape(p)}"><iframe src="${p.play}" allow="fullscreen; autoplay" allowfullscreen title="${esc(p.title)}"></iframe></div><p class="turn" aria-hidden="true">Turn your phone sideways</p>`, picture(p));
const watch = p => openModal(p.title, `<div class="frame upright" style="${shape(p)}"><video src="${p.video}" poster="${p.img}" controls autoplay playsinline></video></div>`, picture(p));
function details(p) {
  const shots = (p.gallery || []).filter(g => g !== p.img), gal = shots.length ? `<div class="gallery">${shots.map(g => `<img src="${g}" alt="${esc(p.title)} screenshot" loading="lazy">`).join("")}</div>` : "";
  const acts = [p.play && `<button class="btn gold" data-play="${p.id}">Play in browser</button>`, p.video && `<button class="btn gold" data-watch="${p.id}">Watch</button>`, p.paper && paperBtn(p)].filter(Boolean).join(" ");
  const pic = p.still || p.img, art = ART[p.id], moving = p.loop && !reduce && !lean;
  openModal(p.kicker, `<div class="details${art ? "" : p.portrait && !p.still ? " tall" : ""}" style="--tint:${p.tint}">${art ? `<div class="lead drawn">${art}</div>` : `<div class="lead${p.play && p.portrait ? " trio" : ""}">${moving ? `<video src="${p.loop}" poster="${pic}" muted loop autoplay playsinline aria-label="${esc(p.title)}, running"></video>` : `<img src="${pic}" alt="${esc(p.title)}">`}</div>`}
    <div class="tale"><h3 id="deed-name">${esc(p.title)}</h3><p class="muted">${esc(p.blurb)}</p>
    <div class="actions">${acts}${p.play ? `<small class="size">${p.size}, best on a desktop browser</small>` : ""}</div>
    <ul>${p.points.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
    <p class="tools">${p.tools.map(esc).join("&nbsp;· ")}</p>${gal}</div></div>`, picture(p));
}
const act = t => { const p = byId(t.dataset.play || t.dataset.watch || t.dataset.details || t.dataset.open); if (!p) return;
  if (t.dataset.play) return play(p); if (t.dataset.watch) return watch(p); if (t.dataset.details) return details(p); p.play ? play(p) : p.video ? watch(p) : details(p); };
document.addEventListener("click", e => { const t = e.target.closest("[data-play],[data-watch],[data-details],[data-open]"); if (t) act(t); });
// CV project link (?work=<id>): land on that deed - glide to its card, mark it in gold, open its details
const summoned = WORK_ID && byId(WORK_ID);
if (summoned) { const i = new Image(); i.fetchPriority = "high"; i.src = summoned.still || summoned.img || ""; }   // its picture is ready before its window opens
if (summoned) setTimeout(() => {
  const card = $('.card[data-id="' + summoned.id + '"]');
  card.scrollIntoView({ behavior: motion ? "smooth" : "auto", block: "center" }); card.classList.add("summoned");
  const place = () => card.scrollIntoView({ behavior: "instant", block: "center" });
  if (document.readyState !== "complete") addEventListener("load", () => setTimeout(() => { if (!modal.hidden) place(); }, 60));   // ScrollTrigger's refresh on load jumps back to the top
  setTimeout(() => { place(); $("[data-details]", card).focus({ preventScroll: true }); details(summoned); }, motion ? 1300 : 0);   // closing the window returns the keyboard to this deed
}, 500);
document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-open]")) { e.preventDefault(); act(e.target); } });

/* =====================================================================================
   7. REVEALS (transform + opacity only) and rune decoding as each heading comes into view
   ===================================================================================== */
const decodeIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { decodeIO.unobserve(e.target); decode(e.target); } }), { rootMargin: "0px 0px -12% 0px" });
runeEls.filter(n => !n.closest(".hero")).forEach(n => decodeIO.observe(n));
if (motion) {
  const groups = [[".lore", { y: 30, opacity: 0 }], [".omen-card", { y: 50, opacity: 0 }], [".realm-line", { y: 20, opacity: 0 }], [".portal .body", { y: 40, opacity: 0 }],
    [".card:not(.portal)", { y: 60, opacity: 0 }], [".stops li", { x: 40, opacity: 0 }], [".trove", { opacity: 0 }], [".well", { opacity: 0, scale: .96 }],
    [".odin", { opacity: 0 }], [".scroll-form", { y: 40, opacity: 0 }]];
  for (const [sel, from] of groups) G.set(sel, from);
  const io = new IntersectionObserver(es => {
    const batch = es.filter(e => e.isIntersecting).map(e => e.target); if (!batch.length) return;
    batch.forEach(t => io.unobserve(t));
    G.to(batch, { x: 0, y: 0, opacity: 1, scale: 1, duration: 1.1, stagger: .08, ease: "expo.out", clearProps: "transform" });
  }, { rootMargin: "0px 0px -8% 0px" });
  groups.forEach(([sel]) => $$(sel).forEach(t => io.observe(t)));
}

// ravens cross the open sky as each new realm comes into view
if (motion) $$(".sec-head").forEach((h, k) => { let last = -1e9; onView(h, v => { if (!v || performance.now() - last < 12000 || document.hidden) return; last = performance.now();
  for (let i = 0; i < 2; i++) { const f = makeFlyer(true, "ambient"), dirn = k % 2 ? -1 : 1, s = .5 - i * .16, y0 = innerHeight * (.24 + i * .07), a = dirn > 0 ? -120 : innerWidth + 120, b = dirn > 0 ? innerWidth + 120 : -120;
    G.fromTo(f, { x: a, y: y0, scaleY: s, scaleX: s * dirn }, { x: b, duration: 7 + i, delay: i * .7, ease: "none", onComplete: () => killFlyer(f) }); G.to(f, { y: y0 - innerHeight * .12, duration: 7 + i, delay: i * .7, ease: "sine.inOut" }); } }, { threshold: .35 }); });

// nav: solid once you leave the top, hides going down, returns going up
let prevY = scrollY;
const nav = $(".nav");
addEventListener("scroll", () => { const y = scrollY; nav.classList.toggle("solid", y > 40); nav.classList.toggle("hide", y > prevY && y > innerHeight * .8 && modal.hidden); prevY = y; }, { passive: true });
// in-page links: smooth, and never a reload because of the <base> tag
document.addEventListener("click", e => {
  const a = e.target.closest("a[href*='#']"); if (!a) return;
  const url = new URL(a.href); if (url.pathname !== location.pathname) return;
  const t = url.hash.length > 1 && document.getElementById(url.hash.slice(1)); if (!t && url.hash !== "#top") return;
  e.preventDefault(); const to = t || $("main"); to.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); to.tabIndex = -1; to.focus({ preventScroll: true });   // the next Tab continues from there
  history.replaceState(null, "", location.pathname + location.search + url.hash);
});

/* =====================================================================================
   8. MÍMIR'S WELL: Odin's eye at the bottom of the water, drawn (not modelled): a gold iris of fibres and runes,
   bent by every ripple you make. It follows your cursor and blinks.
   ===================================================================================== */
(() => {
  const cv = $("#well"); if (!cv) return;
  const g = cv.getContext("2d"), eyeCv = document.createElement("canvas"), e = eyeCv.getContext("2d"), irisCv = document.createElement("canvas");
  let w, h, cx, cy, rx, ry, er, rim, live = false, lastT = 0, blink = 0, nextBlink = 3, look = [0, 0], lookTo = [0, 0], d = 1;
  const ripples = [];
  function buildIris() {                     // painted once: radial fibres, a collarette, a ring of runes and the dark limbal ring
    const R = 160; irisCv.width = irisCv.height = R * 2; const c = irisCv.getContext("2d");
    const gr = c.createRadialGradient(R, R, R * .18, R, R, R); gr.addColorStop(0, "#fff3c8"); gr.addColorStop(.28, "#f2c45c"); gr.addColorStop(.62, "#b9731d"); gr.addColorStop(.9, "#4f2a0b"); gr.addColorStop(1, "#140a04");
    c.fillStyle = gr; c.beginPath(); c.arc(R, R, R, 0, 6.283); c.fill();
    for (let i = 0; i < 640; i++) { const a = Math.random() * 6.283, r0 = R * (.2 + Math.random() * .12), r1 = R * (.55 + Math.random() * .42), b = (Math.random() - .5) * .3;
      c.strokeStyle = Math.random() < .55 ? `rgba(255,232,170,${(.06 + Math.random() * .2).toFixed(2)})` : `rgba(70,32,8,${(.1 + Math.random() * .25).toFixed(2)})`;
      c.lineWidth = .5 + Math.random() * 1.3; c.beginPath(); c.moveTo(R + Math.cos(a) * r0, R + Math.sin(a) * r0);
      c.quadraticCurveTo(R + Math.cos(a + b) * (r0 + r1) / 2, R + Math.sin(a + b) * (r0 + r1) / 2, R + Math.cos(a) * r1, R + Math.sin(a) * r1); c.stroke(); }
    c.strokeStyle = "rgba(255,214,140,.5)"; c.lineWidth = 2.2; c.beginPath();
    for (let i = 0; i <= 72; i++) { const a = i / 72 * 6.283, rr = R * (.4 + (i % 2 ? .045 : -.02)); i ? c.lineTo(R + Math.cos(a) * rr, R + Math.sin(a) * rr) : c.moveTo(R + Math.cos(a) * rr, R + Math.sin(a) * rr); }
    c.stroke();
    c.fillStyle = "rgba(255,238,196,.32)"; c.font = `${Math.round(R * .1)}px "Noto Sans Runic", serif`; c.textAlign = "center"; c.textBaseline = "middle";
    for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; c.save(); c.translate(R + Math.cos(a) * R * .76, R + Math.sin(a) * R * .76); c.rotate(a + Math.PI / 2); c.fillText(RUNES[i % RUNES.length], 0, 0); c.restore(); }
    c.strokeStyle = "rgba(8,4,2,.9)"; c.lineWidth = R * .09; c.beginPath(); c.arc(R, R, R * .955, 0, 6.283); c.stroke();
  }
  buildIris(); document.fonts?.ready.then(buildIris);
  function size() {
    d = Math.min(devicePixelRatio || 1, 1.5); w = cv.clientWidth; h = cv.clientHeight; if (!w || !h) return;
    cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0);
    cx = w / 2; cy = h * .46; rx = Math.min(w * .36, 300); ry = rx * .32; er = rx * .2;
    eyeCv.width = Math.ceil(er * 4.4 * d); eyeCv.height = Math.ceil(er * 2.4 * d);
    rim = document.createElement("canvas"); rim.width = w * d; rim.height = h * d; const r = rim.getContext("2d"); r.setTransform(d, 0, 0, d, 0, 0);
    const shaft = r.createLinearGradient(0, cy - ry, 0, cy + ry * 2.6); shaft.addColorStop(0, "#0b0a12"); shaft.addColorStop(1, "#050507");
    r.fillStyle = shaft; r.beginPath(); r.ellipse(cx, cy + ry * .9, rx * 1.18, ry * 2.4, 0, 0, Math.PI); r.fill();
    for (let k = 0; k < 34; k++) {
      const a0 = k / 34 * Math.PI * 2, a1 = (k + 1) / 34 * Math.PI * 2 - .03, o = rnd(1.03, 1.06), i2 = rnd(1.2, 1.27);
      r.beginPath(); r.ellipse(cx, cy, rx * i2, ry * i2, 0, a0, a1); r.ellipse(cx, cy, rx * o, ry * o, 0, a1, a0, true); r.closePath();
      const front = Math.sin((a0 + a1) / 2) > 0, l = front ? rnd(26, 36) : rnd(16, 23);
      r.fillStyle = `rgb(${l},${l - 2},${l + 4})`; r.fill(); r.strokeStyle = front ? "#3d3846" : "#25212f"; r.lineWidth = 1; r.stroke();
    }
    for (let k = 0; k < 7; k++) { const a = rnd(0, Math.PI * 2); r.fillStyle = "rgba(201,164,92,.45)"; r.font = `${Math.round(rx * .05)}px "Noto Sans Runic", serif`;
      r.fillText(RUNES[(Math.random() * RUNES.length) | 0], cx + Math.cos(a) * rx * 1.15, cy + Math.sin(a) * ry * 1.15); }
  }
  // the eye itself, drawn flat into its own small canvas each frame (lids, iris, pupil, highlights)
  function drawEye(t, open) {
    const W = eyeCv.width / d, H = eyeCv.height / d, x0 = W / 2, y0 = H / 2;
    e.setTransform(d, 0, 0, d, 0, 0); e.clearRect(0, 0, W, H);
    const lid = er * 1.05 * open;
    e.save(); e.beginPath(); e.moveTo(x0 - er * 2.1, y0); e.bezierCurveTo(x0 - er, y0 - lid * 1.35, x0 + er, y0 - lid * 1.35, x0 + er * 2.1, y0);
    e.bezierCurveTo(x0 + er, y0 + lid * 1.25, x0 - er, y0 + lid * 1.25, x0 - er * 2.1, y0); e.closePath(); e.clip();
    const sc = e.createRadialGradient(x0, y0, er * .4, x0, y0, er * 2.2); sc.addColorStop(0, "#5a5146"); sc.addColorStop(1, "#141110");
    e.fillStyle = sc; e.fillRect(0, 0, W, H);
    const ix = x0 + look[0] * er * .7, iy = y0 + look[1] * er * .35, pulse = 1 + Math.sin(t * .9) * .06;
    e.drawImage(irisCv, ix - er, iy - er, er * 2, er * 2);
    const pr = er * .34 * pulse, pg = e.createRadialGradient(ix, iy, pr * .7, ix, iy, pr * 1.15); pg.addColorStop(0, "#030203"); pg.addColorStop(1, "rgba(3,2,3,0)");
    e.fillStyle = pg; e.beginPath(); e.arc(ix, iy, pr * 1.15, 0, 6.283); e.fill();
    e.fillStyle = "rgba(255,250,235,.85)"; e.beginPath(); e.ellipse(ix - er * .32, iy - er * .34, er * .13, er * .09, -.5, 0, 6.283); e.fill();
    e.fillStyle = "rgba(255,250,235,.35)"; e.beginPath(); e.arc(ix + er * .3, iy + er * .28, er * .05, 0, 6.283); e.fill();
    const shade = e.createLinearGradient(0, y0 - lid * 1.3, 0, y0 + lid * .2); shade.addColorStop(0, "rgba(0,0,0,.75)"); shade.addColorStop(1, "rgba(0,0,0,0)");
    e.fillStyle = shade; e.fillRect(0, 0, W, H);
    e.restore();
  }
  function draw(now) {
    if (!rim || !w) return;
    const t = now / 1000, dt = Math.min(.05, t - (lastT || t)); lastT = t;
    g.clearRect(0, 0, w, h);
    g.save(); g.beginPath(); g.ellipse(cx, cy, rx * 1.04, ry * 1.04, 0, 0, Math.PI * 2); g.clip();
    const water = g.createRadialGradient(cx, cy, 0, cx, cy, rx); water.addColorStop(0, "#15122b"); water.addColorStop(1, "#050508");
    g.fillStyle = water; g.fillRect(cx - rx * 1.1, cy - ry * 1.1, rx * 2.2, ry * 2.2);
    look[0] += (lookTo[0] - look[0]) * .1; look[1] += (lookTo[1] - look[1]) * .1;
    if (nextBlink < 100) nextBlink = t + 3;               // first frame: schedule the first blink from now
    if (t > nextBlink) { blink = 1; nextBlink = t + rnd(3.5, 8); } blink = Math.max(0, blink - dt / .3);
    const halo = g.createRadialGradient(cx, cy, 0, cx, cy, er * 3.4), glow = .3 + Math.sin(t * .9) * .06;
    halo.addColorStop(0, `rgba(232,180,80,${glow})`); halo.addColorStop(1, "rgba(232,180,80,0)"); g.fillStyle = halo; g.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
    drawEye(t, 1 - Math.sin(blink * Math.PI) * .95);
    // refraction: the eye is copied in thin rows, each pushed sideways by the ripples crossing it, and squashed by the viewing angle
    const W = eyeCv.width, dw = W / d, dh = eyeCv.height / d, flat = .62, top = cy - dh * flat / 2, step = 1.5;
    for (let y = 0; y < dh; y += step) {
      const py = top + y * flat; let off = Math.sin(y * .09 + t * 1.6) * .8;
      for (const p of ripples) { const dist = Math.hypot(cx - p.x, (py - p.y) / .32), r = p.t * 150, k = Math.exp(-((dist - r) ** 2) / 700) * (1 - p.t / 2.4) * p.a; off += Math.sin(dist * .05 - p.t * 9) * 6 * k; } off = 6 * Math.tanh(off / 6);
      g.drawImage(eyeCv, 0, y * d, W, step * d, cx - dw / 2 + off, py, dw, step * flat + .6);
    }
    for (let i = ripples.length - 1; i >= 0; i--) { const p = ripples[i]; p.t += dt; if (p.t > 2.4) { ripples.splice(i, 1); continue; }
      for (const k of [0, .3]) { const r = (p.t - k) * 150; if (r <= 1) continue;
        g.strokeStyle = `rgba(190,200,255,${(.34 * (1 - p.t / 2.4) * p.a).toFixed(3)})`; g.lineWidth = 1.2; g.beginPath(); g.ellipse(p.x, p.y, r, r * .32, 0, 0, 6.283); g.stroke(); } }
    const sheen = g.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry); sheen.addColorStop(0, "rgba(140,150,230,.12)"); sheen.addColorStop(.5, "rgba(0,0,0,0)"); sheen.addColorStop(1, "rgba(63,138,134,.08)");
    g.fillStyle = sheen; g.fillRect(cx - rx * 1.1, cy - ry * 1.1, rx * 2.2, ry * 2.2);
    g.restore();
    g.drawImage(rim, 0, 0, w, h);
  }
  let raf = 0, lastF = 0;
  const tick = now => { raf = live ? requestAnimationFrame(tick) : 0; if (paused || now - lastF < 33) return; lastF = now; draw(now); };
  const add = (x, y, a = 1) => ripples.push({ x, y, t: 0, a });
  const drip = () => { if (live && !reduce && w) { const a = rnd(0, 6.28), k = Math.sqrt(Math.random()) * .8; add(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k, .7); } setTimeout(drip, rnd(2500, 5000)); };
  size(); addEventListener("resize", () => { size(); if (!live) draw(performance.now()); });
  onView(cv, v => { live = v; if (v && !raf && !reduce) raf = requestAnimationFrame(tick); if (reduce) draw(performance.now()); });
  let lastR = 0;
  cv.addEventListener("pointermove", ev => {
    const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
    lookTo = [Math.max(-1, Math.min(1, (x - cx) / rx)), Math.max(-1, Math.min(1, (y - cy) / (ry * 2)))];
    if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1 && performance.now() - lastR > 140) { lastR = performance.now(); add(x, y, .8); }
  });
  cv.addEventListener("pointerleave", () => { lookTo = [0, 0]; });
  cv.addEventListener("pointerdown", ev => { const r = cv.getBoundingClientRect(); add(ev.clientX - r.left, ev.clientY - r.top, 1.3); });
  drip();
})();

// Muninn glides down the flight path as you read the memory
(() => {
  const path = $(".path"), line = $("#flightLine"); if (!path || !line) return;
  const bird = makeFlyer(false); bird.id = "pathRaven"; path.appendChild(bird);
  const len = line.getTotalLength(), flight = $(".flight");
  let prevX = 50;
  const place = p => { const pt = line.getPointAtLength(len * p), r = flight.getBoundingClientRect();
    bird.style.transform = `translate(${pt.x / 100 * r.width}px, ${pt.y / 1000 * r.height}px) scaleX(${pt.x >= prevX ? 1 : -1})`; prevX = pt.x; };
  place(0);
  if (motion && ST) ST.create({ trigger: path, start: "top 70%", end: "bottom 60%", scrub: .8, onUpdate: s => place(s.progress) }); else place(.5);
})();

/* =====================================================================================
   9. NIDAVELLIR: embers rise from the forge (CSS, running only while the forge is on screen)
   ===================================================================================== */
(() => {
  const forge = $(".forge"); if (!forge || reduce) return;
  $$(".embers i", forge).forEach(i => i.style.cssText = `--x:${rnd(4, 96)};--d:${rnd(4.5, 9)}s;--dl:${-rnd(0, 9)}s;--dx:${rnd(-60, 60)}px`);
  onView(forge, v => forge.classList.toggle("live", v));
})();

/* =====================================================================================
   10. DUSK: Odin waits with his head bowed. Huginn and Muninn fly home and land on his shoulders, he raises his head,
   and his one eye opens. The flight happens INSIDE his figure (coordinates relative to it), so it ends on his
   shoulders wherever he is on screen, however fast you scroll.
   ===================================================================================== */
(() => {
  const odin = $(".odin"); if (!odin) return;
  $("#contact-form").addEventListener("input", () => { odin.classList.remove("flare"); void odin.offsetWidth; odin.classList.add("flare"); });  // he listens while you write
  const head = $(".odin-head", odin), FR = +(head?.dataset.frames || 0);
  let sheetReady = false;
  let frames = null, shown = -1; const hc = head?.getContext("2d");
  const setFrame = k => { if (k === shown) return; shown = k; hc.clearRect(0, 0, 720, 446); hc.drawImage(frames[k], 0, 0); };
  let sheet = null;
  const fetchSheet = () => { if (sheet || !head || !FR || !motion) return sheet; 
    return sheet = fetch(head.dataset.src).then(r => r.blob()).then(b => createImageBitmap(b))   // decoded off the main thread and cut into frames, so none of it happens while he raises his head
      .then(b => Promise.all(Array.from({ length: FR }, (_, k) => createImageBitmap(b, 0, k * 446, 720, 446)))).then(f => { frames = f; setFrame(0); sheetReady = true; }).catch(() => {}); };
  // the head-raise frames (150 KB) load quietly once the page has settled, so they are ready whenever you reach him
  addEventListener("load", () => (window.requestIdleCallback || setTimeout)(fetchSheet, { timeout: 2500 }));
  let done = false;
  const io = new IntersectionObserver(es => {
    if (done || !es[0].isIntersecting) return; done = true; io.disconnect();
    const perch = $$(".raven-perch", odin), eyes = $$(".glint.rv", odin), wake = () => { odin.classList.remove("bowed"); odin.classList.add("awake"); };
    if (!motion) { perch.forEach((p, i) => { p.classList.add("landed"); three().duskLand?.(i); }); eyes.forEach(e => e.classList.add("on")); return wake(); }
    fetchSheet(); const bowed = sheetReady; if (bowed) odin.classList.add("bowed");
    const raise = () => { if (!bowed) return wake(); const o = { k: 0 };
      G.to(o, { k: FR - 1, duration: 1.7, ease: "power2.inOut", onUpdate: () => setFrame(Math.round(o.k)), onComplete: () => G.delayedCall(.15, wake) }); };
    const w = odin.clientWidth, h = odin.clientHeight, s = w * .2 / SPAN;
    let home = 0;
    perch.forEach((p, i) => {
      const [fx, fy] = p.dataset.at.split(",").map(Number), tx = fx * w, ty = fy * h, face = i === 0 ? 1 : -1;
      const f = makeFlyer(false, "perch-flyer"); odin.appendChild(f);
      const sx = face > 0 ? -w * .55 : w * 1.55, sy = -h * .3;
      G.timeline({ delay: i * .8, onComplete: () => {
          const r = odin.getBoundingClientRect(); burst(r.left + tx, r.top + ty, 9, .8);
          p.classList.add("landed"); three().duskLand?.(i); setTimeout(() => eyes[i]?.classList.add("on"), 350);
          G.to(f, { opacity: 0, duration: .2, onComplete: () => killFlyer(f) });
          if (++home === perch.length) G.delayedCall(.7, raise);
        } })
        .set(f, { x: sx, y: sy, scaleY: s * .5, scaleX: s * .5 * face, opacity: 1 })
        .to(f, { duration: 2.3, ease: "power2.inOut", motionPath: { path: [{ x: (sx + tx) / 2, y: Math.min(sy + h * .1, ty - h * .3) }, { x: tx - face * w * .1, y: ty - h * .08 }, { x: tx, y: ty }], curviness: 1.25 }, scaleY: s, scaleX: s * face });
    });
  }, { threshold: .4 });
  io.observe(odin);
})();

/* =====================================================================================
   11. CURSOR + feathers on click
   ===================================================================================== */
if (fine && motion) {
  const cur = $(".cursor"), cx = G.quickTo(cur, "x", { duration: .25, ease: "power3" }), cy = G.quickTo(cur, "y", { duration: .25, ease: "power3" });
  addEventListener("pointermove", e => { cur.classList.add("on"); cx(e.clientX); cy(e.clientY); cur.classList.toggle("hot", !!e.target.closest("a, button, [data-open], .chip, input, textarea, #well")); }, { passive: true });
  document.addEventListener("pointerleave", () => cur.classList.remove("on"));
}
$(".hero").addEventListener("click", e => { if (!e.target.closest("a, button")) burst(e.clientX, e.clientY, 6, .8); });

/* =====================================================================================
   12. SEND A RAVEN: contact form → serverless API (falls back to email)
   ===================================================================================== */
const API = (window.PORTFOLIO_API || "").replace(/\/$/, "");
if (API) fetch(API + "/api/health").catch(() => {});
const courier = $("#courier");
function flyCourier([x0, y0]) {
  if (!motion || !MP) return Promise.resolve();
  burst(x0, y0, 14, 1.2);
  return new Promise(res => G.timeline({ onComplete: res })
    .set(courier, { opacity: 1, x: x0, y: y0, scale: .4 })
    .to(courier, { scale: 1.2, duration: .4, ease: "back.out(2)" })
    .to(courier, { duration: 1.5, ease: "power2.in", motionPath: { path: [{ x: x0 - 140, y: y0 - 160 }, { x: (x0 + innerWidth) / 2, y: y0 - 320 }, { x: innerWidth + 140, y: -120 }], curviness: 1.4 }, scale: .6 }, .2)
    .to(courier, { opacity: 0, duration: .3 }, "-=.3"));
}
// Sending, and what happens when it fails. The message is saved to the database before the email goes out, so a
// failed email alone is still a success. Real failures (offline, timeout, server or validation errors) get one quiet
// retry, then a clear panel: what went wrong in plain words, "Try again", and "Email it instead" with the message
// already filled in. The typed message is never cleared on failure. Offline: it waits and sends itself when the
// connection returns.
const MAIL = "mazenashraframzy@gmail.com";
const mailtoFor = d => `mailto:${MAIL}?subject=${encodeURIComponent("Portfolio: " + (d.name || ""))}&body=${encodeURIComponent((d.message || "") + "\n\n" + (d.name || "") + " <" + (d.email || "") + ">")}`;
async function postRaven(data, signal) {
  const r = await fetch(API + "/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), signal });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || ""); e.status = r.status; throw e; }
  return j;
}
function whyFailed(err) {
  if (!navigator.onLine) return ["You're offline.", "It will fly by itself as soon as your connection is back."];
  if (err.name === "AbortError") return ["The server didn't answer in time.", ""];
  if (err.status === 429) return ["Too many ravens in a short time.", "Please try again in a few minutes."];
  if (err.status >= 400 && err.status < 500) return [err.message || "Something in the form isn't right.", ""];
  if (err.status >= 500) return ["The server had a problem on its side.", ""];
  return ["The connection dropped before the message arrived.", ""];
}
const retryable = err => err.name === "AbortError" || err.name === "TypeError" || err.status >= 500;
let waitingForNet = false;
$("#contact-form").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target, st = $("#form-status"), btn = f.querySelector("button[type=submit]");
  if (btn.disabled) return;
  const data = Object.fromEntries(new FormData(f));
  if (!API) { location.href = mailtoFor(data); return; }
  const fail = err => {
    const [what, hint] = whyFailed(err);
    st.innerHTML = `<div class="send-fail" role="alert"><p class="sf-title">The raven couldn't fly.</p><p>${esc([what, hint].filter(Boolean).join(" "))} Your message is still here, nothing was lost.</p>
      <div class="sf-acts"><button type="button" class="sf-retry">Try again</button><a class="sf-mail" href="${mailtoFor(data)}">Email it instead</a></div></div>`;
    st.querySelector(".sf-retry").onclick = () => f.requestSubmit();
    f.classList.remove("shake"); void f.offsetWidth; f.classList.add("shake");
    const b = btn.getBoundingClientRect(); burst(b.left + b.width / 2, b.top, 6, .5);
    if (!navigator.onLine && !waitingForNet) { waitingForNet = true; addEventListener("online", () => { waitingForNet = false; f.requestSubmit(); }, { once: true }); }
  };
  if (!navigator.onLine) return fail(new TypeError("offline"));
  btn.disabled = true; st.textContent = "The raven is taking flight…";
  const slow = setTimeout(() => st.textContent = "Still flying. The server is waking up, which can take up to a minute…", 4000);
  try {
    let tries = 0;
    for (;;) {
      const ctl = new AbortController(), cap = setTimeout(() => ctl.abort(), 60000);
      try { await postRaven(data, ctl.signal); clearTimeout(slow); break; }
      catch (err) { if (++tries > 1 || !retryable(err) || !navigator.onLine) throw err; st.textContent = "A gust caught it. Trying once more…"; await new Promise(r => setTimeout(r, 1500)); }
      finally { clearTimeout(cap); }
    }
    const b = btn.getBoundingClientRect(); st.textContent = "";
    await Promise.race([flyCourier([b.left + b.width / 2, b.top + b.height / 2]), new Promise(r => setTimeout(r, 2500))]);   // never let the animation hold back the confirmation
    $("#sent-name").textContent = String(data.name).trim().split(/\s+/)[0]; $("#sent-email").textContent = data.email;
    st.textContent = ""; f.reset(); f.classList.add("is-sent");
    const sent = $("#form-sent"); sent.hidden = false; sent.focus({ preventScroll: true });
    if (motion) G.fromTo(sent.children, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: .8, stagger: .08, ease: "back.out(1.6)" });
  } catch (err) { fail(err); }
  finally { clearTimeout(slow); btn.disabled = false; }
});
$("#send-another").addEventListener("click", () => { const f = $("#contact-form"); f.classList.remove("is-sent"); $("#form-sent").hidden = true; f.querySelector("input[name=name]").focus(); });
window.blackwing.burst = burst;
})();
