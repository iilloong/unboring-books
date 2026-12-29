/* ==========================================================================
   《自私的基因》第 05 章 · 3 座实时演化博弈仿真仪
   - LAB 5A: 单局收益解剖与均衡交点仪（Hawk–Dove Payoff Intersection）
   - LAB 5B: 5 策略空间生态竞技场 + 复制子动力学轨迹（H / D / R / B / Bg）
   - LAB 5C: 消耗战出价锦标赛（War of Attrition vs Exponential ESS）
   ========================================================================== */
(function () {
  "use strict";

  var COLORS = {
    bg: "#0c1210",
    grid: "#1b2822",
    axis: "#4b6658",
    text: "#d6e2db",
    muted: "#8ea398",
    H: "#f26b5b",
    D: "#52d1a0",
    R: "#f2b349",
    B: "#b78bfa",
    Bg: "#5eb8e8",
    gold: "#f2b349"
  };

  function setupHiDPI(canvas, logicalW, logicalH) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var tw = Math.round(logicalW * dpr);
    var th = Math.round(logicalH * dpr);
    if (canvas.width !== tw) canvas.width = tw;
    if (canvas.height !== th) canvas.height = th;
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function fmtSigned(n, digits) {
    var d = typeof digits === "number" ? digits : 1;
    var s = n.toFixed(d);
    if (n > 0.0001) return "+" + s;
    if (n < -0.0001) return "−" + Math.abs(n).toFixed(d);
    return d > 0 ? "0." + "0".repeat(d) : "0";
  }

  /* ========================================================================
     LAB 5A: Hawk–Dove Payoff Matrix & Intersection Plot
     ======================================================================== */
  var lab5a = (function () {
    var cv = document.getElementById("cv-5a");
    if (!cv) return null;

    var sV = document.getElementById("s5a-v");
    var sC = document.getElementById("s5a-c");
    var sT = document.getElementById("s5a-t");
    var sP = document.getElementById("s5a-p");
    var oV = document.getElementById("o5a-v");
    var oC = document.getElementById("o5a-c");
    var oT = document.getElementById("o5a-t");
    var oP = document.getElementById("o5a-p");

    var mHH = document.getElementById("m5a-hh");
    var mHD = document.getElementById("m5a-hd");
    var mDH = document.getElementById("m5a-dh");
    var mDD = document.getElementById("m5a-dd");

    var tPstar = document.getElementById("t5a-pstar");
    var tRegime = document.getElementById("t5a-regime");
    var tEH = document.getElementById("t5a-eh");
    var tED = document.getElementById("t5a-ed");
    var tAvg = document.getElementById("t5a-avg");
    var tGap = document.getElementById("t5a-gap");
    var coach = document.getElementById("coach-5a");
    var verdict = document.getElementById("verdict-5a");
    var presetBtns = document.querySelectorAll("[data-5a-preset]");

    var state = { V: 50, C: 100, T: 10, p: 0.58 };
    var PRESETS = {
      dawkins: { V: 50, C: 100, T: 10, p: 58 },
      costly: { V: 30, C: 150, T: 10, p: 29 },
      allhawk: { V: 80, C: 40, T: 10, p: 50 },
      textbook: { V: 50, C: 100, T: 0, p: 50 }
    };

    function setCell(el, val) {
      if (!el) return;
      el.textContent = fmtSigned(val, 1);
      el.className = val > 0.05 ? "pos" : (val < -0.05 ? "neg" : "neu");
    }

    function draw() {
      var V = state.V, C = state.C, T = state.T, p = state.p;
      var hh = (V - C) / 2;
      var hd = V;
      var dh = 0;
      var dd = V / 2 - T;

      var allHawk = V >= C;
      var pStar = allHawk ? 1 : Math.min(1, Math.max(0, (V + 2 * T) / (C + 2 * T)));
      var eH = p * hh + (1 - p) * hd;
      var eD = p * dh + (1 - p) * dd;
      var eStar = allHawk ? hh : (1 - pStar) * dd;

      // Update outputs & matrix
      if (oV) oV.textContent = "+" + V;
      if (oC) oC.textContent = "−" + C;
      if (oT) oT.textContent = "−" + T;
      if (oP) oP.textContent = Math.round(p * 100) + "%";

      setCell(mHH, hh);
      setCell(mHD, hd);
      setCell(mDH, dh);
      setCell(mDD, dd);

      if (tPstar) tPstar.textContent = allHawk ? "100% 纯鹰" : (pStar * 100).toFixed(1) + "%";
      if (tRegime) {
        if (allHawk) tRegime.textContent = "V ≥ C：交点消失，纯鹰独霸";
        else if (V === 50 && C === 100 && T === 10) tRegime.textContent = "道金斯经典解：7/12 鹰 + 5/12 鸽";
        else tRegime.textContent = "稳定混合 ESS（鸽占 " + ((1 - pStar) * 100).toFixed(1) + "%）";
      }
      if (tEH) tEH.textContent = fmtSigned(eH, 1);
      if (tED) tED.textContent = fmtSigned(eD, 1);
      if (tAvg) tAvg.textContent = fmtSigned(eStar, 2);
      if (tGap) {
        if (eStar < 0) tGap.textContent = "警告：均衡已跌入负收益内耗！";
        else tGap.textContent = "全鸽和平均益：" + fmtSigned(dd, 1);
      }

      if (coach) {
        if (allHawk) {
          coach.textContent = "交点已消失！此时即便鹰遇鹰也能净赚 " + fmtSigned(hh, 1) + "，红线全程压在绿线上方，鸽派在任何比例下都无法存活。";
        } else if (eStar < 0) {
          coach.textContent = "注意看均衡均益 " + fmtSigned(eStar, 2) + "：对峙耗损 T 已超过 V/2，全员都在亏本，却依然无法摆脱鹰派入侵。";
        } else if (p < pStar - 0.03) {
          coach.textContent = "当前 p = " + Math.round(p * 100) + "% 位于均衡点左侧：鹰派期望高出鸽派 " + fmtSigned(eH - eD, 1) + "，下一代鹰派将向右扩张。";
        } else if (p > pStar + 0.03) {
          coach.textContent = "当前 p = " + Math.round(p * 100) + "% 位于均衡点右侧：鹰派互相重伤拉低均值，鸽派领先 " + fmtSigned(eD - eH, 1) + "，种群将向左回调。";
        } else {
          coach.textContent = "恰好停在均衡交点 p* ≈ " + (pStar * 100).toFixed(1) + "%：红绿收益打平（" + fmtSigned(eStar, 2) + "），任何偏离都会被自然选择拉回此处。";
        }
      }
      if (verdict) {
        verdict.textContent = allHawk
          ? "当奖赏压过重伤代价（V ≥ C），克制彻底失去生存空间，纯鹰派独占种群。"
          : "重伤高于奖赏时，鹰鸽锁死在 p*=" + (pStar * 100).toFixed(1) + "%，均益 " + fmtSigned(eStar, 2) + " 明显低于全鸽的 " + fmtSigned(dd, 1) + "。";
      }

      // Draw Canvas
      var W = 800, H = 330;
      var ctx = setupHiDPI(cv, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var pad = { l: 64, r: 34, t: 30, b: 54 };
      var gw = W - pad.l - pad.r;
      var gh = H - pad.t - pad.b;

      var yMin = Math.min(-40, hh - 15, dd - 15);
      var yMax = Math.max(60, hd + 15);
      // Nice bounds
      yMin = Math.floor(yMin / 20) * 20;
      yMax = Math.ceil(yMax / 20) * 20;

      function xOf(prob) { return pad.l + prob * gw; }
      function yOf(val) { return pad.t + (1 - (val - yMin) / (yMax - yMin)) * gh; }

      // Grid lines
      ctx.lineWidth = 1;
      ctx.font = "11px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      var yStep = (yMax - yMin) > 160 ? 40 : 20;
      for (var yv = yMin; yv <= yMax; yv += yStep) {
        var py = yOf(yv);
        ctx.strokeStyle = yv === 0 ? "#425f51" : COLORS.grid;
        ctx.setLineDash(yv === 0 ? [5, 4] : []);
        ctx.beginPath();
        ctx.moveTo(pad.l, py);
        ctx.lineTo(W - pad.r, py);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = yv === 0 ? COLORS.text : COLORS.muted;
        ctx.fillText(yv > 0 ? "+" + yv : String(yv), pad.l - 10, py);
      }

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (var px = 0; px <= 10; px += 2) {
        var frac = px / 10;
        var xx = xOf(frac);
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath();
        ctx.moveTo(xx, pad.t);
        ctx.lineTo(xx, H - pad.b);
        ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.fillText((px * 10) + "%", xx, H - pad.b + 10);
      }

      // Axes frame
      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(pad.l, pad.t);
      ctx.lineTo(pad.l, H - pad.b);
      ctx.lineTo(W - pad.r, H - pad.b);
      ctx.stroke();

      // Axis titles
      ctx.fillStyle = COLORS.muted;
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("种群中鹰派占比 p（从全鸽 0% 到全鹰 100%）", pad.l + gw / 2, H - 16);

      // All-Dove Utopia reference line
      var yUtopia = yOf(dd);
      ctx.strokeStyle = "rgba(242, 179, 73, 0.38)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pad.l, yUtopia);
      ctx.lineTo(W - pad.r, yUtopia);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.gold;
      ctx.font = "11px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText("全鸽和平均益 " + fmtSigned(dd, 1), W - pad.r - 4, yUtopia - 4);

      // Shaded regions between curves
      if (!allHawk) {
        var xStar = xOf(pStar);
        var yStar = yOf(eStar);
        // Left of p*: Hawk wins
        ctx.fillStyle = "rgba(242, 107, 91, 0.08)";
        ctx.beginPath();
        ctx.moveTo(xOf(0), yOf(hd));
        ctx.lineTo(xStar, yStar);
        ctx.lineTo(xOf(0), yOf(dd));
        ctx.closePath();
        ctx.fill();
        // Right of p*: Dove wins
        ctx.fillStyle = "rgba(82, 209, 160, 0.08)";
        ctx.beginPath();
        ctx.moveTo(xStar, yStar);
        ctx.lineTo(xOf(1), yOf(dh));
        ctx.lineTo(xOf(1), yOf(hh));
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = "rgba(242, 107, 91, 0.09)";
        ctx.beginPath();
        ctx.moveTo(xOf(0), yOf(hd));
        ctx.lineTo(xOf(1), yOf(hh));
        ctx.lineTo(xOf(1), yOf(dh));
        ctx.lineTo(xOf(0), yOf(dd));
        ctx.closePath();
        ctx.fill();
      }

      // Hawk line
      ctx.strokeStyle = COLORS.H;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(xOf(0), yOf(hd));
      ctx.lineTo(xOf(1), yOf(hh));
      ctx.stroke();

      // Dove line
      ctx.strokeStyle = COLORS.D;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(xOf(0), yOf(dd));
      ctx.lineTo(xOf(1), yOf(dh));
      ctx.stroke();

      // Current p vertical probe line
      var curX = xOf(p);
      ctx.strokeStyle = "rgba(232, 239, 233, 0.35)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(curX, pad.t);
      ctx.lineTo(curX, H - pad.b);
      ctx.stroke();
      ctx.setLineDash([]);

      // Gap bar between E(H) and E(D) at current p
      ctx.strokeStyle = eH >= eD ? COLORS.H : COLORS.D;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(curX, yOf(eH));
      ctx.lineTo(curX, yOf(eD));
      ctx.stroke();

      // Dots at current p
      ctx.fillStyle = COLORS.H;
      ctx.beginPath();
      ctx.arc(curX, yOf(eH), 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.D;
      ctx.beginPath();
      ctx.arc(curX, yOf(eD), 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Equilibrium point & flow arrows
      var eqX = xOf(pStar);
      var eqY = yOf(eStar);
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(eqX, eqY);
      ctx.lineTo(eqX, H - pad.b);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = COLORS.bg;
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(eqX, eqY, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Directional evolutionary flow arrows along bottom
      var arrowY = H - pad.b - 12;
      function drawArrow(x1, x2, color, label) {
        if (Math.abs(x2 - x1) < 34) return;
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x1, arrowY);
        ctx.lineTo(x2, arrowY);
        ctx.stroke();
        var dir = x2 > x1 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(x2, arrowY);
        ctx.lineTo(x2 - dir * 8, arrowY - 4.5);
        ctx.lineTo(x2 - dir * 8, arrowY + 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.font = "11px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(label, (x1 + x2) / 2, arrowY - 5);
      }

      if (allHawk) {
        drawArrow(pad.l + 30, W - pad.r - 20, COLORS.H, "全区间鹰派扩张 → 纯鹰 ESS");
      } else {
        drawArrow(pad.l + 18, eqX - 18, COLORS.H, "鹰扩张 →");
        drawArrow(W - pad.r - 18, eqX + 18, COLORS.D, "← 鸽反超");
      }

      // Legend top right
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.H;
      ctx.fillText("━ 鹰派期望 E(H)", pad.l + 12, pad.t + 10);
      ctx.fillStyle = COLORS.D;
      ctx.fillText("━ 鸽派期望 E(D)", pad.l + 132, pad.t + 10);
      ctx.fillStyle = COLORS.gold;
      ctx.fillText("◎ ESS 平衡点 p*=" + (allHawk ? "100%" : (pStar * 100).toFixed(1) + "%"), pad.l + 252, pad.t + 10);
    }

    function applyPreset(name, markTried) {
      var cfg = PRESETS[name];
      if (!cfg) return;
      state.V = cfg.V; state.C = cfg.C; state.T = cfg.T; state.p = cfg.p / 100;
      if (sV) sV.value = cfg.V;
      if (sC) sC.value = cfg.C;
      if (sT) sT.value = cfg.T;
      if (sP) sP.value = cfg.p;
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-5a-preset") === name);
      }
      draw();
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-5a");
    }

    function bindSlider(el, key, isPct) {
      if (!el) return;
      el.addEventListener("input", function () {
        var val = parseFloat(el.value);
        state[key] = isPct ? val / 100 : val;
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        draw();
        if (window.Unboring) window.Unboring.markLabTried("lab-5a");
      });
    }

    bindSlider(sV, "V", false);
    bindSlider(sC, "C", false);
    bindSlider(sT, "T", false);
    bindSlider(sP, "p", true);

    for (var i = 0; i < presetBtns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-5a-preset"), true);
        });
      })(presetBtns[i]);
    }

    window.addEventListener("resize", draw);
    draw();

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     LAB 5B: 5-Strategy Spatial Arena + Replicator Dynamics
     ======================================================================== */
  var lab5b = (function () {
    var cvArena = document.getElementById("cv-5b-arena");
    var cvChart = document.getElementById("cv-5b-chart");
    if (!cvArena || !cvChart) return null;

    var KEYS = ["H", "D", "R", "B", "Bg"];
    var NAMES = { H: "鹰派", D: "鸽派", R: "报复者", B: "欺凌者", Bg: "领地主" };

    var chks = {
      H: document.getElementById("chk-H"),
      D: document.getElementById("chk-D"),
      R: document.getElementById("chk-R"),
      B: document.getElementById("chk-B"),
      Bg: document.getElementById("chk-Bg")
    };
    var sV = document.getElementById("s5b-v");
    var sC = document.getElementById("s5b-c");
    var sT = document.getElementById("s5b-t");
    var oV = document.getElementById("o5b-v");
    var oC = document.getElementById("o5b-c");
    var oT = document.getElementById("o5b-t");

    var btnPlay = document.getElementById("btn-5b-play");
    var btnStep = document.getElementById("btn-5b-step");
    var btnMutH = document.getElementById("btn-5b-mut-h");
    var btnMutD = document.getElementById("btn-5b-mut-d");
    var btnReset = document.getElementById("btn-5b-reset");
    var presetBtns = document.querySelectorAll("[data-5b-preset]");

    var tGen = document.getElementById("t5b-gen");
    var tStatus = document.getElementById("t5b-status");
    var tDom = document.getElementById("t5b-dom");
    var tAvg = document.getElementById("t5b-avg");
    var tRef = document.getElementById("t5b-ref");
    var tFight = document.getElementById("t5b-fight");
    var coach = document.getElementById("coach-5b");
    var verdict = document.getElementById("verdict-5b");

    var params = { V: 50, C: 100, T: 10 };
    var shares = { H: 0.5, D: 0.5, R: 0, B: 0, Bg: 0 };
    var initialShares = { H: 0.5, D: 0.5, R: 0, B: 0, Bg: 0 };
    var gen = 0;
    var stopGen = 120;
    var history = [];
    var running = false;
    var rafId = null;
    var lastStepAt = 0;

    // Spatial Arena entities (72 organisms + encounter flashes)
    var AGENTS_N = 72;
    var agents = [];
    var flashes = [];
    var ARENA_W = 380, ARENA_H = 330;

    function buildPayoffMatrix(V, C, T) {
      var hh = (V - C) / 2;
      var dd = V / 2 - T;
      return {
        H:  { H: hh,          D: V,               R: hh,                  B: V,          Bg: (3 * V - C) / 4 },
        D:  { H: 0,           D: dd,              R: dd,                  B: 0,          Bg: V / 4 - T / 2 },
        R:  { H: hh,          D: dd,              R: dd,                  B: V,          Bg: (2 * V - C - 2 * T) / 4 },
        B:  { H: 0,           D: V,               R: 0,                   B: V / 2 - 1,  Bg: V / 2 },
        Bg: { H: (V - C) / 4, D: 3 * V / 4 - T / 2, R: (2 * V - C - 2 * T) / 4, B: V / 2, Bg: V / 2 }
      };
    }

    function fightProbability(a, b) {
      // Probability an encounter between a and b escalates into costly physical combat
      if (a === "H" && b === "H") return 1;
      if ((a === "H" && b === "R") || (a === "R" && b === "H")) return 1;
      if ((a === "H" && b === "Bg") || (a === "Bg" && b === "H")) return 0.5;
      if ((a === "R" && b === "Bg") || (a === "Bg" && b === "R")) return 0.5;
      return 0;
    }

    function computeMetrics() {
      var M = buildPayoffMatrix(params.V, params.C, params.T);
      var fit = {};
      var avg = 0;
      var fightRate = 0;
      for (var i = 0; i < KEYS.length; i++) {
        var k = KEYS[i];
        var f = 0;
        for (var j = 0; j < KEYS.length; j++) {
          var l = KEYS[j];
          f += shares[l] * M[k][l];
          fightRate += shares[k] * shares[l] * fightProbability(k, l);
        }
        fit[k] = f;
        avg += shares[k] * f;
      }
      return { fit: fit, avg: avg, fightRate: fightRate, M: M };
    }

    function normalizeShares(obj) {
      var sum = 0;
      for (var i = 0; i < KEYS.length; i++) {
        obj[KEYS[i]] = Math.max(0, obj[KEYS[i]] || 0);
        sum += obj[KEYS[i]];
      }
      if (sum <= 0) {
        obj.H = 0.5; obj.D = 0.5; sum = 1;
      }
      for (var j = 0; j < KEYS.length; j++) obj[KEYS[j]] /= sum;
    }

    function syncAgentsToShares() {
      if (agents.length === 0) {
        for (var i = 0; i < AGENTS_N; i++) {
          var ang = Math.random() * Math.PI * 2;
          var spd = 0.55 + Math.random() * 0.7;
          agents.push({
            x: 22 + Math.random() * (ARENA_W - 44),
            y: 28 + Math.random() * (ARENA_H - 50),
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            type: "H"
          });
        }
      }
      // Assign exact counts proportionally
      var counts = {};
      var assigned = 0;
      var order = KEYS.slice();
      for (var k = 0; k < order.length; k++) {
        var c = Math.round(shares[order[k]] * AGENTS_N);
        counts[order[k]] = c;
        assigned += c;
      }
      // Fix rounding drift on largest share
      var maxK = "H";
      for (var m = 1; m < KEYS.length; m++) {
        if (shares[KEYS[m]] > shares[maxK]) maxK = KEYS[m];
      }
      counts[maxK] = Math.max(0, counts[maxK] + (AGENTS_N - assigned));

      var idx = 0;
      for (var s = 0; s < KEYS.length; s++) {
        var key = KEYS[s];
        for (var n = 0; n < counts[key] && idx < agents.length; n++) {
          agents[idx++].type = key;
        }
      }
    }

    function recordHistory() {
      var met = computeMetrics();
      history.push({
        gen: gen,
        H: shares.H, D: shares.D, R: shares.R, B: shares.B, Bg: shares.Bg,
        avg: met.avg,
        fightRate: met.fightRate
      });
      if (history.length > 130) history.shift();
      return met;
    }

    function stepReplicator(steps) {
      var n = steps || 1;
      for (var s = 0; s < n; s++) {
        var met = computeMetrics();
        // Shift fitness strictly positive to keep discrete replicator smooth & sign-exact
        var minVal = Math.min(-params.C / 2, -params.T, 0);
        var w0 = Math.abs(minVal) + 35;
        var denom = w0 + met.avg;
        if (denom <= 1) denom = 1;
        for (var i = 0; i < KEYS.length; i++) {
          var k = KEYS[i];
          if (shares[k] > 0) {
            shares[k] = shares[k] * Math.max(0.01, (w0 + met.fit[k])) / denom;
            if (shares[k] < 0.0004) shares[k] = 0;
          }
        }
        normalizeShares(shares);
        gen++;
        recordHistory();
      }
      syncAgentsToShares();
      updateTelemetry();
    }

    function updateTelemetry() {
      var met = computeMetrics();
      if (oV) oV.textContent = "+" + params.V;
      if (oC) oC.textContent = "−" + params.C;
      if (oT) oT.textContent = "−" + params.T;
      if (tGen) tGen.textContent = "第 " + gen + " 代";
      if (tStatus) tStatus.textContent = running ? "演化进行中…" : (gen === 0 ? "就绪 · 点击开始演化" : "已暂停 · 可投放突变体");

      // Dominant strategies readout
      var sorted = KEYS.map(function (k) { return { k: k, v: shares[k] }; })
        .filter(function (x) { return x.v >= 0.01; })
        .sort(function (a, b) { return b.v - a.v; });
      if (tDom) {
        tDom.textContent = sorted.slice(0, 2).map(function (x) {
          return NAMES[x.k] + " " + Math.round(x.v * 100) + "%";
        }).join(" / ");
      }
      if (tAvg) tAvg.textContent = fmtSigned(met.avg, 2);
      if (tRef) tRef.textContent = "全鸽 " + fmtSigned(params.V / 2 - params.T, 1) + " · 零损耗 " + fmtSigned(params.V / 2, 1);
      if (tFight) tFight.textContent = (met.fightRate * 100).toFixed(1) + "%";

      // Smart coach commentary
      if (coach && gen > 10) {
        if (shares.Bg > 0.85) {
          coach.textContent = "领地主已接管种群！冲突率降至 " + (met.fightRate * 100).toFixed(1) + "%，平均收益跃升至 " + fmtSigned(met.avg, 2) + "。现在点击「投放 5% 鹰派突变体」，亲眼看它能不能攻破领地公约！";
        } else if (shares.R > 0.78 && shares.Bg < 0.01) {
          coach.textContent = "报复者清除了欺凌者与鹰派，把均益拉回 " + fmtSigned(met.avg, 2) + "！想看 1989 年修订版的漏洞吗？连点两次「投放 5% 鸽派突变体」，再投鹰派试试。";
        } else if (shares.H > 0.95) {
          coach.textContent = "鹰派清场（100%）：高奖赏或低代价下，流血冲突率飙到 " + (met.fightRate * 100).toFixed(1) + "%，鸽派已彻底消失。";
        } else if (shares.H > 0.1 && shares.D > 0.1 && shares.Bg < 0.01 && shares.R < 0.01) {
          var pTh = params.V >= params.C ? 1 : (params.V + 2 * params.T) / (params.C + 2 * params.T);
          coach.textContent = "鹰鸽正在向理论均衡 p* = " + (pTh * 100).toFixed(1) + "% 收敛，种群均益压在 " + fmtSigned(met.avg, 2) + "，远低于全鸽和平的 " + fmtSigned(params.V / 2 - params.T, 1) + "。";
        }
      }
      if (verdict) {
        if (shares.Bg > 0.7) {
          verdict.textContent = "不对称领地公约同时消灭了重伤与耗时，把种群均益拉升到 " + fmtSigned(met.avg, 2) + "。";
        } else if (shares.R > 0.7) {
          verdict.textContent = "先礼后兵的报复者反杀欺凌者与鹰派，将收益拉回全鸽水平的 " + fmtSigned(met.avg, 2) + "。";
        } else {
          verdict.textContent = "无条件规则下，冲突率停在 " + (met.fightRate * 100).toFixed(1) + "%，种群均益被自私均衡压制在 " + fmtSigned(met.avg, 2) + "。";
        }
      }
    }

    function drawArena() {
      var ctx = setupHiDPI(cvArena, ARENA_W, ARENA_H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);

      // Subtle botanical field grid & territory zones
      ctx.strokeStyle = "#16221c";
      ctx.lineWidth = 1;
      for (var gx = 38; gx < ARENA_W; gx += 38) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, ARENA_H); ctx.stroke();
      }
      for (var gy = 33; gy < ARENA_H; gy += 33) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(ARENA_W, gy); ctx.stroke();
      }

      // Header overlay
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.fillText("FIELD ARENA · N=" + AGENTS_N + " ORGANISMS", 12, 18);

      // Move agents & sample collisions
      for (var i = 0; i < agents.length; i++) {
        var a = agents[i];
        if (running) {
          a.x += a.vx;
          a.y += a.vy;
          if (a.x < 14 || a.x > ARENA_W - 14) a.vx *= -1;
          if (a.y < 28 || a.y > ARENA_H - 14) a.vy *= -1;
        }
      }

      if (running && Math.random() < 0.35) {
        for (var p = 0; p < agents.length; p++) {
          for (var q = p + 1; q < agents.length; q++) {
            var dx = agents[p].x - agents[q].x;
            var dy = agents[p].y - agents[q].y;
            if (dx * dx + dy * dy < 180) {
              var fp = fightProbability(agents[p].type, agents[q].type);
              var kind = fp > 0 && Math.random() < fp ? "fight" : ((agents[p].type === "Bg" && agents[q].type === "Bg") ? "pact" : "display");
              flashes.push({
                x: (agents[p].x + agents[q].x) / 2,
                y: (agents[p].y + agents[q].y) / 2,
                kind: kind,
                life: 1.0
              });
              if (flashes.length > 18) flashes.shift();
              break;
            }
          }
          if (flashes.length >= 18) break;
        }
      }

      // Draw encounter flashes
      for (var f = flashes.length - 1; f >= 0; f--) {
        var fl = flashes[f];
        var r = 6 + (1 - fl.life) * 18;
        ctx.strokeStyle = fl.kind === "fight"
          ? "rgba(242, 107, 91, " + (fl.life * 0.85).toFixed(2) + ")"
          : (fl.kind === "pact"
            ? "rgba(94, 184, 232, " + (fl.life * 0.75).toFixed(2) + ")"
            : "rgba(82, 209, 160, " + (fl.life * 0.55).toFixed(2) + ")");
        ctx.lineWidth = fl.kind === "fight" ? 2.2 : 1.4;
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, r, 0, Math.PI * 2);
        ctx.stroke();
        fl.life -= 0.055;
        if (fl.life <= 0) flashes.splice(f, 1);
      }

      // Draw distinct strategy glyphs
      for (var j = 0; j < agents.length; j++) {
        var ag = agents[j];
        var col = COLORS[ag.type];
        ctx.fillStyle = col;
        ctx.strokeStyle = col;
        if (ag.type === "H") {
          // Sharp diamond
          ctx.beginPath();
          ctx.moveTo(ag.x, ag.y - 6);
          ctx.lineTo(ag.x + 5, ag.y);
          ctx.lineTo(ag.x, ag.y + 6);
          ctx.lineTo(ag.x - 5, ag.y);
          ctx.closePath();
          ctx.fill();
        } else if (ag.type === "D") {
          // Soft circle
          ctx.beginPath();
          ctx.arc(ag.x, ag.y, 4.6, 0, Math.PI * 2);
          ctx.fill();
        } else if (ag.type === "R") {
          // Double ring (calm core + retaliate halo)
          ctx.beginPath();
          ctx.arc(ag.x, ag.y, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(ag.x, ag.y, 6.2, 0, Math.PI * 2);
          ctx.stroke();
        } else if (ag.type === "B") {
          // Triangle
          ctx.beginPath();
          ctx.moveTo(ag.x, ag.y - 5.5);
          ctx.lineTo(ag.x + 5.2, ag.y + 4.5);
          ctx.lineTo(ag.x - 5.2, ag.y + 4.5);
          ctx.closePath();
          ctx.fill();
        } else {
          // Bourgeois hexagon + territory ring
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = "rgba(94, 184, 232, 0.35)";
          ctx.beginPath();
          ctx.arc(ag.x, ag.y, 8.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath();
          for (var h = 0; h < 6; h++) {
            var ha = (Math.PI / 3) * h;
            var hx = ag.x + Math.cos(ha) * 4.8;
            var hy = ag.y + Math.sin(ha) * 4.8;
            if (h === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    function drawChart() {
      var W = 460, H = 330;
      var ctx = setupHiDPI(cvChart, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var pad = { l: 44, r: 16, t: 24, b: 22 };
      var topH = 175;
      var gapY = 26;
      var botTop = pad.t + topH + gapY;
      var botH = H - botTop - pad.b;
      var gw = W - pad.l - pad.r;

      // Top panel: Strategy Frequencies (0–100%)
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.fillText("策略占比（0%–100%）", pad.l, 14);

      for (var p = 0; p <= 4; p++) {
        var yy = pad.t + (1 - p / 4) * topH;
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pad.l, yy); ctx.lineTo(W - pad.r, yy); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText((p * 25) + "%", pad.l - 6, yy);
      }

      var maxPts = Math.max(40, history.length - 1);
      function xAt(idx) { return pad.l + (idx / maxPts) * gw; }

      for (var k = 0; k < KEYS.length; k++) {
        var key = KEYS[k];
        // Draw if ever present in history
        var present = false;
        for (var c = 0; c < history.length; c++) { if (history[c][key] > 0.001) { present = true; break; } }
        if (!present) continue;
        ctx.strokeStyle = COLORS[key];
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (var i = 0; i < history.length; i++) {
          var hx = xAt(i);
          var hy = pad.t + (1 - history[i][key]) * topH;
          if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
        }
        ctx.stroke();
        // Live head dot
        var lastIdx = history.length - 1;
        if (lastIdx >= 0) {
          ctx.fillStyle = COLORS[key];
          ctx.beginPath();
          ctx.arc(xAt(lastIdx), pad.t + (1 - history[lastIdx][key]) * topH, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Bottom panel: Population Average Fitness
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText("种群平均收益 Ē(t)", pad.l, botTop - 6);

      var yLo = -25, yHi = Math.max(30, params.V / 2 + 8);
      function yFit(v) {
        var clamped = Math.max(yLo, Math.min(yHi, v));
        return botTop + (1 - (clamped - yLo) / (yHi - yLo)) * botH;
      }

      // Zero line + All-Dove line
      var yZero = yFit(0);
      var dd = params.V / 2 - params.T;
      var yDD = yFit(dd);
      ctx.strokeStyle = "#31473c";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pad.l, yZero); ctx.lineTo(W - pad.r, yZero); ctx.stroke();

      ctx.strokeStyle = "rgba(242, 179, 73, 0.45)";
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(pad.l, yDD); ctx.lineTo(W - pad.r, yDD); ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = COLORS.muted;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText("0", pad.l - 6, yZero);
      ctx.fillStyle = COLORS.gold;
      ctx.fillText(fmtSigned(dd, 0), pad.l - 6, yDD);

      // Border boxes
      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(pad.l, pad.t, gw, topH);
      ctx.strokeRect(pad.l, botTop, gw, botH);

      // Average fitness line
      if (history.length > 0) {
        ctx.strokeStyle = COLORS.gold;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (var j = 0; j < history.length; j++) {
          var fx = xAt(j);
          var fy = yFit(history[j].avg);
          if (j === 0) ctx.moveTo(fx, fy); else ctx.lineTo(fx, fy);
        }
        ctx.stroke();
        var lj = history.length - 1;
        ctx.fillStyle = COLORS.gold;
        ctx.beginPath();
        ctx.arc(xAt(lj), yFit(history[lj].avg), 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function loop(ts) {
      if (running) {
        if (ts - lastStepAt > 140) {
          stepReplicator(1);
          lastStepAt = ts;
          if (gen >= stopGen) {
            running = false;
            if (btnPlay) btnPlay.textContent = "▶ 继续演化";
            updateTelemetry();
          }
        }
      }
      drawArena();
      drawChart();
      if (running || flashes.length > 0) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = null;
      }
    }

    function ensureLoop() {
      if (!rafId) rafId = requestAnimationFrame(loop);
    }

    function resetFromSelection(customShares, autoStart) {
      running = false;
      if (btnPlay) btnPlay.textContent = "▶ 开始演化";
      gen = 0;
      stopGen = 120;
      history = [];
      flashes = [];
      if (customShares) {
        shares = { H: customShares.H || 0, D: customShares.D || 0, R: customShares.R || 0, B: customShares.B || 0, Bg: customShares.Bg || 0 };
        for (var i = 0; i < KEYS.length; i++) {
          if (chks[KEYS[i]]) chks[KEYS[i]].checked = shares[KEYS[i]] > 0;
        }
      } else {
        var active = [];
        for (var j = 0; j < KEYS.length; j++) {
          if (chks[KEYS[j]] && chks[KEYS[j]].checked) active.push(KEYS[j]);
        }
        if (active.length === 0) {
          active = ["H", "D"];
          if (chks.H) chks.H.checked = true;
          if (chks.D) chks.D.checked = true;
        }
        shares = { H: 0, D: 0, R: 0, B: 0, Bg: 0 };
        for (var k = 0; k < active.length; k++) shares[active[k]] = 1 / active.length;
      }
      normalizeShares(shares);
      initialShares = { H: shares.H, D: shares.D, R: shares.R, B: shares.B, Bg: shares.Bg };
      recordHistory();
      syncAgentsToShares();
      updateTelemetry();
      drawArena();
      drawChart();
      if (autoStart) {
        running = true;
        if (btnPlay) btnPlay.textContent = "⏸ 暂停演化";
        lastStepAt = performance.now();
        ensureLoop();
      }
    }

    var PRESETS = {
      hd_base:      { V: 50, C: 100, T: 10, s: { H: 0.20, D: 0.80, R: 0, B: 0, Bg: 0 } },
      hd_costly:    { V: 30, C: 150, T: 10, s: { H: 0.50, D: 0.50, R: 0, B: 0, Bg: 0 } },
      retal_rise:   { V: 50, C: 100, T: 10, s: { H: 0.25, D: 0.25, R: 0.25, B: 0.25, Bg: 0 } },
      bourgeois_win:{ V: 50, C: 100, T: 10, s: { H: 0.40, D: 0.40, R: 0, B: 0, Bg: 0.20 } },
      q1_invade:    { V: 50, C: 100, T: 10, s: { H: 0.05, D: 0.95, R: 0, B: 0, Bg: 0 } }
    };

    function applyPreset(name, autoStart, markTried) {
      var cfg = PRESETS[name];
      if (!cfg) return;
      params.V = cfg.V; params.C = cfg.C; params.T = cfg.T;
      if (sV) sV.value = cfg.V;
      if (sC) sC.value = cfg.C;
      if (sT) sT.value = cfg.T;
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-5b-preset") === name);
      }
      resetFromSelection(cfg.s, !!autoStart);
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-5b");
    }

    function injectMutant(kind) {
      var amt = 0.05;
      for (var i = 0; i < KEYS.length; i++) shares[KEYS[i]] *= (1 - amt);
      shares[kind] += amt;
      normalizeShares(shares);
      if (chks[kind]) chks[kind].checked = true;
      recordHistory();
      syncAgentsToShares();
      updateTelemetry();
      running = true;
      stopGen = gen + 80;
      if (btnPlay) btnPlay.textContent = "⏸ 暂停演化";
      lastStepAt = performance.now();
      ensureLoop();
      if (window.Unboring) {
        window.Unboring.markLabTried("lab-5b");
        window.Unboring.toast("已向当前种群投放 5% " + NAMES[kind] + "突变体，观察 80 代能否入侵！");
      }
    }

    if (btnPlay) {
      btnPlay.addEventListener("click", function () {
        if (!running && gen >= stopGen) stopGen = gen + 80;
        running = !running;
        btnPlay.textContent = running ? "⏸ 暂停演化" : "▶ 继续演化";
        updateTelemetry();
        if (running) {
          lastStepAt = performance.now();
          ensureLoop();
        }
        if (window.Unboring) window.Unboring.markLabTried("lab-5b");
      });
    }
    if (btnStep) {
      btnStep.addEventListener("click", function () {
        running = false;
        if (btnPlay) btnPlay.textContent = "▶ 继续演化";
        stepReplicator(5);
        drawArena();
        drawChart();
        if (window.Unboring) window.Unboring.markLabTried("lab-5b");
      });
    }
    if (btnMutH) btnMutH.addEventListener("click", function () { injectMutant("H"); });
    if (btnMutD) btnMutD.addEventListener("click", function () { injectMutant("D"); });
    if (btnReset) btnReset.addEventListener("click", function () { resetFromSelection(initialShares, false); });

    for (var i = 0; i < KEYS.length; i++) {
      if (chks[KEYS[i]]) {
        chks[KEYS[i]].addEventListener("change", function () {
          for (var p = 0; p < presetBtns.length; p++) presetBtns[p].classList.remove("active");
          resetFromSelection(null, false);
          if (window.Unboring) window.Unboring.markLabTried("lab-5b");
        });
      }
    }

    function bindP(el, key) {
      if (!el) return;
      el.addEventListener("input", function () {
        params[key] = parseFloat(el.value);
        for (var p = 0; p < presetBtns.length; p++) presetBtns[p].classList.remove("active");
        updateTelemetry();
        drawChart();
        if (window.Unboring) window.Unboring.markLabTried("lab-5b");
      });
    }
    bindP(sV, "V"); bindP(sC, "C"); bindP(sT, "T");

    for (var b = 0; b < presetBtns.length; b++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-5b-preset"), true, true);
        });
      })(presetBtns[b]);
    }

    window.addEventListener("resize", function () { drawArena(); drawChart(); });
    applyPreset("hd_base", false, false);

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     LAB 5C: War of Attrition Tournament
     ======================================================================== */
  var lab5c = (function () {
    var cv = document.getElementById("cv-5c");
    if (!cv) return null;

    var sBid = document.getElementById("s5c-bid");
    var sV = document.getElementById("s5c-v");
    var oBid = document.getElementById("o5c-bid");
    var oV = document.getElementById("o5c-v");
    var oppBtns = document.querySelectorAll("[data-5c-opp]");
    var btnRun = document.getElementById("btn-5c-run");
    var btnZero = document.getElementById("btn-5c-zero");
    var btnPlus1 = document.getElementById("btn-5c-plus1");

    var tTheory = document.getElementById("t5c-theory");
    var tTheoryNote = document.getElementById("t5c-theory-note");
    var tEmp = document.getElementById("t5c-emp");
    var tWin = document.getElementById("t5c-win");
    var tCost = document.getElementById("t5c-cost");
    var tVerdict = document.getElementById("t5c-verdict");
    var coach = document.getElementById("coach-5c");

    var st = { bid: 30, V: 40, opp: "ess", lastRun: null };

    function theoryPayoff() {
      var x = st.bid, V = st.V;
      if (st.opp === "ess") return 0;
      var oppBid = st.opp === "fixed25" ? 25 : 50;
      if (x > oppBid) return V - oppBid;
      if (x < oppBid) return -x;
      return V / 2 - x;
    }

    function runTournament(markTried) {
      var N = 300;
      var V = st.V, x = st.bid;
      var wins = 0, totalPayoff = 0, totalCost = 0;
      var curve = [];
      for (var i = 1; i <= N; i++) {
        var oppT;
        if (st.opp === "ess") {
          var u = Math.max(1e-6, Math.random());
          oppT = -V * Math.log(u);
        } else {
          oppT = st.opp === "fixed25" ? 25 : 50;
        }
        var pay, cost;
        if (x > oppT) {
          wins++;
          cost = oppT;
          pay = V - oppT;
        } else if (x < oppT) {
          cost = x;
          pay = -x;
        } else {
          wins += 0.5;
          cost = x;
          pay = V / 2 - x;
        }
        totalPayoff += pay;
        totalCost += cost;
        curve.push(totalPayoff / i);
      }
      st.lastRun = {
        emp: totalPayoff / N,
        winRate: wins / N,
        avgCost: totalCost / N,
        curve: curve
      };
      render();
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-5c");
    }

    function render() {
      var V = st.V, x = st.bid;
      var th = theoryPayoff();
      if (oBid) oBid.textContent = x + " 秒";
      if (oV) oV.textContent = V + " 秒";

      if (tTheory) {
        tTheory.textContent = fmtSigned(th, 2);
        tTheory.style.color = th > 0.1 ? COLORS.D : (th < -0.1 ? COLORS.H : COLORS.gold);
      }
      if (tTheoryNote) {
        if (st.opp === "ess") tTheoryNote.textContent = "对抗指数 ESS，任意出价理论均益恒为 0";
        else {
          var oppBid = st.opp === "fixed25" ? 25 : 50;
          var oppSelf = V / 2 - oppBid;
          tTheoryNote.textContent = "对手互熬均益：" + fmtSigned(oppSelf, 1);
        }
      }

      if (st.lastRun) {
        if (tEmp) tEmp.textContent = fmtSigned(st.lastRun.emp, 2);
        if (tWin) tWin.textContent = (st.lastRun.winRate * 100).toFixed(1) + "%";
        if (tCost) tCost.textContent = "平均每局耗损 −" + st.lastRun.avgCost.toFixed(1);
        if (tVerdict) {
          if (st.opp === "ess") {
            tVerdict.textContent = "无法击穿 ESS";
            tVerdict.style.color = COLORS.gold;
          } else {
            var oppBid2 = st.opp === "fixed25" ? 25 : 50;
            var oppSelf2 = V / 2 - oppBid2;
            if (th > oppSelf2 + 0.01) {
              tVerdict.textContent = "成功入侵收割！";
              tVerdict.style.color = COLORS.D;
            } else if (th < oppSelf2 - 0.01) {
              tVerdict.textContent = "被原住民淘汰";
              tVerdict.style.color = COLORS.H;
            } else {
              tVerdict.textContent = "与原住民打平";
              tVerdict.style.color = COLORS.muted;
            }
          }
        }
      } else {
        if (tEmp) tEmp.textContent = "—";
        if (tWin) tWin.textContent = "—";
        if (tCost) tCost.textContent = "点击「跑 300 场」实测";
        if (tVerdict) { tVerdict.textContent = "待运行"; tVerdict.style.color = COLORS.muted; }
      }

      if (coach) {
        if (st.opp === "ess") {
          coach.textContent = "当前对手采用指数随机分布 f(t)=(1/" + V + ")e^(−t/" + V + ")。你把出价拖得越高，胜率虽然上升，但每次输掉的沉没成本也同比例暴涨，二者精确抵消，期望净收益恒为 0.00。";
        } else if (st.opp === "fixed25") {
          coach.textContent = "对手全员死守 25 秒（互熬均益 " + fmtSigned(V / 2 - 25, 1) + "）。只要你把出价拉到 26 秒，就能场场稳赚 " + fmtSigned(V - 25, 1) + "——固定低底线不堪一击！";
        } else {
          coach.textContent = "对手全员死磕 50 秒（互熬均益 " + fmtSigned(V / 2 - 50, 1) + "，已经亏本）。你只要点「试 0 秒秒退」，稳拿 0.00 就能彻底淘汰倔强原住民！";
        }
      }

      // Draw Canvas: Left = Opponent distribution + user bid; Right = 300-bout running mean
      var W = 800, H = 300;
      var ctx = setupHiDPI(cv, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var splitX = 430;
      // ---- Left Panel: Strategy Density / Spike ----
      var lp = { l: 48, r: splitX - 24, t: 32, b: H - 46 };
      var lw = lp.r - lp.l, lh = lp.b - lp.t;
      var xMax = 120;
      function lx(sec) { return lp.l + (Math.min(xMax, sec) / xMax) * lw; }

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.fillText("对手等待时长分布 vs 你的出价 x=" + x + "s", lp.l, 18);

      // Axes
      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(lp.l, lp.t);
      ctx.lineTo(lp.l, lp.b);
      ctx.lineTo(lp.r, lp.b);
      ctx.stroke();

      ctx.font = "10.5px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (var t = 0; t <= 120; t += 30) {
        ctx.fillStyle = COLORS.muted;
        ctx.fillText(t + "s", lx(t), lp.b + 8);
      }

      if (st.opp === "ess") {
        var fMax = 1 / V;
        function ly(pdf) { return lp.b - (pdf / fMax) * (lh - 12); }
        // Fill win area (t < x)
        ctx.fillStyle = "rgba(82, 209, 160, 0.22)";
        ctx.beginPath();
        ctx.moveTo(lx(0), lp.b);
        for (var s = 0; s <= x; s += 1) {
          ctx.lineTo(lx(s), ly((1 / V) * Math.exp(-s / V)));
        }
        ctx.lineTo(lx(x), lp.b);
        ctx.closePath();
        ctx.fill();

        // Fill loss area (t > x)
        ctx.fillStyle = "rgba(242, 107, 91, 0.22)";
        ctx.beginPath();
        ctx.moveTo(lx(x), lp.b);
        for (var s2 = x; s2 <= xMax; s2 += 1) {
          ctx.lineTo(lx(s2), ly((1 / V) * Math.exp(-s2 / V)));
        }
        ctx.lineTo(lx(xMax), lp.b);
        ctx.closePath();
        ctx.fill();

        // Density curve
        ctx.strokeStyle = COLORS.Bg;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (var s3 = 0; s3 <= xMax; s3 += 1) {
          var py = ly((1 / V) * Math.exp(-s3 / V));
          if (s3 === 0) ctx.moveTo(lx(s3), py); else ctx.lineTo(lx(s3), py);
        }
        ctx.stroke();
      } else {
        var spikeT = st.opp === "fixed25" ? 25 : 50;
        var sx = lx(spikeT);
        ctx.fillStyle = "rgba(94, 184, 232, 0.22)";
        ctx.fillRect(sx - 10, lp.t + 16, 20, lh - 16);
        ctx.strokeStyle = COLORS.Bg;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx, lp.b);
        ctx.lineTo(sx, lp.t + 16);
        ctx.stroke();
        ctx.fillStyle = COLORS.Bg;
        ctx.font = "11px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText("全员固定 " + spikeT + "s", sx, lp.t + 13);
      }

      // User vertical bid line
      var ux = lx(x);
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(ux, lp.t);
      ctx.lineTo(ux, lp.b);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.gold;
      ctx.font = "bold 11px monospace";
      ctx.textAlign = x > 95 ? "right" : "left";
      ctx.textBaseline = "top";
      ctx.fillText("你的出价 " + x + "s", x > 95 ? ux - 6 : ux + 6, lp.t + 6);

      // ---- Right Panel: 300-bout Running Average ----
      var rp = { l: splitX + 38, r: W - 20, t: 32, b: H - 46 };
      var rw = rp.r - rp.l, rh = rp.b - rp.t;
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("300 场累计单局均益收敛曲线", rp.l, 18);

      var yMin = -45, yMax = 45;
      function ry(val) {
        var cl = Math.max(yMin, Math.min(yMax, val));
        return rp.t + (1 - (cl - yMin) / (yMax - yMin)) * rh;
      }

      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      var ticks = [-40, -20, 0, 20, 40];
      ctx.font = "10.5px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (var ti = 0; ti < ticks.length; ti++) {
        var tv = ticks[ti];
        var ty = ry(tv);
        ctx.strokeStyle = tv === 0 ? "#466556" : COLORS.grid;
        ctx.beginPath(); ctx.moveTo(rp.l, ty); ctx.lineTo(rp.r, ty); ctx.stroke();
        ctx.fillStyle = tv === 0 ? COLORS.text : COLORS.muted;
        ctx.fillText(tv > 0 ? "+" + tv : String(tv), rp.l - 6, ty);
      }

      ctx.strokeStyle = COLORS.axis;
      ctx.strokeRect(rp.l, rp.t, rw, rh);

      // Theory target dashed line
      var yTh = ry(th);
      ctx.strokeStyle = "rgba(242, 179, 73, 0.55)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(rp.l, yTh); ctx.lineTo(rp.r, yTh); ctx.stroke();
      ctx.setLineDash([]);

      if (st.lastRun && st.lastRun.curve.length > 0) {
        var c = st.lastRun.curve;
        ctx.strokeStyle = st.lastRun.emp >= 0 ? COLORS.D : COLORS.H;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (var ci = 0; ci < c.length; ci++) {
          var cx = rp.l + (ci / (c.length - 1)) * rw;
          var cy = ry(c[ci]);
          if (ci === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      } else {
        ctx.fillStyle = COLORS.muted;
        ctx.font = "12.5px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("点击上方「跑 300 场锦标赛」查看实测收敛", rp.l + rw / 2, rp.t + rh / 2);
      }
    }

    function setOpponent(opp, bidOverride, autoRun, markTried) {
      st.opp = opp;
      if (typeof bidOverride === "number") {
        st.bid = bidOverride;
        if (sBid) sBid.value = bidOverride;
      }
      for (var i = 0; i < oppBtns.length; i++) {
        oppBtns[i].classList.toggle("active", oppBtns[i].getAttribute("data-5c-opp") === opp);
      }
      st.lastRun = null;
      if (autoRun) runTournament(markTried);
      else render();
    }

    if (sBid) {
      sBid.addEventListener("input", function () {
        st.bid = parseInt(sBid.value, 10);
        st.lastRun = null;
        render();
      });
    }
    if (sV) {
      sV.addEventListener("input", function () {
        st.V = parseInt(sV.value, 10);
        st.lastRun = null;
        render();
      });
    }
    if (btnRun) btnRun.addEventListener("click", function () { runTournament(true); });
    if (btnZero) {
      btnZero.addEventListener("click", function () {
        st.bid = 0; if (sBid) sBid.value = 0;
        runTournament(true);
      });
    }
    if (btnPlus1) {
      btnPlus1.addEventListener("click", function () {
        setOpponent("fixed25", 26, true, true);
      });
    }

    for (var i = 0; i < oppBtns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          setOpponent(btn.getAttribute("data-5c-opp"), null, true, true);
        });
      })(oppBtns[i]);
    }

    window.addEventListener("resize", render);
    runTournament(false);

    return { setOpponent: setOpponent };
  })();

  /* ========================================================================
     Bridge: Quiz "Jump to Simulation" Verification Events
     ======================================================================== */
  window.addEventListener("unboring:load-sim", function (e) {
    var d = (e && e.detail) || {};
    if (d.labId === "lab-5a" && lab5a && d.preset) {
      lab5a.applyPreset(d.preset, true);
    } else if (d.labId === "lab-5b" && lab5b && d.preset) {
      lab5b.applyPreset(d.preset, true, true);
    } else if (d.labId === "lab-5c" && lab5c && d.preset === "q4_exploit") {
      lab5c.setOpponent("fixed25", 26, true, true);
    }
  });
})();
