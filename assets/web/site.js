(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const narrow = matchMedia("(max-width:860px),(max-aspect-ratio:1/1)");
  const WA = "https://wa.me/5493764825138?text=";
  const scenes = $$(".scene"), links = $$(".menu a"), dots = $$(".dots i"), wave = $(".wave");
  const prev = $("#prev"), next = $("#next"), burger = $(".burger"), menu = $(".menu");
  const alias = { home: "inicio", about: "inicio", service: "instalacion", portfolio: "modelos", contact: "contacto", "main-content": "inicio" };
  const index = (h) => scenes.findIndex((s) => s.id === (alias[h] || h));
  let cur = -1, busy = false;

  const closeMenu = () => { menu.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); };
  burger.onclick = () => burger.setAttribute("aria-expanded", menu.classList.toggle("open"));

  function paint(i) {
    const s = scenes[i];
    const light = s.matches(".piedra,.claro");
    document.body.style.setProperty("--hud", light ? "#06304a" : "#fff");
    document.body.style.setProperty("--logo", light ? "none" : "brightness(0) invert(1)");
    links.forEach((a) => (a.hash === "#" + s.id ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current")));
    dots.forEach((d, n) => d.classList.toggle("on", n === i));
    prev.disabled = i === 0;
    next.disabled = i === scenes.length - 1;
    scenes.forEach((x, n) => (x.inert = n !== i));
  }

  // Ola: el borde del agua sube (o baja) y descubre la pantalla siguiente
  function shape(level, phase, down) {
    const pts = [];
    for (let k = 0; k <= 16; k++) {
      const x = (k / 16) * 100;
      const y = level + Math.sin(k / 16 * Math.PI * 3 + phase) * 5;
      pts.push(`${x}% ${y}%`);
    }
    return down ? `polygon(0% -20%,100% -20%,${pts.reverse().join(",")})` : `polygon(${pts.join(",")},100% 120%,0% 120%)`;
  }
  const frames = (down) => Array.from({ length: 9 }, (_, k) => ({ clipPath: shape(down ? -10 + 15 * k : 110 - 15 * k, k * 0.9, down) }));

  function go(i, push = true) {
    if (i < 0 || i >= scenes.length || i === cur || busy) return;
    const from = scenes[cur], to = scenes[i], down = i < cur;
    cur = i;
    closeMenu();
    paint(i);
    to.classList.add("on");
    to.scrollTop = 0;
    if (push) try { history.replaceState(null, "", "#" + to.id); } catch {}
    if (to.id === "inicio") water.start();
    if (!from) return;
    from.classList.remove("on");
    if (reduce) return;
    busy = true;
    from.classList.add("leaving");
    wave.style.visibility = "visible";
    const opts = { duration: 950, easing: "cubic-bezier(.6,0,.25,1)", fill: "both" };
    const a1 = wave.animate(frames(down), opts);
    const a2 = to.animate(frames(down), { ...opts, delay: 130 });
    a2.finished.then(() => {
      a1.cancel(); a2.cancel();
      wave.style.visibility = "hidden";
      from.classList.remove("leaving");
      busy = false;
    });
  }

  // Agua del inicio (WebGL); si no está disponible queda el color de fondo
  const water = (() => {
    const cv = $("#water"), gl = cv.getContext("webgl", { antialias: false });
    const none = { start() {} };
    if (!gl) return none;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision mediump float;uniform vec2 res;uniform float t;uniform vec3 drop[6];
      float caustic(vec2 p){vec2 i=p;float c=1.;for(int n=1;n<5;n++){float f=float(n);i=p+vec2(cos(t*.35/f-i.x)+sin(t*.3+i.y),sin(t*.4/f-i.y)+cos(t*.25+i.x));c+=1./length(vec2(p.x/(sin(i.x+t*.3)/.005),p.y/(cos(i.y+t*.3)/.005)));}return clamp(pow(abs(1.17-pow(c/5.,1.4)),8.),0.,1.);}
      void main(){vec2 uv=gl_FragCoord.xy/min(res.x,res.y);vec2 bend=vec2(0.);float ring=0.;
        for(int k=0;k<6;k++){float age=t-drop[k].z;if(age>0.&&age<3.){vec2 d=uv-drop[k].xy;float r=length(d);float w=sin((r-age*.45)*42.)*exp(-pow((r-age*.45)*9.,2.))*(1.-age/3.);bend+=d/max(r,.001)*w*.05;ring+=w*.12;}}
        float c=caustic(mod((uv+bend)*6.2831,6.2831)-250.);
        vec3 deep=mix(vec3(.02,.36,.56),vec3(.07,.60,.77),gl_FragCoord.y/res.y);
        gl_FragColor=vec4(deep+c*vec3(.55,.75,.75)+ring,1.);}`));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return none;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(pr, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(pr, "res"), uT = gl.getUniformLocation(pr, "t"), uD = gl.getUniformLocation(pr, "drop[0]");
    const drops = new Float32Array(18).fill(-10);
    let n = 0, running = false, last = 0;
    const now = () => performance.now() / 1000;
    const scale = () => Math.min(1, 900 / Math.max(innerWidth, innerHeight));
    function draw() {
      const w = Math.round(cv.clientWidth * scale()), h = Math.round(cv.clientHeight * scale());
      if (w && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; }
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(uRes, cv.width, cv.height);
      gl.uniform1f(uT, now());
      gl.uniform3fv(uD, drops);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function loop(ms) {
      if (!scenes[0].matches(".on,.leaving")) { running = false; return; }
      if (ms - last > 32) { draw(); last = ms; }
      requestAnimationFrame(loop);
    }
    let lastDrop = 0;
    const drop = (e) => {
      if (e.type === "pointermove" && now() - lastDrop < 0.18) return;
      lastDrop = now();
      const r = cv.getBoundingClientRect(), m = Math.min(r.width, r.height);
      drops.set([(e.clientX - r.left) / m, (r.bottom - e.clientY) / m, now()], (n++ % 6) * 3);
    };
    cv.addEventListener("pointerdown", drop);
    cv.addEventListener("pointermove", drop);
    return { start() { if (reduce) return requestAnimationFrame(draw); if (!running) { running = true; requestAnimationFrame(loop); } } };
  })();

  // Modelos dibujados a escala. L = largo, A = ancho (metros), igual que en el catálogo
  const M = [
    { n: "Romana Medium", L: 6.5, A: 3.5, p: "1,55 m" },
    { n: "Romana", L: 10, A: 3.5, p: "1,55 m" },
    { n: "Tornado", L: 15, A: 3.5, p: "1,55 m" },
    { n: "Romana con solarium", L: 8.5, A: 3.5, p: "1,55 m y 0,25 m", end: 1.3 },
    { n: "Relax Premium", L: 10, A: 5.5, p: "1,50 m", side: 1.75, top: true },
    { n: "Italia", L: 6.2, A: 5.5, p: "1,50 m", side: 2.4, full: true },
    { n: "Venecia", L: 6.5, A: 5.4, p: "1,55 m", venecia: true },
    { n: "Minimalista", L: 4.7, A: 2.75, p: "1,35 m", flat: true },
    { n: "Minimalista con solarium", L: 6.7, A: 2.7, p: "1,35 m", flat: true, start: 1.4 },
    { n: "Minimalista romana con solarium", L: 6.2, A: 3, p: "1,55 m", inside: 1.6 },
    { n: "Jacuzzi", img: true },
  ];
  // Geometría centrada en (0,0): [x,y,ancho,alto] del agua, solarium, y escalera [cx,cy,radio]
  function geo(m) {
    const x = -m.L / 2, y = -m.A / 2, r = m.flat ? 0 : 1;
    if (m.venecia) return [x, y + 2.1, m.L - 1.1, m.A - 2.1, x, y, 3.6, 2.1, x + m.L - 1.1, y + 3.75, 1.1, 0];
    // Relax: solarium arriba (en horizontal). Italia: solarium abajo y de todo el largo
    if (m.side) {
      const wy = m.top ? y + m.side : y, sy = m.top ? y : y + m.A - m.side, sx = m.full ? x : x + r;
      return [x + r, wy, m.L - r, m.A - m.side, sx, sy, x + m.L - sx, m.side, x + r, wy + (m.A - m.side) / 2, r, 180];
    }
    if (m.inside) return [x, y, m.L, m.A, x, y, m.inside, m.A, x + 1.1, 0, r, 180];
    if (m.end) return [x + r, y, m.L - r, m.A, x + m.L - m.end, y, m.end, m.A, x + r, 0, r, 180];
    if (m.start) return [x, y, m.L, m.A, x, y, m.start, m.A, x, 0, 0, 180];
    return [x + r, y, m.L - r, m.A, x + r, y, 0, m.A, x + r, 0, r, 180];
  }
  const svg = $("#plan"), g = $("#pool"), water1 = $("#w"), sun = $("#s"), stair = $("#e"), lines = $("#l");
  // Efecto de agua: cada forma de la pileta se copia dos veces encima, rellena con los patrones de reflejos
  const arcs = [...stair.children];
  const ripples = [water1, sun, ...arcs].flatMap((el) => ["agua1", "agua2"].map((id) => {
    const use = document.createElementNS("http://www.w3.org/2000/svg", el.tagName);
    use.style.cssText = `fill:url(#${id});stroke:none;pointer-events:none`;
    return { el, use };
  }));
  // Se insertan al revés para que queden en orden detrás de cada forma
  [...ripples].reverse().forEach(({ el, use }) => el.after(use));
  if (reduce) svg.pauseAnimations();
  const dimL = $("#dl"), dimA = $("#da"), tL = $("#tl"), tA = $("#ta"), jac = $(".plan img");
  let state = geo(M[0]).concat(M[0].L, M[0].A, 0), sel = 0, anim = 0;
  function draw(v) {
    const [wx, wy, ww, wh, sx, sy, sw, sh, cx, cy, r, ang, L, A, steps] = v;
    const set = (el, o) => { for (const k in o) el.setAttribute(k, o[k]); };
    set(water1, { x: wx, y: wy, width: ww, height: wh });
    set(sun, { x: sx, y: sy, width: Math.max(sw, 0), height: Math.max(sh, 0) });
    const arc = (R) => `M0 ${-R}A${R} ${R} 0 0 1 0 ${R}`;
    set(stair, { transform: `translate(${cx} ${cy}) rotate(${ang})` });
    arcs.forEach((c, i) => c.setAttribute("d", r > 0.05 ? arc(r * [1, 0.68, 0.36][i]) : ""));
    set(lines, { d: steps > 0.05 ? [0.25, 0.55, 0.85].map((d) => `M${sx + Math.max(sw, 0) + d} ${wy}v${wh}`).join("") : "", opacity: steps });
    ripples.forEach(({ el, use }) => ["x", "y", "width", "height", "d"].forEach((k) => el.hasAttribute(k) && use.setAttribute(k, el.getAttribute(k))));
    const by = A / 2 + 0.55, ax = -L / 2 - 0.55;
    set(dimL, { d: `M${-L / 2} ${by - 0.2}v.4M${-L / 2} ${by}H${L / 2}M${L / 2} ${by - 0.2}v.4` });
    set(dimA, { d: `M${ax - 0.2} ${-A / 2}h.4M${ax} ${-A / 2}V${A / 2}M${ax - 0.2} ${A / 2}h.4` });
    const fmt = (n) => n.toFixed(2).replace(".", ",") + " m";
    const up = narrow.matches;
    set(tL, { x: 0, y: by + 0.6, transform: up ? `rotate(180 0 ${by + 0.45})` : "" }); tL.textContent = fmt(L);
    set(tA, { x: ax - 0.45, y: 0, transform: `rotate(-90 ${ax - 0.45} 0)` }); tA.textContent = fmt(A);
  }
  function orient() {
    // La escala no cambia entre modelos: así se comparan de verdad
    if (narrow.matches) { svg.setAttribute("viewBox", "-4.6 -9.3 9.2 18.6"); g.setAttribute("transform", "rotate(90)"); }
    else { svg.setAttribute("viewBox", "-9.6 -4.4 19.2 8.8"); g.removeAttribute("transform"); }
    draw(state);
  }
  function choose(i) {
    sel = (i + M.length) % M.length;
    const m = M[sel];
    $$(".list button").forEach((b, n) => b.setAttribute("aria-pressed", n === sel));
    $(".stepper output").textContent = m.n;
    $("#mn").textContent = m.n;
    $("#ml").textContent = m.img ? "A consultar" : `${String(m.L).replace(".", ",")} × ${String(m.A).replace(".", ",")} m`;
    $("#mp").textContent = m.img ? "A consultar" : m.p;
    jac.hidden = !m.img;
    svg.setAttribute("aria-label", m.img ? `Plano del modelo ${m.n}` : `Plano a escala de ${m.n}: ${m.L} por ${m.A} metros`);
    if (m.img) return;
    const from = state.slice(), to = geo(m).concat(m.L, m.A, m.flat ? 1 : 0), t0 = performance.now();
    cancelAnimationFrame(anim);
    (function step(t) {
      const k = reduce ? 1 : Math.min(1, Math.max(0, (t - t0) / 700)), e = 1 - Math.pow(1 - k, 3);
      state = from.map((a, n) => a + (to[n] - a) * e);
      draw(state);
      if (k < 1) anim = requestAnimationFrame(step);
    })(t0);
  }
  $$(".list button").forEach((b, i) => (b.onclick = () => choose(i)));
  $("#mprev").onclick = () => choose(sel - 1);
  $("#mnext").onclick = () => choose(sel + 1);
  $("#quote").onclick = () => { $("#model").value = M[sel].n; go(index("contacto")); };
  narrow.addEventListener("change", orient);
  orient();
  choose(0);

  // Obras
  const thumbs = $$(".thumbs button"), photo = $("#photo"), blur = $(".frame .blur");
  thumbs.forEach((b) => (b.onclick = () => {
    const img = b.firstElementChild;
    thumbs.forEach((x) => x.setAttribute("aria-pressed", x === b));
    photo.src = blur.src = img.src;
    photo.alt = img.alt;
    if (!reduce) photo.animate(frames(false), { duration: 800, easing: "ease-out" });
  }));

  $("#contact-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    const text = `¡Hola Todo Fibra! Soy ${f.nombre.value.trim()}.` + (f.model.value ? `\nMe interesa el modelo ${f.model.value}.` : "") + `\n${f.message.value.trim()}`;
    open(WA + encodeURIComponent(text), "_blank", "noopener");
  });

  // Navegación
  go(Math.max(0, index(location.hash.slice(1))), false);
  addEventListener("hashchange", () => go(index(location.hash.slice(1)), false));
  prev.onclick = () => go(cur - 1);
  next.onclick = () => go(cur + 1);
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    e.preventDefault();
    closeMenu();
    const i = index(a.hash.slice(1));
    go(i);
    // Al cancelar la navegación nativa hay que mover el foco a la pantalla de destino
    if (i >= 0 && i === cur) { scenes[i].tabIndex = -1; scenes[i].focus({ preventScroll: true }); }
  });
  const canScroll = (d) => {
    const s = scenes[cur];
    return getComputedStyle(s).overflowY === "auto" && (d > 0 ? s.scrollTop + s.clientHeight < s.scrollHeight - 2 : s.scrollTop > 2);
  };
  let quiet = 0;
  addEventListener("wheel", (e) => {
    if (e.ctrlKey || e.target.closest("input,textarea,select") || Math.abs(e.deltaY) < 12 || canScroll(e.deltaY)) return;
    const t = performance.now(), fresh = t > quiet;
    quiet = t + 220;
    if (fresh) go(cur + Math.sign(e.deltaY));
  }, { passive: true });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") return closeMenu();
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest("input,textarea,select")) return;
    const d = ["ArrowDown", "PageDown"].includes(e.key) ? 1 : ["ArrowUp", "PageUp"].includes(e.key) ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    // Primero se recorre el contenido de la pantalla y recién en el borde se cambia
    if (canScroll(d)) scenes[cur].scrollBy({ top: d * scenes[cur].clientHeight * (e.key.startsWith("Arrow") ? 0.15 : 0.85) });
    else go(cur + d);
  });
  let touch = null;
  addEventListener("touchstart", (e) => {
    touch = e.touches.length > 1 || e.target.closest("#water,input,textarea,select,.plan") ? null : [e.touches[0].clientX, e.touches[0].clientY];
  }, { passive: true });
  addEventListener("touchend", (e) => {
    if (!touch) return;
    const dx = touch[0] - e.changedTouches[0].clientX, dy = touch[1] - e.changedTouches[0].clientY;
    const d = Math.abs(dx) > Math.abs(dy) ? dx : dy;
    if (Math.abs(d) > 60 && !canScroll(d)) go(cur + Math.sign(d));
  }, { passive: true });
  // En el inicio el agua responde al toque: el gesto para avanzar es deslizar hacia arriba
  let wy = null;
  $("#water").addEventListener("touchstart", (e) => (wy = e.touches[0].clientY), { passive: true });
  $("#water").addEventListener("touchend", (e) => { if (wy !== null && wy - e.changedTouches[0].clientY > 90) go(1); wy = null; }, { passive: true });
})();
