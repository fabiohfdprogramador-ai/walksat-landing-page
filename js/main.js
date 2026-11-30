/* =========================================================
   WalkSAT — interações
   1. Nav   2. Cidade viva (canvas)   3. Um dia na central
   4. Console de comandos   5. White-label   6. Formulário
   ========================================================= */
(function () {
  "use strict";

  var WHATSAPP = "5511914614615";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var pad = function (n) { return String(n).padStart(2, "0"); };
  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };

  /* =======================================================
     1. NAV
     ======================================================= */
  var nav = $("#nav");
  var burger = $("#burger");
  var lightSections = $$(".paper, .cta");

  function navTone() {
    var y = nav.getBoundingClientRect().top + nav.offsetHeight / 2;
    var onLight = lightSections.some(function (s) {
      var r = s.getBoundingClientRect();
      return r.top <= y && r.bottom >= y;
    });
    nav.classList.toggle("on-paper", onLight);
  }
  window.addEventListener("scroll", navTone, { passive: true });
  navTone();

  burger.addEventListener("click", function () {
    var open = !nav.classList.contains("is-open");
    nav.classList.toggle("is-open", open);
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
  });
  $("#navLinks").addEventListener("click", function (e) {
    if (e.target.closest("a")) { nav.classList.remove("is-open"); burger.setAttribute("aria-expanded", "false"); }
  });

  var navAnchors = $$("#navLinks a:not(.nav__mobile-cta)");
  if ("IntersectionObserver" in window) {
    var secObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) navAnchors.forEach(function (a) { a.classList.toggle("is-active", a.getAttribute("href") === "#" + en.target.id); });
      });
    }, { rootMargin: "-50% 0px -49% 0px" });
    navAnchors.forEach(function (a) { var s = $(a.getAttribute("href")); if (s) secObs.observe(s); });
  }

  /* Reveal ao rolar */
  var revealTargets = $$("section h2, .lead, .mods__list li, .config, .cmds, .term, .form, .cta__copy > p, .day__intro .label");
  if ("IntersectionObserver" in window && !reduce) {
    revealTargets.forEach(function (el) { el.classList.add("rv"); });
    var rvObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-in"); rvObs.unobserve(en.target); }
      });
    }, { threshold: .15 });
    revealTargets.forEach(function (el, i) {
      if (el.matches(".mods__list li")) el.style.transitionDelay = (i % 9) * 40 + "ms";
      rvObs.observe(el);
    });
  }

  /* =======================================================
     2. CIDADE VIVA — simulação de frota em canvas
     ======================================================= */
  var hero = $("#hero");
  var cvs = $("#city");
  var ctx = cvs.getContext("2d");
  var roadLayer = document.createElement("canvas");
  var rctx = roadLayer.getContext("2d");

  var W = 0, H = 0, DPR = 1, SP = 100;
  var nodes = [], vehicles = [], fences = [], pulses = [];
  var selected = null, userPicked = false, lastAutoPick = 0;
  var running = true, last = 0, sweep = 0;
  var eventsToday = Math.floor((new Date().getHours() * 60 + new Date().getMinutes()) * 3.7) + 120;

  var COLORS = { live: "#5b8de6", off: "#5d605a", alert: "#ef4444", fence: "#5b8de6", road: "rgba(226,232,240,0.09)", avenue: "rgba(226,232,240,0.14)" };
  var LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  function plate() {
    return pick(LETTERS) + pick(LETTERS) + pick(LETTERS) + "-" + Math.floor(rand(0, 10)) + pick(LETTERS) + pad(Math.floor(rand(0, 100)));
  }
  var FENCE_NAMES = ["Pátio Norte", "CD Guarulhos", "Base Centro", "Porto Seco", "Garagem Sul"];
  // tipos de veículo: peso no sorteio, faixa de velocidade e se tem câmera
  var ICONS = {
    truck: '<svg viewBox="0 0 24 24"><path d="M2 6h11v9H2zM13 9h4l3 3v3h-7z"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/></svg>',
    car: '<svg viewBox="0 0 24 24"><path d="M4 15v-3l2-4.5h12L20 12v3z"/><path d="M3 15h18v2H3z"/><circle cx="7.5" cy="17.5" r="1.6"/><circle cx="16.5" cy="17.5" r="1.6"/></svg>',
    van: '<svg viewBox="0 0 24 24"><path d="M2 7h13l5 4v5H2z"/><path d="M15 7v4h5"/><circle cx="6.5" cy="17" r="1.8"/><circle cx="16" cy="17" r="1.8"/></svg>',
    moto: '<svg viewBox="0 0 24 24"><circle cx="5.5" cy="16" r="3"/><circle cx="18.5" cy="16" r="3"/><path d="M5.5 16l4-6h5l4 6M9 10h-2M14 7h2.5l2 3"/></svg>',
    bus: '<svg viewBox="0 0 24 24"><path d="M4 4h16v13H4zM4 11h16"/><circle cx="8" cy="19" r="1.5"/><circle cx="16" cy="19" r="1.5"/></svg>',
    machine: '<svg viewBox="0 0 24 24"><path d="M3 15h11v-4H8L6 7H3z"/><path d="M14 13l4-6 3 2-3 5"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="12" cy="17.5" r="1.8"/></svg>'
  };
  var TYPES = [
    { k: "truck", label: "Caminhão", w: 34, sp: [24, 52], cam: true },
    { k: "car", label: "Carro", w: 24, sp: [32, 64], cam: false },
    { k: "van", label: "Van de entrega", w: 15, sp: [28, 56], cam: true },
    { k: "moto", label: "Moto", w: 12, sp: [36, 70], cam: false },
    { k: "bus", label: "Ônibus", w: 9, sp: [22, 44], cam: true },
    { k: "machine", label: "Máquina agrícola", w: 6, sp: [10, 22], cam: true }
  ];
  function pickType() {
    var r = Math.random() * 100, acc = 0;
    for (var i = 0; i < TYPES.length; i++) { acc += TYPES[i].w; if (r < acc) return TYPES[i]; }
    return TYPES[0];
  }
  var DRIVERS = ["Carlos Mendes", "Ana Ribeiro", "João Silva", "Marcos Lima", "Patrícia Souza", "Rafael Costa", "Juliana Alves", "Diego Martins", "Fernanda Rocha", "Lucas Pereira", "Bruno Carvalho", "Camila Nunes"];
  var STREETS_H = ["Av. Paulista", "R. Augusta", "Av. Brasil", "R. Vergueiro", "Av. Rebouças", "R. da Consolação", "Av. Ipiranga", "R. Domingos de Morais", "Av. São João", "R. Oscar Freire"];
  var STREETS_V = ["Av. Industrial", "R. das Acácias", "Av. Santo Amaro", "R. Haddock Lobo", "Av. Faria Lima", "R. Teodoro Sampaio", "Av. Angélica", "R. Pamplona", "Av. Brig. Luís Antônio", "R. Bela Cintra"];
  var HOODS = ["Centro", "Bela Vista", "Pinheiros", "Moema", "Vila Mariana", "Lapa", "Mooca", "Santana", "Butantã", "Tatuapé"];

  function buildCity() {
    var rect = hero.getBoundingClientRect();
    W = rect.width; H = rect.height;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    [cvs, roadLayer].forEach(function (c) { c.width = W * DPR; c.height = H * DPR; });
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    rctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    SP = Math.max(64, Math.min(120, W / 13));
    var cols = Math.ceil(W / SP) + 2, rows = Math.ceil(H / SP) + 2;
    var avCol = Math.floor(cols * rand(.55, .75)), avRow = Math.floor(rows * rand(.3, .6));
    nodes = [];
    var grid = [];
    for (var i = 0; i < cols; i++) {
      grid[i] = [];
      for (var j = 0; j < rows; j++) {
        var jit = SP * .22;
        var n = { x: (i - .5) * SP + rand(-jit, jit), y: (j - .5) * SP + rand(-jit, jit), adj: [], i: i, j: j };
        grid[i][j] = n; nodes.push(n);
      }
    }
    function link(a, b, avenue) { a.adj.push({ n: b, av: avenue }); b.adj.push({ n: a, av: avenue }); }
    for (i = 0; i < cols; i++) {
      for (j = 0; j < rows; j++) {
        if (i + 1 < cols && (j === avRow || Math.random() < .86)) link(grid[i][j], grid[i + 1][j], j === avRow);
        if (j + 1 < rows && (i === avCol || Math.random() < .86)) link(grid[i][j], grid[i][j + 1], i === avCol);
      }
    }
    // diagonal (uma grande avenida em diagonal)
    for (i = 0; i + 1 < cols; i++) {
      var jj = Math.round(rows - 1 - i * (rows / cols) * 1.1);
      var jn = Math.round(rows - 1 - (i + 1) * (rows / cols) * 1.1);
      if (jj >= 0 && jn >= 0 && jj < rows && jn < rows && jj !== jn) link(grid[i][jj], grid[i + 1][jn], true);
    }
    nodes = nodes.filter(function (n) { return n.adj.length; });

    // camada de ruas (pré-renderizada)
    rctx.clearRect(0, 0, W, H);
    rctx.lineCap = "round";
    var drawn = new Set();
    nodes.forEach(function (a) {
      a.adj.forEach(function (e) {
        var key = a.x < e.n.x || (a.x === e.n.x && a.y < e.n.y) ? a.x + "," + a.y + "-" + e.n.x + "," + e.n.y : e.n.x + "," + e.n.y + "-" + a.x + "," + a.y;
        if (drawn.has(key)) return; drawn.add(key);
        rctx.strokeStyle = e.av ? COLORS.avenue : COLORS.road;
        rctx.lineWidth = e.av ? 2.4 : 1;
        rctx.beginPath(); rctx.moveTo(a.x, a.y); rctx.lineTo(e.n.x, e.n.y); rctx.stroke();
      });
    });
    // pontos nos cruzamentos
    rctx.fillStyle = "rgba(226,232,240,0.12)";
    nodes.forEach(function (n) { rctx.fillRect(n.x - .75, n.y - .75, 1.5, 1.5); });

    // cercas virtuais, preferindo o lado direito
    var mobile = W < 860;
    var candidates = nodes.filter(function (n) {
      return mobile ? (n.y > H * .12 && n.y < H * .45 && n.x > 30 && n.x < W - 30) : (n.x > W * .5 && n.x < W - 80 && n.y > 120 && n.y < H - 140);
    });
    fences = [];
    var names = FENCE_NAMES.slice().sort(function () { return Math.random() - .5; });
    for (var f = 0; f < 3 && candidates.length; f++) {
      var c = candidates.splice(Math.floor(Math.random() * candidates.length), 1)[0];
      if (fences.some(function (o) { return Math.hypot(o.x - c.x, o.y - c.y) < SP * 2.4; })) { f--; if (!candidates.length) break; continue; }
      fences.push({ x: c.x, y: c.y, r: SP * rand(.75, 1.05), name: names[f] });
    }
    $("#hudFences").textContent = fences.length;

    // veículos
    var count = Math.round(Math.max(22, Math.min(70, (W * H) / 20000)));
    vehicles = [];
    for (var v = 0; v < count; v++) {
      var a = pick(nodes);
      var e = pick(a.adj);
      var ty = pickType();
      vehicles.push({
        a: a, b: e.n, av: e.av, t: Math.random(), prev: null,
        base: rand(ty.sp[0], ty.sp[1]), x: a.x, y: a.y, trail: [], trailClock: 0,
        off: Math.random() < .12 ? rand(4, 14) : 0, alert: 0, plate: plate(), inside: {},
        type: ty, driver: pick(DRIVERS), blocked: false, brake: 1, plan: null
      });
    }
    selected = null; userPicked = false;
  }

  // desacelera perto dos cruzamentos e acelera no meio do quarteirão
  function vehicleSpeed(v) { return v.off > 0 ? 0 : v.base * (v.av ? 1.35 : 1) * (v.alert > 0 && !v.blocked ? 1.7 : 1) * v.brake * (.62 + .38 * Math.sin(Math.PI * Math.min(1, Math.max(0, v.t)))); }

  function update(dt) {
    vehicles.forEach(function (v) {
      if (v.off > 0) {
        v.off -= dt;
        if (v.off <= 0) pushEvent("live", v, "Ignição ligada", "voltou a se mover");
      }
      if (v.alert > 0) v.alert -= dt;
      // bloqueio remoto: o veículo desacelera até parar
      var target = v.blocked ? 0 : 1;
      v.brake += (target - v.brake) * Math.min(1, dt * (v.blocked ? 1.1 : .8));
      if (v.blocked && v.brake < .02) v.brake = 0;
      var len = Math.hypot(v.b.x - v.a.x, v.b.y - v.a.y) || 1;
      v.t += vehicleSpeed(v) * dt / len;
      if (v.t >= 1) {
        v.t = 0;
        var from = v.a; v.a = v.b;
        var nx = null;
        if (v.plan && v.plan.length) {
          var want = v.plan.shift();
          nx = v.a.adj.filter(function (e) { return e.n === want; })[0] || null;
          if (!nx) v.plan = null;
        }
        if (!nx) {
          var opts = v.a.adj.filter(function (e) { return e.n !== from; });
          nx = opts.length ? pick(opts) : pick(v.a.adj);
        }
        v.b = nx.n; v.av = nx.av;
      }
      v.x = v.a.x + (v.b.x - v.a.x) * v.t;
      v.y = v.a.y + (v.b.y - v.a.y) * v.t;

      v.trailClock += dt;
      if (v.trailClock > .07) {
        v.trailClock = 0;
        if (v.off <= 0) { v.trail.push(v.x, v.y); if (v.trail.length > 44) v.trail.splice(0, 2); }
      }

      // cercas virtuais: entrada/saída reais da simulação
      fences.forEach(function (f, idx) {
        var inside = Math.hypot(v.x - f.x, v.y - f.y) < f.r;
        if (inside && !v.inside[idx]) {
          v.inside[idx] = true;
          if (Math.random() < .55) { pushEvent("fence", v, "Entrada em cerca", f.name); pulses.push({ x: f.x, y: f.y, r: f.r, t: 0 }); }
        } else if (!inside && v.inside[idx]) {
          v.inside[idx] = false;
        }
      });
    });

    pulses.forEach(function (p) { p.t += dt; });
    pulses = pulses.filter(function (p) { return p.t < 1.4; });
    sweep += dt * .5;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    if (!roadLayer.width || !roadLayer.height) return;
    ctx.drawImage(roadLayer, 0, 0, W, H);

    // radar giratório
    if (ctx.createConicGradient) {
      var cx = W < 860 ? W * .5 : W * .72, cy = W < 860 ? H * .3 : H * .45;
      var g = ctx.createConicGradient(sweep, cx, cy);
      g.addColorStop(0, "rgba(91,141,230,0.10)");
      g.addColorStop(.08, "rgba(91,141,230,0)");
      g.addColorStop(1, "rgba(91,141,230,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(W, H) * .7, 0, Math.PI * 2); ctx.fill();
    }

    // cercas
    fences.forEach(function (f) {
      ctx.save();
      ctx.setLineDash([4, 6]);
      ctx.lineDashOffset = -sweep * 12;
      ctx.strokeStyle = "rgba(91,141,230,0.6)";
      ctx.fillStyle = "rgba(1,60,159,0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "rgba(147,180,240,0.85)";
      ctx.font = "600 10px Geist, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(f.name.toUpperCase(), f.x, f.y - f.r - 8);
    });
    pulses.forEach(function (p) {
      var k = p.t / 1.4;
      ctx.strokeStyle = "rgba(91,141,230," + (0.7 * (1 - k)) + ")";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + k * .6), 0, Math.PI * 2); ctx.stroke();
    });

    // rastros
    ctx.lineCap = "round";
    vehicles.forEach(function (v) {
      var tr = v.trail, n = tr.length / 2;
      if (n < 2) return;
      var color = v.alert > 0 ? "239,68,68" : "91,141,230";
      for (var k = 1; k < n; k++) {
        ctx.strokeStyle = "rgba(" + color + "," + (k / n * (v === selected ? .8 : .35)) + ")";
        ctx.lineWidth = v === selected ? 2.2 : 1.4;
        ctx.beginPath(); ctx.moveTo(tr[(k - 1) * 2], tr[(k - 1) * 2 + 1]); ctx.lineTo(tr[k * 2], tr[k * 2 + 1]); ctx.stroke();
      }
    });

    // veículos
    vehicles.forEach(function (v) {
      var col = v.off > 0 ? COLORS.off : v.alert > 0 ? COLORS.alert : COLORS.live;
      if (v.alert > 0) {
        ctx.fillStyle = "rgba(239,68,68,0.18)";
        ctx.beginPath(); ctx.arc(v.x, v.y, 9 + Math.sin(sweep * 14) * 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(v.x, v.y, v === selected ? 4.2 : 2.8, 0, Math.PI * 2); ctx.fill();
    });

    // rota planejada do selecionado
    if (selected && routeOn && selected.plan) {
      var rs = selected, pts = [[rs.x, rs.y], [rs.b.x, rs.b.y]].concat(rs.plan.map(function (n) { return [n.x, n.y]; }));
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -sweep * 40;
      ctx.strokeStyle = "rgba(147,180,240,0.95)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (var q = 1; q < pts.length; q++) ctx.lineTo(pts[q][0], pts[q][1]);
      ctx.stroke();
      ctx.restore();
      var end = pts[pts.length - 1];
      ctx.fillStyle = "#93b4f0";
      ctx.beginPath(); ctx.arc(end[0], end[1], 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(147,180,240,0.4)";
      ctx.beginPath(); ctx.arc(end[0], end[1], 12 + Math.sin(sweep * 10) * 2, 0, Math.PI * 2); ctx.stroke();
    }

    // selecionado: mira
    if (selected) {
      var s = selected;
      ctx.strokeStyle = "rgba(226,232,240,0.9)";
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(s.x, s.y, 13, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(226,232,240,0.25)";
      ctx.beginPath();
      ctx.moveTo(s.x - 30, s.y); ctx.lineTo(s.x - 17, s.y); ctx.moveTo(s.x + 17, s.y); ctx.lineTo(s.x + 30, s.y);
      ctx.moveTo(s.x, s.y - 30); ctx.lineTo(s.x, s.y - 17); ctx.moveTo(s.x, s.y + 17); ctx.lineTo(s.x, s.y + 30);
      ctx.stroke();
    }
  }

  /* Cartão do veículo */
  var vcard = $("#vcard");
  var vPlate = $("#vPlate"), vStatus = $("#vStatus"), vSpeed = $("#vSpeed"), vIgn = $("#vIgn"), vPos = $("#vPos");
  var vIcon = $("#vIcon"), vType = $("#vType"), vDriver = $("#vDriver"), vAddr = $("#vAddr");
  var vSpark = $("#vSpark"), vSparkArea = $("#vSparkArea"), vCam = $("#vCam"), vCamImg = $("#vCamImg"), vCamTime = $("#vCamTime");
  var vRoute = $("#vRoute"), vBlock = $("#vBlock"), vCamBtn = $("#vCamBtn"), vRouteBtn = $("#vRouteBtn");
  var cardFor = null, speedHist = [], sampleClock = 0, routeOn = false, camOn = false, confirmUntil = 0;
  var cardHover = false, holdUntil = 0, cardX = 0, cardY = 0;
  function addrOf(v) {
    var a = v.a, b = v.b, name;
    if (a.j === b.j) name = STREETS_H[a.j % STREETS_H.length];
    else if (a.i === b.i) name = STREETS_V[a.i % STREETS_V.length];
    else name = "Av. do Estado";
    var num = 100 + ((Math.min(a.i, b.i) * 131 + Math.min(a.j, b.j) * 57) % 1800) + Math.round(v.t * 90) * 2;
    return name + ", " + num + " · " + HOODS[(a.i + a.j) % HOODS.length];
  }
  function sparkDraw() {
    var n = speedHist.length;
    if (n < 2) { vSpark.setAttribute("points", ""); vSparkArea.setAttribute("d", ""); return; }
    var max = Math.max(40, Math.max.apply(null, speedHist) * 1.15), pts = [];
    for (var i = 0; i < n; i++) pts.push((i / 39 * 100).toFixed(1) + "," + (30 - speedHist[i] / max * 28).toFixed(1));
    vSpark.setAttribute("points", pts.join(" "));
    vSparkArea.setAttribute("d", "M0,30 L" + pts.join(" L") + " L" + ((n - 1) / 39 * 100).toFixed(1) + ",30 Z");
  }
  function planRoute(v) {
    var path = [], prev = v.a, cur = v.b;
    for (var i = 0; i < 7; i++) {
      var opts = cur.adj.filter(function (e) { return e.n !== prev; });
      if (!opts.length) break;
      // prefere seguir em frente
      var dx = cur.x - prev.x, dy = cur.y - prev.y, c0 = cur;
      opts.sort(function (p, q) {
        return ((q.n.x - c0.x) * dx + (q.n.y - c0.y) * dy) - ((p.n.x - c0.x) * dx + (p.n.y - c0.y) * dy) + (Math.random() - .5) * SP * SP;
      });
      prev = cur; cur = opts[0].n; path.push(cur);
    }
    v.plan = path;
  }
  function routeText(v) {
    var pts = [[v.x, v.y], [v.b.x, v.b.y]].concat((v.plan || []).map(function (n) { return [n.x, n.y]; }));
    var px = 0;
    for (var i = 1; i < pts.length; i++) px += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    var km = px / SP * .6, end = pts[pts.length - 1];
    var dest = fences.slice().sort(function (p, q) { return Math.hypot(p.x - end[0], p.y - end[1]) - Math.hypot(q.x - end[0], q.y - end[1]); })[0];
    var spd = Math.max(kmh(v), 1);
    var eta = v.blocked ? "veículo bloqueado" : "chegada em " + Math.max(2, Math.round(km / spd * 60)) + " min";
    return "Destino: <b>" + (dest ? dest.name : "Cliente") + "</b><br>" + km.toFixed(1).replace(".", ",") + " km · " + eta;
  }
  function resetCardUI() {
    camOn = false; routeOn = false; confirmUntil = 0;
    vCam.hidden = true; vRoute.hidden = true;
    vCamBtn.classList.remove("is-on"); vRouteBtn.classList.remove("is-on");
    speedHist = []; sampleClock = 0;
  }
  function blockLabel(v) {
    var want = v.blocked ? "Desbloquear" : performance.now() < confirmUntil ? "Confirmar?" : "Bloquear";
    if (vBlock.textContent !== want) vBlock.textContent = want;
    vBlock.classList.toggle("is-blocked", v.blocked);
    vBlock.classList.toggle("is-confirm", !v.blocked && want === "Confirmar?");
  }
  function hold() { userPicked = true; holdUntil = performance.now() + 6000; }
  vcard.addEventListener("pointerenter", function () { cardHover = true; });
  vcard.addEventListener("pointerleave", function () { cardHover = false; });
  vcard.addEventListener("pointerdown", hold);
  vBlock.addEventListener("click", function () {
    var v = selected; if (!v) return;
    hold();
    if (v.blocked) {
      v.blocked = false;
      pushEvent("live", v, "Desbloqueio confirmado", "veículo liberado");
    } else if (performance.now() < confirmUntil) {
      confirmUntil = 0; v.blocked = true; v.alert = 0;
      pushEvent("live", v, "Comando enviado", "bloqueio · aguardando rastreador");
      setTimeout(function () { if (v.blocked) pushEvent("alert", v, "Bloqueio confirmado", "veículo parando"); }, 1300);
    } else {
      confirmUntil = performance.now() + 3000;
    }
    blockLabel(v);
  });
  vCamBtn.addEventListener("click", function () {
    var v = selected; if (!v || !v.type.cam) return;
    hold(); camOn = !camOn; vCam.hidden = !camOn; vCamBtn.classList.toggle("is-on", camOn);
    if (camOn) vCamTime.textContent = timeStr();
  });
  $$(".vcard__camtabs button").forEach(function (b) {
    b.addEventListener("click", function () {
      hold();
      $$(".vcard__camtabs button").forEach(function (x) { x.classList.toggle("is-on", x === b); });
      vCamImg.src = "assets/cam/" + b.dataset.ch + ".jpg";
    });
  });
  vRouteBtn.addEventListener("click", function () {
    var v = selected; if (!v) return;
    hold(); routeOn = !routeOn;
    if (routeOn && (!v.plan || v.plan.length < 2)) planRoute(v);
    vRoute.hidden = !routeOn; vRouteBtn.classList.toggle("is-on", routeOn);
    if (routeOn) vRoute.innerHTML = routeText(v);
  });
  function kmh(v) { return v.blocked && v.brake < .05 ? 0 : Math.round(vehicleSpeed(v) * (v.alert > 0 ? 1.15 : 1.05)); }
  function latlon(v) {
    var lat = -23.5505 - (v.y / H - .5) * .09;
    var lon = -46.6333 + (v.x / W - .5) * .14;
    return lat.toFixed(4) + ", " + lon.toFixed(4);
  }
  function updateCard(dt) {
    if (!selected) { vcard.classList.remove("is-on"); cardFor = null; return; }
    var v = selected;
    if (cardFor !== v) {
      cardFor = v; resetCardUI();
      vPlate.textContent = v.plate;
      vIcon.innerHTML = ICONS[v.type.k];
      vType.textContent = v.type.label;
      vDriver.textContent = "Motorista: " + v.driver;
      vCamBtn.disabled = !v.type.cam;
      vCamBtn.title = v.type.cam ? "Ver câmera ao vivo" : "Este veículo não tem câmera";
    }
    var st = v.blocked ? (v.brake > .05 ? "bloqueando" : "bloqueado") : v.off > 0 ? "parado" : v.alert > 0 ? "excesso" : "em movimento";
    vStatus.textContent = st;
    vStatus.className = "vcard__status" + (v.blocked ? " is-block" : v.off > 0 ? " is-off" : v.alert > 0 ? " is-alert" : "");
    vSpeed.textContent = kmh(v) + " km/h";
    vIgn.textContent = v.off > 0 ? "desligada" : "ligada";
    vAddr.textContent = addrOf(v);
    vPos.textContent = latlon(v);
    blockLabel(v);
    sampleClock += dt || 0;
    if (sampleClock > .25 || !speedHist.length) {
      sampleClock = 0; speedHist.push(kmh(v));
      if (speedHist.length > 40) speedHist.shift();
      sparkDraw();
      if (camOn) vCamTime.textContent = timeStr();
      if (routeOn) { if (!v.plan || v.plan.length < 2) planRoute(v); vRoute.innerHTML = routeText(v); }
    }
    var cw = vcard.offsetWidth, ch = vcard.offsetHeight;
    var frozen = cardHover || performance.now() < holdUntil;
    if (frozen && vcard.classList.contains("is-on")) {
      // parado sob o cursor para os botões serem clicáveis; só não deixa sair da tela
      if (cardY + ch > H - 70) cardY = Math.max(76, H - 70 - ch);
      vcard.style.transform = "translate(" + Math.round(cardX) + "px," + Math.round(cardY) + "px)";
      return;
    }
    var x = v.x + 24, y = v.y - ch - 18;
    var limit = W >= 1500 ? W - 400 : W - 12; // em telas largas, não cobre o painel de eventos
    if (x + cw > limit) x = v.x - cw - 24;
    if (W < 860) {
      x = Math.min(Math.max(12, v.x - cw / 2), W - cw - 12);
      // acima do veículo, mas sem descer sobre o título
      y = Math.max(76, Math.min(v.y - ch - 22, $(".hero__content").offsetTop - ch - 6));
    }
    else {
      // nunca cobre o título nem o texto: se não couber ao lado, vai para cima (ou para baixo) do veículo
      var txtR = textRight() + 20;
      if (x < txtR) {
        x = Math.min(Math.max(txtR, v.x - cw / 2), limit - cw);
        y = v.y - ch - 26;
        if (y < 80) y = v.y + 26;
      } else if (y < 80) y = v.y + 22;
    }
    if (y + ch > H - 70) y = H - 70 - ch;
    cardX = x; cardY = y;
    vcard.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
    vcard.classList.add("is-on");
  }

  // borda direita real do título/texto (medida nas linhas de texto, não na caixa)
  var txtRCache = { w: -1, h: -1, r: 0 };
  function textRight() {
    if (txtRCache.w === W && txtRCache.h === H) return txtRCache.r;
    var hr = hero.getBoundingClientRect(), r = 0, range = document.createRange();
    $$(".hero__content h1, .hero__content .hero__sub, .hero__content .hero__ctas").forEach(function (el) {
      range.selectNodeContents(el);
      Array.prototype.forEach.call(range.getClientRects(), function (b) { r = Math.max(r, b.right - hr.left); });
    });
    txtRCache = { w: W, h: H, r: r };
    return r;
  }
  function inFreeZone(v) {
    if (W < 860) {
      // no celular: só veículos entre o topo e o título, com o cartão acima deles
      var contentTop = $(".hero__content").offsetTop;
      return v.y > 250 && v.y < contentTop - 30 && v.x > 30 && v.x < W - 30;
    }
    return v.x > W * .52 && v.x < W - 380 && v.y > 140 && v.y < H - 200;
  }
  function autoPick(now) {
    if (userPicked || W < 860 || cardHover) return; // no celular o cartão aparece só ao tocar
    if (selected && inFreeZone(selected) && now - lastAutoPick < 9000) return;
    var cands = vehicles.filter(function (v) { return inFreeZone(v) && v.off <= 0; });
    if (cands.length) { selected = pick(cands); lastAutoPick = now; }
  }

  hero.addEventListener("click", function (e) {
    if (e.target.closest("a, button, .vcard")) return;
    var r = hero.getBoundingClientRect();
    var mx = e.clientX - r.left, my = e.clientY - r.top;
    var best = null, bd = 44;
    vehicles.forEach(function (v) { var d = Math.hypot(v.x - mx, v.y - my); if (d < bd) { bd = d; best = v; } });
    if (best) { selected = best; userPicked = true; }
  });

  /* Feed de eventos */
  var feed = $("#feed");
  var hudEvents = $("#hudEvents"), hudOnline = $("#hudOnline"), clock = $("#clock");
  function timeStr(d) { d = d || new Date(); return pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds()); }
  function pushEvent(kind, v, title, detail) {
    eventsToday++;
    hudEvents.textContent = eventsToday.toLocaleString("pt-BR");
    if (!running) return;
    var li = document.createElement("li");
    li.className = "ev-" + kind;
    li.innerHTML = "<i></i><div><b></b><small></small></div><time></time>";
    li.querySelector("b").textContent = title;
    li.querySelector("small").textContent = v.plate + " · " + detail;
    li.querySelector("time").textContent = timeStr().slice(0, 5);
    feed.insertBefore(li, feed.firstChild);
    while (feed.children.length > 7) feed.removeChild(feed.lastChild);
  }

  var RANDOM_EVENTS = [
    function () { var v = pick(vehicles.filter(function (x) { return x.off <= 0 && !x.blocked; })); if (!v) return; v.alert = rand(3, 5); pushEvent("alert", v, "Excesso de velocidade", Math.round(rand(88, 118)) + " km/h"); },
    function () { var v = pick(vehicles.filter(function (x) { return x.off <= 0 && x !== selected && !x.blocked; })); if (!v) return; v.off = rand(6, 14); pushEvent("off", v, "Ignição desligada", "parada registrada"); },
    function () { pushEvent("live", pick(vehicles), "Posição atualizada", "GPS fixado · " + Math.floor(rand(7, 14)) + " satélites"); },
    function () { pushEvent("alert", pick(vehicles), "Bateria baixa", "tensão " + rand(10.8, 11.6).toFixed(1) + " V"); },
    function () { pushEvent("live", pick(vehicles), "Comando executado", "bloqueio confirmado"); }
  ];
  var nextEvent = 1.2;

  function frame(ts) {
    if (!last) last = ts;
    var dt = Math.min((ts - last) / 1000, .05);
    last = ts;
    if (running) {
      update(dt);
      nextEvent -= dt;
      if (nextEvent <= 0) { pick(RANDOM_EVENTS)(); nextEvent = rand(1.3, 3); }
      autoPick(ts);
      draw();
      updateCard(dt);
    }
    requestAnimationFrame(frame);
  }

  function stats() {
    hudOnline.textContent = vehicles.filter(function (v) { return v.off <= 0; }).length;
    clock.textContent = timeStr();
  }

  buildCity();
  hudEvents.textContent = eventsToday.toLocaleString("pt-BR");
  if (reduce) {
    for (var s = 0; s < 240; s++) update(1 / 30);
    autoPick(0); draw(); updateCard(); stats();
    running = false;
  } else {
    // eventos iniciais para o feed não começar vazio
    for (var k = 0; k < 4; k++) pick(RANDOM_EVENTS)();
    requestAnimationFrame(frame);
    setInterval(stats, 1000);
    stats();
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { running = en[0].isIntersecting && !document.hidden; last = 0; }, { threshold: 0 }).observe(hero);
    }
    document.addEventListener("visibilitychange", function () { running = !document.hidden; last = 0; });
  }
  var resizeT;
  var lastW = window.innerWidth;
  window.addEventListener("resize", function () {
    clearTimeout(resizeT);
    resizeT = setTimeout(function () {
      // ignora a variação de altura da barra do navegador no celular
      if (Math.abs(window.innerWidth - lastW) < 2 && Math.abs(hero.offsetHeight - H) < 120) return;
      lastW = window.innerWidth;
      buildCity(); if (reduce) { draw(); }
    }, 200);
  });

  /* =======================================================
     2b. FITAS CRUZADAS — loop contínuo que acelera com a rolagem
     ======================================================= */
  var tracks = $$(".ribbon__track").map(function (el) {
    var kids = Array.prototype.slice.call(el.children);
    kids.forEach(function (k) { var c = k.cloneNode(true); c.setAttribute("aria-hidden", "true"); el.appendChild(c); });
    return { el: el, speed: parseFloat(el.dataset.speed) || 40, x: 0, half: 0 };
  });
  function measureTracks() { tracks.forEach(function (t) { t.half = t.el.scrollWidth / 2; }); }
  measureTracks();
  window.addEventListener("load", measureTracks);
  window.addEventListener("resize", measureTracks);
  var boost = 0, lastY = window.scrollY, rbLast = 0, rbVisible = true;
  window.addEventListener("scroll", function () {
    var dy = Math.abs(window.scrollY - lastY); lastY = window.scrollY;
    boost = Math.min(boost + dy * 0.6, 14);
  }, { passive: true });
  var ribbonsEl = $(".ribbons");
  if (ribbonsEl && "IntersectionObserver" in window) {
    new IntersectionObserver(function (en) { rbVisible = en[0].isIntersecting; }).observe(ribbonsEl);
  }
  function ribbonFrame(ts) {
    var dt = rbLast ? Math.min((ts - rbLast) / 1000, .05) : 0; rbLast = ts;
    boost *= 0.92;
    if (rbVisible) {
      tracks.forEach(function (t) {
        if (!t.half) return;
        t.x -= t.speed * (1 + boost) * dt;
        if (t.x <= -t.half) t.x += t.half;
        if (t.x > 0) t.x -= t.half;
        t.el.style.transform = "translate3d(" + t.x.toFixed(1) + "px,0,0)";
      });
    }
    requestAnimationFrame(ribbonFrame);
  }
  if (!reduce) requestAnimationFrame(ribbonFrame);

  /* =======================================================
     3. UM DIA NA CENTRAL
     ======================================================= */
  var steps = $$(".step");
  var scenes = $$(".scene");
  var sceneTime = $("#sceneTime"), sceneTitle = $("#sceneTitle");
  var sideItems = $$(".screen__side span"), lineItems = $$(".screen__line li");
  var TITLES = ["Frota", "Cercas virtuais", "Ocorrências", "Relatórios", "Financeiro"];
  function setScene(i) {
    steps.forEach(function (s, k) { s.classList.toggle("is-active", k === i); });
    scenes.forEach(function (s, k) { s.classList.toggle("is-active", k === i); });
    sceneTime.textContent = $(".step__time", steps[i]).textContent;
    sceneTitle.textContent = TITLES[i];
    sideItems.forEach(function (s, k) { s.classList.toggle("is-active", k === i); });
    lineItems.forEach(function (s, k) { s.classList.toggle("is-done", k < i); s.classList.toggle("is-active", k === i); });
  }
  if ("IntersectionObserver" in window) {
    var stepObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) setScene(+en.target.dataset.scene); });
    }, { rootMargin: window.innerWidth < 860 ? "-62% 0px -30% 0px" : "-48% 0px -48% 0px" });
    steps.forEach(function (s) { stepObs.observe(s); });
  }

  /* =======================================================
     4. CONSOLE DE COMANDOS
     ======================================================= */
  var out = $("#termOut");
  var cmdButtons = $$(".cmd");
  var stIgn = $("#stIgn"), stBlock = $("#stBlock"), stGps = $("#stGps"), stGsm = $("#stGsm");
  var blocked = false;
  function nowStamp() {
    var d = new Date();
    return String(d.getFullYear()).slice(2) + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + timeStr(d);
  }
  var COMMANDS = {
    where: { send: "WHERE#", reply: function () { return "Lat:S23.5614" + Math.floor(rand(10, 99)) + ",Lon:W46.6559" + Math.floor(rand(10, 99)) + ",Course:" + Math.floor(rand(0, 359)) + ",Speed:" + (blocked ? 0 : Math.floor(rand(18, 64))) + "km/h,DateTime:" + nowStamp(); } },
    status: { send: "STATUS#", reply: function () { return "Battery:Normal,GPRS:Link Up,GSM Signal Level:Strong,GPS:Successful positioning,ACC:" + (blocked ? "OFF" : "ON") + ",Oil:" + (blocked ? "Cut" : "Connected"); } },
    block: { send: "RELAY,1#", reply: function () { return blocked ? "Already in the state of fuel supply cut off!" : "Cut off the fuel supply: Success! Speed:0km/h."; } },
    unblock: { send: "RELAY,0#", reply: function () { return blocked ? "Restore fuel supply: Success!" : "Fuel supply already connected!"; } }
  };
  function line(cls, text) {
    var p = document.createElement("p");
    p.className = cls; p.textContent = text || "";
    out.appendChild(p);
    out.scrollTop = out.scrollHeight;
    return p;
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, reduce ? 0 : ms); }); }
  function typeInto(p, text) {
    if (reduce) { p.textContent = text; return Promise.resolve(); }
    var caret = document.createElement("span"); caret.className = "caret";
    p.appendChild(caret);
    var i = 0;
    return new Promise(function (res) {
      (function tick() {
        caret.insertAdjacentText("beforebegin", text[i]);
        i++;
        if (i < text.length) setTimeout(tick, 38); else { caret.remove(); res(); }
      })();
    });
  }
  function runCommand(key) {
    var c = COMMANDS[key];
    cmdButtons.forEach(function (b) { b.disabled = true; });
    var hint = out.querySelector(".t-dim"); if (hint && out.children.length === 1) hint.remove();
    var p = line("t-in");
    typeInto(p, c.send)
      .then(function () { return wait(250); })
      .then(function () {
        var w = line("t-dim", "aguardando resposta do equipamento");
        var dots = 0;
        var iv = setInterval(function () { dots = (dots + 1) % 4; w.textContent = "aguardando resposta do equipamento" + ".".repeat(dots); }, 220);
        return wait(1100).then(function () { clearInterval(iv); w.remove(); });
      })
      .then(function () {
        var text = c.reply();
        if (key === "block") blocked = true;
        if (key === "unblock") blocked = false;
        line("t-out", "← " + timeStr());
        line("t-res", text);
        stIgn.textContent = blocked ? "desligada" : "ligada";
        stBlock.textContent = blocked ? "ativo" : "inativo";
        stBlock.className = blocked ? "is-hot" : "";
        stGps.className = key === "where" ? "is-ok" : "";
        stGsm.className = key === "status" ? "is-ok" : "";
        cmdButtons.forEach(function (b) { b.disabled = false; });
      });
  }
  var userTouched = false;
  cmdButtons.forEach(function (b) { b.addEventListener("click", function () { userTouched = true; runCommand(b.dataset.cmd); }); });

  // estrada: o veículo anda e para de verdade quando o bloqueio é confirmado
  var road = $(".road"), lane = $(".road__lane"), far = $(".road__far"), spdEl = $("#spd");
  if (road) {
    var spd = reduce ? 0 : 48, roadX = 0, roadT = 0, roadLast = 0, roadOn = false;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { roadOn = en[0].isIntersecting; }).observe(road);
      // demonstração automática na primeira vez que o terminal aparece
      var demoObs = new IntersectionObserver(function (en) {
        if (!en[0].isIntersecting) return;
        demoObs.disconnect();
        setTimeout(function () { if (!userTouched && out.children.length === 1) runCommand("where"); }, 700);
      }, { threshold: .6 });
      demoObs.observe($(".term"));
    }
    var roadFrame = function (ts) {
      var dt = roadLast ? Math.min((ts - roadLast) / 1000, .05) : 0; roadLast = ts; roadT += dt;
      if (roadOn) {
        var target = blocked ? 0 : 48 + Math.sin(roadT * .7) * 7;
        spd += (target - spd) * Math.min(1, dt * (blocked ? 1.1 : .8));
        if (spd < .4 && blocked) spd = 0;
        roadX -= spd * dt * 9;
        lane.style.backgroundPosition = roadX.toFixed(1) + "px 0";
        far.style.backgroundPosition = (roadX * .25).toFixed(1) + "px 100%";
        spdEl.textContent = Math.round(spd);
        road.classList.toggle("is-moving", spd > 1);
        road.classList.toggle("is-blocked", blocked && spd === 0);
      }
      requestAnimationFrame(roadFrame);
    };
    if (!reduce) requestAnimationFrame(roadFrame);
    else { spdEl.textContent = "0"; }
  }

  /* =======================================================
     5. WHITE-LABEL
     ======================================================= */
  var phone = $("#phone");
  var brandName = $("#brandName"), appName = $("#appName"), appLogo = $("#appLogo"), brandTag = $("#brandTag");
  function slug(s) {
    return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "") || "suamarca";
  }
  brandName.addEventListener("input", function () {
    var v = brandName.value.trim() || "Sua Marca";
    appName.textContent = v;
    appLogo.textContent = v.charAt(0).toUpperCase();
    brandTag.textContent = "app." + slug(v) + ".com.br";
  });
  $$(".sw").forEach(function (sw) {
    sw.addEventListener("click", function () {
      $$(".sw").forEach(function (o) { o.classList.remove("is-on"); o.setAttribute("aria-checked", "false"); });
      sw.classList.add("is-on"); sw.setAttribute("aria-checked", "true");
      phone.style.setProperty("--brand", sw.dataset.c);
    });
  });
  $$(".toggle button").forEach(function (b) {
    b.addEventListener("click", function () {
      $$(".toggle button").forEach(function (o) { o.classList.remove("is-on"); o.setAttribute("aria-checked", "false"); });
      b.classList.add("is-on"); b.setAttribute("aria-checked", "true");
      phone.classList.toggle("is-dark", b.dataset.theme === "dark");
    });
  });

  /* =======================================================
     6. FORMULÁRIO → WHATSAPP
     ======================================================= */
  var form = $("#leadForm");
  var tel = $("#fTel");
  tel.addEventListener("input", function () {
    var d = tel.value.replace(/\D/g, "").slice(0, 11), o = d;
    if (d.length > 2) o = "(" + d.slice(0, 2) + ") " + d.slice(2);
    if (d.length > 6) o = "(" + d.slice(0, 2) + ") " + d.slice(2, d.length - 4) + "-" + d.slice(-4);
    tel.value = o;
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var firstBad = null;
    function check(el, ok) { el.closest(".f").classList.toggle("has-error", !ok); if (!ok && !firstBad) firstBad = el; }
    check($("#fNome"), $("#fNome").value.trim().length > 1);
    check($("#fEmpresa"), $("#fEmpresa").value.trim().length > 1);
    check(tel, tel.value.replace(/\D/g, "").length >= 10);
    var frota = form.querySelector("input[name=frota]:checked");
    check(form.querySelector("input[name=frota]"), !!frota);
    if (firstBad) { firstBad.focus(); return; }
    var msg = "Olá! Quero agendar uma demonstração da WalkSAT.\n\n" +
      "*Nome:* " + $("#fNome").value.trim() + "\n" +
      "*Empresa:* " + $("#fEmpresa").value.trim() + "\n" +
      "*WhatsApp:* " + tel.value + "\n" +
      "*Veículos monitorados:* " + frota.value;
    window.open("https://api.whatsapp.com/send?phone=" + WHATSAPP + "&text=" + encodeURIComponent(msg), "_blank", "noopener");
  });
  form.addEventListener("input", function (e) { var f = e.target.closest(".f"); if (f) f.classList.remove("has-error"); });
  form.addEventListener("change", function (e) { var f = e.target.closest(".f"); if (f) f.classList.remove("has-error"); });

  $("#year").textContent = new Date().getFullYear();

  /* =======================================================
     MÓDULOS — prévia ao vivo
     ======================================================= */
  /* =======================================================
     VIDEOTELEMETRIA — câmeras, detecções e alertas simulados
     ======================================================= */
  var vwall = $(".vwall");
  if (vwall) {
    var vwMainImg = $("#vwMainImg"), vwMainCh = $("#vwMainCh"), vwDet = $("#vwDet");
    var vwCh2Img = $("#vwCh2Img"), vwCh2 = $("#vwCh2");
    var vwAlerts = $("#vwAlerts"), vwRec = $("#vwRec"), vwNow = $("#vwNow"), vwClock = $("#vwClock");
    var vMain = $(".vtile--main"), vEvBtns = $$(".vev"), vUser = false, vAutoT = null, vAutoI = 0;
    var DMS = "CH2 · Motorista (DMS)", ADAS = "CH1 · Frontal (ADAS)";
    // box = [esquerda, topo, largura, altura] em % da imagem 16:9
    var VEV = {
      fadiga: { ch: DMS, img: "cabine", title: "Fadiga", sub: "olhos fechados por 2,1 s", box: [26, 22, 19, 38], label: "Fadiga" },
      celular: { ch: DMS, img: "celular", title: "Uso de celular", sub: "celular na mão ao volante", box: [48, 58, 13, 17], label: "Celular" },
      colisao: { ch: ADAS, img: "frontal", title: "Colisão frontal", sub: "1,2 s do veículo à frente", box: [21.5, 22, 16, 20], label: "Colisão frontal · 1,2 s" },
      faixa: { ch: ADAS, img: "frontal", title: "Saída de faixa", sub: "mudança de faixa sem sinalizar", lane: true }
    };
    var VORDER = ["colisao", "fadiga", "faixa", "celular"];
    var nowPos = function () { var d = new Date(); return (d.getHours() * 60 + d.getMinutes()) / 1440 * 100; };
    var vwTick = function () { vwClock.textContent = timeStr(); vwNow.style.left = nowPos() + "%"; };
    vwTick(); setInterval(vwTick, 1000);

    var vwFire = function (key) {
      var e = VEV[key];
      vEvBtns.forEach(function (b) { b.classList.toggle("is-on", b.dataset.ev === key); });
      // a câmera do evento vai para o quadro grande; a outra vai para o lado
      vwMainImg.src = "assets/cam/" + e.img + ".jpg";
      vwMainCh.textContent = e.ch;
      var dms = e.ch === DMS;
      vwCh2Img.src = "assets/cam/" + (dms ? "frontal" : "cabine") + ".jpg";
      vwCh2.textContent = dms ? ADAS : DMS;
      vwDet.innerHTML = e.lane
        ? '<svg viewBox="0 0 100 56" preserveAspectRatio="none"><path class="vdet__lane" d="M29 41 L37 24.6"/><path class="vdet__lane" d="M75 39 L59 23.5"/></svg><span class="vdet__tag">⟵ Saída de faixa</span>'
        : '<span class="vdet__box" style="left:' + e.box[0] + '%;top:' + e.box[1] + '%;width:' + e.box[2] + '%;height:' + e.box[3] + '%"><b>' + e.label + "</b></span>";
      vMain.classList.remove("is-alert"); void vMain.offsetWidth; vMain.classList.add("is-alert");

      // alerta na lista, com foto do momento
      var empty = $(".vwall__empty", vwAlerts); if (empty) empty.remove();
      var row = document.createElement("div");
      row.className = "valert";
      row.innerHTML = '<img alt="" width="74" height="42" /><div><b></b><small></small></div><span class="valert__media"><span>Foto</span><span>Vídeo</span></span>';
      $("img", row).src = "assets/cam/" + e.img + ".jpg";
      $("b", row).textContent = e.title;
      $("small", row).textContent = "BRT-6D21 · " + timeStr().slice(0, 5) + " · " + e.sub;
      vwAlerts.insertBefore(row, vwAlerts.firstChild);
      while (vwAlerts.children.length > 3) vwAlerts.removeChild(vwAlerts.lastChild);

      // marca na linha de gravações
      var mark = document.createElement("i");
      mark.style.left = Math.max(1, nowPos() - rand(0, 5)) + "%";
      vwRec.appendChild(mark);
      var marks = $$("i:not(.vrec__now)", vwRec);
      if (marks.length > 8) marks[0].remove();
    };

    vEvBtns.forEach(function (b) {
      b.addEventListener("click", function () {
        vUser = true; clearInterval(vAutoT);
        vwFire(b.dataset.ev);
        if (window.innerWidth < 861) vwall.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
      });
    });
    // demonstração automática enquanto a seção está na tela (para quando a pessoa clica)
    if ("IntersectionObserver" in window && !reduce) {
      new IntersectionObserver(function (en) {
        clearInterval(vAutoT);
        if (en[0].isIntersecting && !vUser) {
          if (!$(".valert", vwAlerts)) vwFire(VORDER[vAutoI++ % VORDER.length]);
          vAutoT = setInterval(function () { if (!vUser) vwFire(VORDER[vAutoI++ % VORDER.length]); }, 3800);
        }
      }, { threshold: .35 }).observe(vwall);
    }
  }

  var modItems = $$(".mods__list li"), modViews = $$(".mv");
  var modNum = $("#modNum"), modName = $("#modName"), modCur = -1;
  function setMod(i) {
    if (i === modCur) return; modCur = i;
    modItems.forEach(function (li, k) { li.classList.toggle("is-active", k === i); });
    modViews.forEach(function (v, k) {
      v.classList.toggle("is-active", false);
      if (k === i) { void v.offsetWidth; v.classList.add("is-active"); }
    });
    if (modNum) modNum.textContent = pad(i + 1);
    if (modName) modName.textContent = $("h3", modItems[i]).textContent;
  }
  modItems.forEach(function (li, k) {
    li.addEventListener("mouseenter", function () { setMod(k); });
    li.addEventListener("focus", function () { setMod(k); });
    li.addEventListener("click", function () { setMod(k); });
  });
  if (modItems.length) {
    setMod(0);
    if ("IntersectionObserver" in window && window.innerWidth >= 861) {
      var modObs = new IntersectionObserver(function (en) {
        en.forEach(function (e) { if (e.isIntersecting) setMod(modItems.indexOf(e.target)); });
      }, { rootMargin: "-45% 0px -45% 0px" });
      modItems.forEach(function (li) { modObs.observe(li); });
    }
  }

  /* =======================================================
     COMO COMEÇA — cena que avança com a rolagem (desktop)
     ou sozinha (celular)
     ======================================================= */
  var startSec = $("#comeca");
  if (startSec) {
    var stSteps = $$(".start__steps li"), stViews = $$(".sv"), stCur = -1;
    var swTitle = $("#swTitle"), swStep = $("#swStep");
    var ST_TITLES = ["Conversa", "Sua marca", "No ar"];
    var countUp = function () {
      $$(".imp__row b", stViews[1]).forEach(function (b, k) {
        var to = +b.dataset.to, t0 = null, delay = 500 + k * 200;
        if (reduce) { b.textContent = to.toLocaleString("pt-BR"); return; }
        b.textContent = "0";
        var step = function (ts) {
          if (stCur !== 1) return;
          if (t0 === null) t0 = ts + delay;
          var p = Math.max(0, Math.min(1, (ts - t0) / 1200));
          b.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))).toLocaleString("pt-BR");
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    };
    var setStart = function (i) {
      if (i === stCur) return; stCur = i;
      stSteps.forEach(function (li, k) { li.classList.toggle("is-active", k === i); li.classList.toggle("is-done", k < i); });
      stViews.forEach(function (v, k) {
        v.classList.remove("is-active");
        if (k === i) {
          // reinicia as animações da cena
          $$("*", v).forEach(function (el) { el.style.animation = "none"; });
          void v.offsetWidth;
          $$("*", v).forEach(function (el) { el.style.animation = ""; });
          v.classList.add("is-active");
        }
      });
      swTitle.textContent = ST_TITLES[i]; swStep.textContent = i + 1;
      if (i === 1) countUp();
    };
    var setBars = function (i, p) {
      stSteps.forEach(function (li, k) { li.style.setProperty("--p", k < i ? 1 : k === i ? p : 0); });
    };
    var pinMQ = window.matchMedia("(min-width: 861px) and (min-height: 700px)");
    var pinned = false, autoP = 0, autoLast = 0, stVisible = false;
    var applyMode = function () {
      pinned = pinMQ.matches && !reduce;
      startSec.classList.toggle("is-pinned", pinned);
    };
    applyMode();
    if (pinMQ.addEventListener) pinMQ.addEventListener("change", applyMode);
    setStart(0); setBars(0, 0);

    var onStartScroll = function () {
      if (!pinned) return;
      var r = startSec.getBoundingClientRect();
      var total = r.height - window.innerHeight;
      var p = Math.max(0, Math.min(1, -r.top / total));
      var x = p * 3.15, i = Math.min(2, Math.floor(x));
      setStart(i);
      setBars(i, Math.min(1, x - i));
    };
    window.addEventListener("scroll", onStartScroll, { passive: true });
    window.addEventListener("resize", onStartScroll);
    onStartScroll();

    // celular / telas baixas: avança sozinho enquanto está visível
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { stVisible = en[0].isIntersecting; }, { threshold: .35 }).observe($(".start__stage"));
    }
    var autoFrame = function (ts) {
      var dt = autoLast ? Math.min((ts - autoLast) / 1000, .05) : 0; autoLast = ts;
      if (!pinned && stVisible && !reduce) {
        autoP += dt / 5.5;
        if (autoP >= 1) { autoP = 0; setStart((stCur + 1) % 3); }
        setBars(stCur, autoP);
      }
      requestAnimationFrame(autoFrame);
    };
    requestAnimationFrame(autoFrame);

    stSteps.forEach(function (li, k) {
      li.addEventListener("click", function () {
        if (pinned) {
          // leva a rolagem até o passo escolhido
          var top = startSec.getBoundingClientRect().top + window.scrollY;
          var total = startSec.offsetHeight - window.innerHeight;
          window.scrollTo({ top: top + total * ((k + .15) / 3.15), behavior: reduce ? "auto" : "smooth" });
        } else { autoP = 0; setStart(k); setBars(k, 0); }
      });
      li.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); li.click(); } });
    });
  }

  /* relógio do rodapé (horário de São Paulo) */
  var footClock = $("#footClock");
  if (footClock) {
    var fmt;
    try { fmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit" }); } catch (e) { fmt = null; }
    var tickFoot = function () { footClock.textContent = "São Paulo · " + (fmt ? fmt.format(new Date()) : timeStr()); };
    tickFoot(); setInterval(tickFoot, 1000);
  }
})();
