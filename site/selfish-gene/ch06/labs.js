/* ==========================================================================
   《自私的基因》第 06 章 · 3 座实时演化博弈仿真仪
   - LAB 6A: 断奶冲突区与母子天平（Trivers Parent–Offspring Conflict Plot）
   - LAB 6B: 两性策略相位震荡仪（Coy/Fast x Faithful/Philanderer Phase Portrait）
   - LAB 6C: 协和谬误与未来收益决策台（Concorde Fallacy & Abandonment Lab）
   ========================================================================== */
(function () {
  "use strict";

  var COLORS = {
    bg: "#0c1210",
    grid: "#1b2822",
    axis: "#4b6658",
    text: "#d6e2db",
    muted: "#8ea398",
    coral: "#f26b5b",
    mint: "#52d1a0",
    gold: "#f2b349",
    violet: "#b78bfa",
    sky: "#5eb8e8",
    sunk: "#55645c"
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
    if (Math.abs(n) < 0.0005) {
      return (0).toFixed(d);
    }
    if (n > 0) return "+" + n.toFixed(d);
    return "−" + Math.abs(n).toFixed(d);
  }

  /* ========================================================================
     LAB 6A: Trivers Parent-Offspring Conflict Plot
     ======================================================================== */
  var lab6a = (function () {
    var cv = document.getElementById("cv-6a");
    if (!cv) return null;

    var sR = document.getElementById("s6a-r");
    var sM = document.getElementById("s6a-m");
    var sK = document.getElementById("s6a-k");
    var oR = document.getElementById("o6a-r");
    var oM = document.getElementById("o6a-m");
    var oK = document.getElementById("o6a-k");

    var tTm = document.getElementById("t6a-tm");
    var tTmSub = document.getElementById("t6a-tm-sub");
    var tTo = document.getElementById("t6a-to");
    var tToSub = document.getElementById("t6a-to-sub");
    var tSpan = document.getElementById("t6a-span");
    var tSpanSub = document.getElementById("t6a-span-sub");
    var tRatio = document.getElementById("t6a-ratio");
    var tRatioSub = document.getElementById("t6a-ratio-sub");

    var coach = document.getElementById("coach-6a");
    var verdict = document.getElementById("verdict-6a");
    var presetBtns = document.querySelectorAll("[data-6a-preset]");

    var state = { r: 0.50, M: 1.00, k: 0.00 };
    var PRESETS = {
      full_sib:  { r: 0.50, M: 100, k: 0 },
      half_sib:  { r: 0.25, M: 100, k: 0 },
      menopause: { r: 0.50, M: 10,  k: 0 },
      begging:   { r: 0.50, M: 100, k: 70 }
    };

    var T_MAX = 24;

    function B0(t) { return 100 * Math.exp(-0.11 * t); }
    function C0(t, M) { return M * (12 + 2.4 * t); }
    function Bnet(t, k) { return B0(t) * (1 - 0.12 * k); }
    function Ceff(t, M, k) { return C0(t, M) * (1 - 0.35 * k); }

    // Solve f(t) = 0 on [0, T_MAX] assuming f(0) > 0 and strictly decreasing
    function findCrossing(fn) {
      if (fn(0) <= 0) return 0;
      if (fn(T_MAX) >= 0) return null;
      var lo = 0, hi = T_MAX;
      for (var i = 0; i < 42; i++) {
        var mid = 0.5 * (lo + hi);
        if (fn(mid) > 0) lo = mid; else hi = mid;
      }
      return 0.5 * (lo + hi);
    }

    function draw() {
      var r = state.r;
      var M = state.M;
      var k = state.k;

      // Mother threshold: Bnet(t) = Ceff(t)
      var tm = findCrossing(function (t) { return Bnet(t, k) - Ceff(t, M, k); });
      // Base mother threshold without begging
      var tmBase = findCrossing(function (t) { return B0(t) - C0(t, M); });
      // Offspring threshold: Bnet(t) = r * C0(t)
      var to = findCrossing(function (t) { return Bnet(t, k) - r * C0(t, M); });

      // Update control readouts
      if (oR) {
        var rTag = Math.abs(r - 0.50) < 0.01 ? "（全同胞）" : (Math.abs(r - 0.25) < 0.01 ? "（半同胞）" : "（混合父权）");
        oR.textContent = r.toFixed(2) + rTag;
      }
      if (oM) oM.textContent = Math.round(M * 100) + "%";
      if (oK) oK.textContent = Math.round(k * 100) + "%";

      // Update telemetry
      if (tTm) tTm.textContent = tm === null ? "> 24 周" : "第 " + tm.toFixed(1) + " 周";
      if (tTmSub) {
        if (tm === null) tTmSub.textContent = "全周期 B > C，母亲愿继续哺育";
        else if (k > 0.01 && tmBase !== null) tTmSub.textContent = "乞食推迟了 +" + (tm - tmBase).toFixed(1) + " 周";
        else tTmSub.textContent = "临界点 B / C = 1.00";
      }

      if (tTo) tTo.textContent = to === null ? "> 24 周" : "第 " + to.toFixed(1) + " 周";
      if (tToSub) tToSub.textContent = "临界点 B / C = " + r.toFixed(2);

      var span = 0;
      if (tm !== null) {
        var endT = to === null ? T_MAX : to;
        span = Math.max(0, endT - tm);
      }

      if (tSpan) {
        tSpan.textContent = tm === null ? "0.0 周（无冲突）" : span.toFixed(1) + " 周";
      }
      if (tSpanSub) {
        if (tm === null) tSpanSub.textContent = "未来机会成本极低，不争而让";
        else if (to === null) tSpanSub.textContent = "第 " + tm.toFixed(1) + " 周起持续至离巢";
        else tSpanSub.textContent = "第 " + tm.toFixed(1) + "–" + to.toFixed(1) + " 周拉锯";
      }

      if (tRatio) tRatio.textContent = r.toFixed(2) + " – 1.00";
      if (tRatioSub) {
        tRatioSub.textContent = Math.abs(r - 0.25) < 0.01
          ? "半同胞：幼崽估价仅为自身 1/4"
          : (Math.abs(r - 0.50) < 0.01 ? "全同胞：幼崽估价为自身 1/2" : "亲缘区间 r < B/C < 1");
      }

      // Dynamic coach & verdict (verdict strictly <= 40 chars)
      if (coach) {
        if (tm === null) {
          coach.textContent = "母亲剩余生育潜力仅 " + Math.round(M * 100) + "%，整条红色代价线 C(t) 压在绿线 B(t) 下方：继续投资眼前幼崽几乎不耽误未来生育，断奶冲突自然消融。";
        } else if (k >= 0.45 && tmBase !== null) {
          coach.textContent = "高强度乞食（k=" + Math.round(k * 100) + "%）让母亲拒喂代价飙升，被迫把断奶点从第 " + tmBase.toFixed(1) + " 周延后到第 " + tm.toFixed(1) + " 周；但乞食本身消耗幼崽体能，绿线略微下沉。";
        } else if (r <= 0.28) {
          coach.textContent = "注意对比红线与金线：母亲与亲生子女永远是 r=0.5，红线交点稳稳停在第 " + tm.toFixed(1) + " 周；幼崽与半同胞弟妹仅 r=" + r.toFixed(2) + "，停争点猛推到第 " + (to === null ? "24+" : to.toFixed(1)) + " 周，冲突区拉宽超一倍！";
        } else {
          coach.textContent = "第 0–" + tm.toFixed(1) + " 周母子利益一致；第 " + tm.toFixed(1) + "–" + (to === null ? "24+" : to.toFixed(1)) + " 周母亲想转投下一胎、幼崽继续索取；过了第 " + (to === null ? "24" : to.toFixed(1)) + " 周幼崽也觉得亏待弟妹而主动断奶。";
        }
      }
      if (verdict) {
        if (tm === null) {
          verdict.textContent = "母亲未来生育机会成本趋零时，断奶红线后移至离巢之外，亲子冲突消解。";
        } else if (r <= 0.28) {
          verdict.textContent = "半同胞使幼崽停争门槛腰斩，母亲红线不动，冲突期拉宽至 " + span.toFixed(1) + " 周。";
        } else if (k >= 0.45) {
          verdict.textContent = "幼崽用高成本乞食勒索母亲推迟断奶，但过度哭嚎同样拉低自身净收益。";
        } else {
          verdict.textContent = "母亲按 1:1 算账，幼崽按 1:" + r.toFixed(2) + " 算账，划出 " + span.toFixed(1) + " 周冲突区。";
        }
      }

      // Draw Canvas
      var W = 800, H = 330;
      var ctx = setupHiDPI(cv, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var pad = { l: 58, r: 28, t: 38, b: 48 };
      var gw = W - pad.l - pad.r;
      var gh = H - pad.t - pad.b;
      var yMax = 105;

      function xOf(t) { return pad.l + (t / T_MAX) * gw; }
      function yOf(v) {
        var cl = Math.max(0, Math.min(yMax, v));
        return pad.t + (1 - cl / yMax) * gh;
      }

      // Conflict Zone Shading
      if (tm !== null) {
        var xStart = xOf(tm);
        var xEnd = xOf(to === null ? T_MAX : to);
        if (xEnd > xStart) {
          ctx.fillStyle = "rgba(242, 179, 73, 0.14)";
          ctx.fillRect(xStart, pad.t, xEnd - xStart, gh);
          // Subtle diagonal stripes inside conflict zone
          ctx.save();
          ctx.beginPath();
          ctx.rect(xStart, pad.t, xEnd - xStart, gh);
          ctx.clip();
          ctx.strokeStyle = "rgba(242, 179, 73, 0.11)";
          ctx.lineWidth = 1;
          for (var sx = xStart - gh; sx < xEnd + gh; sx += 14) {
            ctx.beginPath();
            ctx.moveTo(sx, pad.t + gh);
            ctx.lineTo(sx + gh, pad.t);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // Grid lines
      ctx.lineWidth = 1;
      ctx.font = "11px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (var yv = 0; yv <= 100; yv += 20) {
        var py = yOf(yv);
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath(); ctx.moveTo(pad.l, py); ctx.lineTo(W - pad.r, py); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.fillText(String(yv), pad.l - 8, py);
      }

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (var tx = 0; tx <= T_MAX; tx += 4) {
        var xx = xOf(tx);
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath(); ctx.moveTo(xx, pad.t); ctx.lineTo(xx, H - pad.b); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.fillText("第" + tx + "周", xx, H - pad.b + 8);
      }

      // Axes frame
      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(pad.l, pad.t);
      ctx.lineTo(pad.l, H - pad.b);
      ctx.lineTo(W - pad.r, H - pad.b);
      ctx.stroke();

      // Axis label
      ctx.fillStyle = COLORS.muted;
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("幼崽成长周龄 t（0–24 周）", pad.l + gw / 2, H - 18);

      // Reference dashed curves when begging k > 0
      if (k > 0.01) {
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = "rgba(82, 209, 160, 0.42)";
        ctx.beginPath();
        for (var i0 = 0; i0 <= 120; i0++) {
          var t0 = (i0 / 120) * T_MAX;
          if (i0 === 0) ctx.moveTo(xOf(t0), yOf(B0(t0))); else ctx.lineTo(xOf(t0), yOf(B0(t0)));
        }
        ctx.stroke();

        ctx.strokeStyle = "rgba(242, 107, 91, 0.42)";
        ctx.beginPath();
        for (var i1 = 0; i1 <= 120; i1++) {
          var t1 = (i1 / 120) * T_MAX;
          if (i1 === 0) ctx.moveTo(xOf(t1), yOf(C0(t1, M))); else ctx.lineTo(xOf(t1), yOf(C0(t1, M)));
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Curve 1: Offspring discounted cost r * C0(t)
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (var ia = 0; ia <= 120; ia++) {
        var ta = (ia / 120) * T_MAX;
        var va = r * C0(ta, M);
        if (ia === 0) ctx.moveTo(xOf(ta), yOf(va)); else ctx.lineTo(xOf(ta), yOf(va));
      }
      ctx.stroke();

      // Curve 2: Mother effective cost Ceff(t)
      ctx.strokeStyle = COLORS.coral;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (var ib = 0; ib <= 120; ib++) {
        var tb = (ib / 120) * T_MAX;
        var vb = Ceff(tb, M, k);
        if (ib === 0) ctx.moveTo(xOf(tb), yOf(vb)); else ctx.lineTo(xOf(tb), yOf(vb));
      }
      ctx.stroke();

      // Curve 3: Current offspring marginal benefit Bnet(t)
      ctx.strokeStyle = COLORS.mint;
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      for (var ic = 0; ic <= 120; ic++) {
        var tc = (ic / 120) * T_MAX;
        var vc = Bnet(tc, k);
        if (ic === 0) ctx.moveTo(xOf(tc), yOf(vc)); else ctx.lineTo(xOf(tc), yOf(vc));
      }
      ctx.stroke();

      // Vertical markers & intersection dots
      if (tm !== null) {
        var xm = xOf(tm);
        var ym = yOf(Bnet(tm, k));
        ctx.strokeStyle = COLORS.coral;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(xm, ym); ctx.lineTo(xm, H - pad.b); ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = COLORS.bg;
        ctx.strokeStyle = COLORS.coral;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(xm, ym, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        ctx.fillStyle = COLORS.coral;
        ctx.font = "bold 11.5px monospace";
        ctx.textAlign = xm > W - 130 ? "right" : "left";
        ctx.textBaseline = "bottom";
        ctx.fillText("母停喂 t_m=" + tm.toFixed(1) + "w", xm > W - 130 ? xm - 8 : xm + 8, ym - 8);
      }

      if (to !== null) {
        var xo = xOf(to);
        var yo = yOf(Bnet(to, k));
        ctx.strokeStyle = COLORS.gold;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(xo, yo); ctx.lineTo(xo, H - pad.b); ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = COLORS.bg;
        ctx.strokeStyle = COLORS.gold;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(xo, yo, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        ctx.fillStyle = COLORS.gold;
        ctx.font = "bold 11.5px monospace";
        ctx.textAlign = xo > W - 140 ? "right" : "left";
        ctx.textBaseline = "top";
        ctx.fillText("崽停争 t_o=" + to.toFixed(1) + "w", xo > W - 140 ? xo - 8 : xo + 8, yo + 9);
      }

      // Zone banners inside top of plot
      ctx.font = "bold 12px sans-serif";
      ctx.textBaseline = "top";
      if (tm === null) {
        ctx.fillStyle = COLORS.mint;
        ctx.textAlign = "center";
        ctx.fillText("全阶段 B(t) > C(t) · 母亲未来生育潜力耗尽，亲子不争而让", pad.l + gw / 2, pad.t + 10);
      } else {
        var xM = xOf(tm);
        var xO = xOf(to === null ? T_MAX : to);
        if (xM - pad.l > 84) {
          ctx.fillStyle = COLORS.mint;
          ctx.textAlign = "center";
          ctx.fillText("母子双赢哺育", (pad.l + xM) / 2, pad.t + 8);
        }
        if (xO - xM > 62) {
          ctx.fillStyle = COLORS.gold;
          ctx.textAlign = "center";
          ctx.fillText("⚡ 断奶冲突区 (" + span.toFixed(1) + "w)", (xM + xO) / 2, pad.t + 8);
        }
        if ((W - pad.r) - xO > 88) {
          ctx.fillStyle = COLORS.muted;
          ctx.textAlign = "center";
          ctx.fillText("幼崽自觉断奶", (xO + (W - pad.r)) / 2, pad.t + 8);
        }
      }

      // Top legend bar
      ctx.font = "bold 11.5px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.mint;
      ctx.fillText("━ 幼崽边际收益 B(t)", pad.l, 16);
      ctx.fillStyle = COLORS.coral;
      ctx.fillText("━ 母亲未来代价 C(t)", pad.l + 150, 16);
      ctx.fillStyle = COLORS.gold;
      ctx.fillText("━ 幼崽折算代价 " + r.toFixed(2) + "·C(t)", pad.l + 300, 16);
    }

    function applyPreset(name, markTried) {
      var cfg = PRESETS[name];
      if (!cfg) return;
      state.r = cfg.r;
      state.M = cfg.M / 100;
      state.k = cfg.k / 100;
      if (sR) sR.value = String(cfg.r);
      if (sM) sM.value = String(cfg.M);
      if (sK) sK.value = String(cfg.k);
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-6a-preset") === name);
      }
      draw();
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-6a");
    }

    function bind(el, fn) {
      if (!el) return;
      el.addEventListener("input", function () {
        fn(parseFloat(el.value));
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        draw();
        if (window.Unboring) window.Unboring.markLabTried("lab-6a");
      });
    }

    bind(sR, function (v) { state.r = v; });
    bind(sM, function (v) { state.M = v / 100; });
    bind(sK, function (v) { state.k = v / 100; });

    for (var i = 0; i < presetBtns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-6a-preset"), true);
        });
      })(presetBtns[i]);
    }

    window.addEventListener("resize", draw);
    draw();

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     LAB 6B: Coy/Fast x Faithful/Philanderer Phase Portrait Oscillator
     ======================================================================== */
  var lab6b = (function () {
    var cvPhase = document.getElementById("cv-6b-phase");
    var cvTime = document.getElementById("cv-6b-time");
    if (!cvPhase || !cvTime) return null;

    var sG = document.getElementById("s6b-g");
    var sR = document.getElementById("s6b-r");
    var sE = document.getElementById("s6b-e");
    var oG = document.getElementById("o6b-g");
    var oR = document.getElementById("o6b-r");
    var oE = document.getElementById("o6b-e");

    var btnPlay = document.getElementById("btn-6b-play");
    var btnStep = document.getElementById("btn-6b-step");
    var btnReset = document.getElementById("btn-6b-reset");
    var presetBtns = document.querySelectorAll("[data-6b-preset]");

    var mCF = document.getElementById("m6b-cf");
    var mCP = document.getElementById("m6b-cp");
    var mFF = document.getElementById("m6b-ff");
    var mFP = document.getElementById("m6b-fp");

    var tEqX = document.getElementById("t6b-eqx");
    var tEqXSub = document.getElementById("t6b-eqx-sub");
    var tEqY = document.getElementById("t6b-eqy");
    var tEqYSub = document.getElementById("t6b-eqy-sub");
    var tNow = document.getElementById("t6b-now");
    var tNowSub = document.getElementById("t6b-now-sub");
    var tRegime = document.getElementById("t6b-regime");
    var tRegimeSub = document.getElementById("t6b-regime-sub");

    var coach = document.getElementById("coach-6b");
    var verdict = document.getElementById("verdict-6b");

    var params = { G: 15, R: 20, E: 3 };
    var startPos = { x: 0.45, y: 0.65 };
    var cur = { x: 0.45, y: 0.65 };
    var history = [];
    var stepCount = 0;
    var stopAt = 240;
    var running = false;
    var rafId = null;
    var lastTick = 0;

    var PHASE_W = 380, PHASE_H = 330;
    var PHASE_PAD = { l: 50, r: 22, t: 30, b: 44 };
    var TIME_W = 460, TIME_H = 330;
    var DT = 0.035;

    var PRESETS = {
      dawkins:  { G: 15, R: 20, E: 3, x0: 0.45, y0: 0.65, pre: 112 },
      high_r:   { G: 20, R: 28, E: 3, x0: 0.50, y0: 0.62, pre: 95 },
      long_e:   { G: 15, R: 20, E: 6, x0: 0.62, y0: 0.60, pre: 75 },
      low_r:    { G: 15, R: 10, E: 3, x0: 0.65, y0: 0.80, pre: 70 },
      q3_utopia:{ G: 15, R: 20, E: 3, x0: 0.95, y0: 0.92, pre: 18 }
    };

    function clamp01(v) {
      if (v < 0.002) return 0.002;
      if (v > 0.998) return 0.998;
      return v;
    }

    // Continuous asymmetric replicator ODE (Schuster & Sigmund, 1981)
    function deriv(x, y) {
      var G = params.G, R = params.R, E = params.E;
      var dM = y * (G - E) - 0.5 * R;
      var dF = (R - G) - x * (R - G + E);
      return {
        dx: x * (1 - x) * dM,
        dy: y * (1 - y) * dF
      };
    }

    function rk4Step(dt) {
      var x = cur.x, y = cur.y;
      var k1 = deriv(x, y);
      var k2 = deriv(clamp01(x + 0.5 * dt * k1.dx), clamp01(y + 0.5 * dt * k1.dy));
      var k3 = deriv(clamp01(x + 0.5 * dt * k2.dx), clamp01(y + 0.5 * dt * k2.dy));
      var k4 = deriv(clamp01(x + dt * k3.dx), clamp01(y + dt * k3.dy));
      cur.x = clamp01(x + (dt / 6) * (k1.dx + 2 * k2.dx + 2 * k3.dx + k4.dx));
      cur.y = clamp01(y + (dt / 6) * (k1.dy + 2 * k2.dy + 2 * k3.dy + k4.dy));
      stepCount++;
      history.push({ t: stepCount, x: cur.x, y: cur.y });
      if (history.length > 260) history.shift();
    }

    function analyzeRegime() {
      var G = params.G, R = params.R, E = params.E;
      if (R <= G + 0.001) {
        return { kind: "low_r", xStar: 0, yStar: 0 };
      }
      if (G - 0.5 * R - E <= 0.001) {
        return { kind: "deadlock", xStar: 0, yStar: 1 };
      }
      if (E <= 0.001) {
        return { kind: "free_courtship", xStar: 1, yStar: 1 };
      }
      var xStar = (R - G) / (R - G + E);
      var yStar = R / (2 * (G - E));
      return { kind: "cycle", xStar: xStar, yStar: yStar };
    }

    function updateReadouts() {
      var G = params.G, R = params.R, E = params.E;
      var reg = analyzeRegime();

      if (oG) oG.textContent = "+" + G;
      if (oR) oR.textContent = "−" + R;
      if (oE) oE.textContent = "−" + E.toFixed(1);

      var cf = G - R / 2 - E;
      var ff = G - R / 2;
      var fpF = G - R;
      var fpM = G;

      if (mCF) {
        mCF.textContent = fmtSigned(cf, 1) + " , " + fmtSigned(cf, 1);
        mCF.className = cf > 0.05 ? "pos" : (cf < -0.05 ? "neg" : "neu");
      }
      if (mCP) { mCP.textContent = "0.0 , 0.0"; mCP.className = "neu"; }
      if (mFF) {
        mFF.textContent = fmtSigned(ff, 1) + " , " + fmtSigned(ff, 1);
        mFF.className = ff > 0.05 ? "pos" : (ff < -0.05 ? "neg" : "neu");
      }
      if (mFP) {
        mFP.textContent = fmtSigned(fpF, 1) + " , " + fmtSigned(fpM, 1);
        mFP.className = fpF < -0.05 ? "neg" : "pos";
      }

      if (reg.kind === "cycle") {
        if (tEqX) tEqX.textContent = (reg.xStar * 100).toFixed(1) + "%";
        if (tEqXSub) {
          tEqXSub.textContent = (G === 15 && R === 20 && E === 3) ? "道金斯精确解 5/8" : "(R−G)/(R−G+E)";
        }
        if (tEqY) tEqY.textContent = (reg.yStar * 100).toFixed(1) + "%";
        if (tEqYSub) {
          tEqYSub.textContent = (G === 15 && R === 20 && E === 3) ? "道金斯精确解 5/6" : "R / [2(G−E)]";
        }
        if (tRegime) { tRegime.textContent = "顺时针闭合震荡"; tRegime.style.color = COLORS.gold; }
        if (tRegimeSub) tRegimeSub.textContent = "满足 G < R < 2(G−E)";
      } else if (reg.kind === "low_r") {
        if (tEqX) tEqX.textContent = "0.0%";
        if (tEqXSub) tEqXSub.textContent = "负心汉彻底清场";
        if (tEqY) tEqY.textContent = "0.0%";
        if (tEqYSub) tEqYSub.textContent = "轻浮雌性严格占优";
        if (tRegime) { tRegime.textContent = "单亲放养坍塌"; tRegime.style.color = COLORS.sky; }
        if (tRegimeSub) tRegimeSub.textContent = "R ≤ G：独自育儿仍净赚";
      } else if (reg.kind === "free_courtship") {
        if (tEqX) tEqX.textContent = "100.0%";
        if (tEqXSub) tEqXSub.textContent = "忠实雄性独占全图";
        if (tEqY) tEqY.textContent = "100.0%";
        if (tEqYSub) tEqYSub.textContent = "零耗时求偶无代价";
        if (tRegime) { tRegime.textContent = "忠实家庭统一"; tRegime.style.color = COLORS.mint; }
        if (tRegimeSub) tRegimeSub.textContent = "E = 0：考验免费";
      } else {
        if (tEqX) tEqX.textContent = "0.0%";
        if (tEqXSub) tEqXSub.textContent = "忠实雄性亏损出局";
        if (tEqY) tEqY.textContent = "100.0%";
        if (tEqYSub) tEqYSub.textContent = "腼腆雌性全面拒婚";
        if (tRegime) { tRegime.textContent = "求偶僵局停摆"; tRegime.style.color = COLORS.coral; }
        if (tRegimeSub) tRegimeSub.textContent = "G − R/2 − E ≤ 0";
      }

      if (tNow) {
        tNow.textContent = "忠实 " + Math.round(cur.x * 100) + "% · 腼腆 " + Math.round(cur.y * 100) + "%";
      }
      if (tNowSub) {
        tNowSub.textContent = running ? "震荡模拟进行中…" : "点击左图可任选新起点";
      }

      if (coach) {
        if (reg.kind === "low_r") {
          coach.textContent = "育儿成本 R=" + R + " 已不高于子代收益 G=" + G + "！即便遭抛弃，轻浮雌性依然净赚 " + fmtSigned(fpF, 1) + "，漫长求偶毫无意义，系统一路坍塌至左下角 (0%, 0%)。";
        } else if (reg.kind === "free_courtship") {
          coach.textContent = "求偶考验耗时 E 归零！腼腆雌性免费筛掉全部负心汉且不损收益，轻浮雌性失去省时优势，轨迹直奔右上角 (100%, 100%)。";
        } else if (reg.kind === "deadlock") {
          coach.textContent = "注意矩阵左上角：腼腆遇忠实净收益跌至 " + fmtSigned(cf, 1) + "（≤0），连忠实雄性都扛不住考验与育儿叠加成本，轨道滑向左上角 (0%, 100%) 陷入不婚僵局！";
        } else {
          coach.textContent = "当前处于震荡窗口：轨道绕中心 (" + (reg.xStar * 100).toFixed(1) + "%, " + (reg.yStar * 100).toFixed(1) + "%) 顺时针闭合循环。试着在左图不同位置点一下，看靠近中心与远离中心的轨道大小。";
        }
      }
      if (verdict) {
        if (reg.kind === "low_r") {
          verdict.textContent = "当单亲育儿不再亏本（R≤G），求偶考验瓦解，全员转向轻浮与负心汉。";
        } else if (reg.kind === "free_courtship") {
          verdict.textContent = "当求偶考验零耗损（E=0），腼腆免费筛出忠实型，稳定在全员忠诚。";
        } else if (reg.kind === "deadlock") {
          verdict.textContent = "考验与育儿总耗压过收益（G−R/2−E≤0），忠实型出局，雌性全面拒婚。";
        } else {
          verdict.textContent = "两性策略绕 (" + (reg.xStar * 100).toFixed(1) + "%, " + (reg.yStar * 100).toFixed(1) + "%) 顺时针闭合震荡，四策略此消彼长。";
        }
      }
    }

    function drawPhase() {
      var W = PHASE_W, H = PHASE_H;
      var pad = PHASE_PAD;
      var gw = W - pad.l - pad.r;
      var gh = H - pad.t - pad.b;
      var ctx = setupHiDPI(cvPhase, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      function px(x) { return pad.l + x * gw; }
      function py(y) { return pad.t + (1 - y) * gh; }

      // Grid & axes
      ctx.lineWidth = 1;
      ctx.font = "10.5px monospace";
      for (var i = 0; i <= 4; i++) {
        var frac = i / 4;
        var gx = px(frac);
        var gy = py(frac);
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath(); ctx.moveTo(gx, pad.t); ctx.lineTo(gx, H - pad.b); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(pad.l, gy); ctx.lineTo(W - pad.r, gy); ctx.stroke();

        ctx.fillStyle = COLORS.muted;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText((i * 25) + "%", gx, H - pad.b + 7);
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText((i * 25) + "%", pad.l - 6, gy);
      }

      // Vector field (8 x 8 directional ticks)
      var gridN = 8;
      for (var ix = 0; ix < gridN; ix++) {
        for (var iy = 0; iy < gridN; iy++) {
          var vx0 = (ix + 0.5) / gridN;
          var vy0 = (iy + 0.5) / gridN;
          var d = deriv(vx0, vy0);
          var mag = Math.sqrt(d.dx * d.dx + d.dy * d.dy);
          if (mag < 1e-4) continue;
          var len = 11;
          var ux = (d.dx / mag) * len;
          var uy = -(d.dy / mag) * len;
          var cx = px(vx0), cy = py(vy0);
          ctx.strokeStyle = "rgba(142, 163, 152, 0.28)";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(cx - ux * 0.45, cy - uy * 0.45);
          ctx.lineTo(cx + ux * 0.55, cy + uy * 0.55);
          ctx.stroke();
          // Tiny arrowhead
          var ang = Math.atan2(uy, ux);
          var ax = cx + ux * 0.55, ay = cy + uy * 0.55;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(ax - 3.6 * Math.cos(ang - 0.55), ay - 3.6 * Math.sin(ang - 0.55));
          ctx.moveTo(ax, ay);
          ctx.lineTo(ax - 3.6 * Math.cos(ang + 0.55), ay - 3.6 * Math.sin(ang + 0.55));
          ctx.stroke();
        }
      }

      // Frame & titles
      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.3;
      ctx.strokeRect(pad.l, pad.t, gw, gh);

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("2D PHASE PORTRAIT · 两性相空间", pad.l, 18);

      ctx.font = "11.5px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("忠实型雄性占比 x →", pad.l + gw / 2, H - 10);

      ctx.save();
      ctx.translate(14, pad.t + gh / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("腼腆型雌性占比 y →", 0, 0);
      ctx.restore();

      // Nullclines & Equilibrium target
      var reg = analyzeRegime();
      if (reg.kind === "cycle") {
        var ex = px(reg.xStar), ey = py(reg.yStar);
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = "rgba(94, 184, 232, 0.45)";
        ctx.beginPath(); ctx.moveTo(ex, pad.t); ctx.lineTo(ex, H - pad.b); ctx.stroke();
        ctx.strokeStyle = "rgba(82, 209, 160, 0.45)";
        ctx.beginPath(); ctx.moveTo(pad.l, ey); ctx.lineTo(W - pad.r, ey); ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = COLORS.bg;
        ctx.strokeStyle = COLORS.gold;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(ex, ey, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = COLORS.gold;
        ctx.beginPath(); ctx.arc(ex, ey, 2.2, 0, Math.PI * 2); ctx.fill();

        ctx.font = "bold 10.5px monospace";
        ctx.textAlign = reg.xStar > 0.7 ? "right" : "left";
        ctx.textBaseline = "bottom";
        ctx.fillText(
          "(" + (reg.xStar * 100).toFixed(1) + "%, " + (reg.yStar * 100).toFixed(1) + "%)",
          reg.xStar > 0.7 ? ex - 8 : ex + 8,
          ey - 7
        );
      } else {
        var sx = px(reg.xStar), sy = py(reg.yStar);
        ctx.strokeStyle = reg.kind === "low_r" ? COLORS.sky : (reg.kind === "free_courtship" ? COLORS.mint : COLORS.coral);
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(sx, sy, 8, 0, Math.PI * 2); ctx.stroke();
      }

      // Trajectory ribbon
      if (history.length > 1) {
        for (var k = 1; k < history.length; k++) {
          var alpha = 0.18 + 0.82 * (k / history.length);
          ctx.strokeStyle = "rgba(242, 179, 73, " + alpha.toFixed(2) + ")";
          ctx.lineWidth = 1.4 + 1.4 * (k / history.length);
          ctx.beginPath();
          ctx.moveTo(px(history[k - 1].x), py(history[k - 1].y));
          ctx.lineTo(px(history[k].x), py(history[k].y));
          ctx.stroke();
        }
        // Start marker
        var st0 = history[0];
        ctx.fillStyle = COLORS.muted;
        ctx.beginPath(); ctx.arc(px(st0.x), py(st0.y), 3.2, 0, Math.PI * 2); ctx.fill();

        // Live head dot
        var hd = history[history.length - 1];
        ctx.fillStyle = COLORS.coral;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(px(hd.x), py(hd.y), 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }

    function drawTime() {
      var W = TIME_W, H = TIME_H;
      var pad = { l: 46, r: 18, t: 30, b: 44 };
      var gw = W - pad.l - pad.r;
      var gh = H - pad.t - pad.b;
      var ctx = setupHiDPI(cvTime, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("TIME SERIES · 两性策略占比随世代震荡", pad.l, 18);

      for (var p = 0; p <= 4; p++) {
        var yy = pad.t + (1 - p / 4) * gh;
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pad.l, yy); ctx.lineTo(W - pad.r, yy); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.font = "10.5px monospace";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText((p * 25) + "%", pad.l - 6, yy);
      }

      var reg = analyzeRegime();
      if (reg.kind === "cycle") {
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.1;
        var yEqX = pad.t + (1 - reg.xStar) * gh;
        var yEqY = pad.t + (1 - reg.yStar) * gh;
        ctx.strokeStyle = "rgba(94, 184, 232, 0.45)";
        ctx.beginPath(); ctx.moveTo(pad.l, yEqX); ctx.lineTo(W - pad.r, yEqX); ctx.stroke();
        ctx.strokeStyle = "rgba(82, 209, 160, 0.45)";
        ctx.beginPath(); ctx.moveTo(pad.l, yEqY); ctx.lineTo(W - pad.r, yEqY); ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.3;
      ctx.strokeRect(pad.l, pad.t, gw, gh);

      var spanN = Math.max(80, history.length - 1);
      function tx(idx) { return pad.l + (idx / spanN) * gw; }
      function ty(val) { return pad.t + (1 - val) * gh; }

      if (history.length > 1) {
        // Faithful males x(t)
        ctx.strokeStyle = COLORS.sky;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (var i = 0; i < history.length; i++) {
          if (i === 0) ctx.moveTo(tx(i), ty(history[i].x)); else ctx.lineTo(tx(i), ty(history[i].x));
        }
        ctx.stroke();

        // Coy females y(t)
        ctx.strokeStyle = COLORS.mint;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (var j = 0; j < history.length; j++) {
          if (j === 0) ctx.moveTo(tx(j), ty(history[j].y)); else ctx.lineTo(tx(j), ty(history[j].y));
        }
        ctx.stroke();

        var last = history.length - 1;
        ctx.fillStyle = COLORS.sky;
        ctx.beginPath(); ctx.arc(tx(last), ty(history[last].x), 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = COLORS.mint;
        ctx.beginPath(); ctx.arc(tx(last), ty(history[last].y), 4, 0, Math.PI * 2); ctx.fill();
      }

      // Legend bottom
      ctx.font = "bold 11.5px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.sky;
      ctx.fillText("━ 忠实型雄性 x(t)", pad.l, H - 18);
      ctx.fillStyle = COLORS.mint;
      ctx.fillText("━ 腼腆型雌性 y(t)", pad.l + 146, H - 18);
      ctx.fillStyle = COLORS.muted;
      ctx.font = "10.5px monospace";
      ctx.textAlign = "right";
      ctx.fillText("步数 t=" + stepCount, W - pad.r, H - 18);
    }

    function renderAll() {
      updateReadouts();
      drawPhase();
      drawTime();
    }

    function resetOrbit(x0, y0, preSteps, autoStart) {
      running = false;
      if (btnPlay) btnPlay.textContent = "▶ 运行震荡";
      startPos.x = clamp01(typeof x0 === "number" ? x0 : startPos.x);
      startPos.y = clamp01(typeof y0 === "number" ? y0 : startPos.y);
      cur.x = startPos.x;
      cur.y = startPos.y;
      stepCount = 0;
      history = [{ t: 0, x: cur.x, y: cur.y }];
      var pre = typeof preSteps === "number" ? preSteps : 0;
      for (var i = 0; i < pre; i++) rk4Step(DT);
      stopAt = stepCount + 220;
      renderAll();
      if (autoStart) {
        running = true;
        if (btnPlay) btnPlay.textContent = "⏸ 暂停震荡";
        lastTick = performance.now();
        ensureLoop();
      }
    }

    function loop(ts) {
      if (running) {
        if (ts - lastTick > 38) {
          rk4Step(DT);
          lastTick = ts;
          if (stepCount >= stopAt) {
            running = false;
            if (btnPlay) btnPlay.textContent = "▶ 继续震荡";
          }
          renderAll();
        }
      }
      if (running) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = null;
      }
    }

    function ensureLoop() {
      if (!rafId) rafId = requestAnimationFrame(loop);
    }

    function applyPreset(name, autoStart, markTried) {
      var cfg = PRESETS[name];
      if (!cfg) return;
      params.G = cfg.G;
      params.R = cfg.R;
      params.E = cfg.E;
      if (sG) sG.value = String(cfg.G);
      if (sR) sR.value = String(cfg.R);
      if (sE) sE.value = String(cfg.E);
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-6b-preset") === name);
      }
      resetOrbit(cfg.x0, cfg.y0, autoStart ? 18 : cfg.pre, !!autoStart);
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-6b");
    }

    if (btnPlay) {
      btnPlay.addEventListener("click", function () {
        if (!running && stepCount >= stopAt) stopAt = stepCount + 220;
        running = !running;
        btnPlay.textContent = running ? "⏸ 暂停震荡" : "▶ 继续震荡";
        updateReadouts();
        if (running) {
          lastTick = performance.now();
          ensureLoop();
        }
        if (window.Unboring) window.Unboring.markLabTried("lab-6b");
      });
    }
    if (btnStep) {
      btnStep.addEventListener("click", function () {
        running = false;
        if (btnPlay) btnPlay.textContent = "▶ 继续震荡";
        for (var i = 0; i < 10; i++) rk4Step(DT);
        renderAll();
        if (window.Unboring) window.Unboring.markLabTried("lab-6b");
      });
    }
    if (btnReset) {
      btnReset.addEventListener("click", function () {
        resetOrbit(startPos.x, startPos.y, 18, false);
        if (window.Unboring) window.Unboring.markLabTried("lab-6b");
      });
    }

    // Click Phase Portrait to pick custom starting state (x0, y0)
    cvPhase.addEventListener("click", function (ev) {
      var rect = cvPhase.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var lx = ((ev.clientX - rect.left) / rect.width) * PHASE_W;
      var ly = ((ev.clientY - rect.top) / rect.height) * PHASE_H;
      var gw = PHASE_W - PHASE_PAD.l - PHASE_PAD.r;
      var gh = PHASE_H - PHASE_PAD.t - PHASE_PAD.b;
      var nx = (lx - PHASE_PAD.l) / gw;
      var ny = 1 - (ly - PHASE_PAD.t) / gh;
      if (nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1) {
        nx = Math.max(0.04, Math.min(0.96, nx));
        ny = Math.max(0.04, Math.min(0.96, ny));
        resetOrbit(nx, ny, 14, true);
        if (window.Unboring) window.Unboring.markLabTried("lab-6b");
      }
    });

    function bindSlider(el, key) {
      if (!el) return;
      el.addEventListener("input", function () {
        params[key] = parseFloat(el.value);
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        resetOrbit(startPos.x, startPos.y, 85, false);
        if (window.Unboring) window.Unboring.markLabTried("lab-6b");
      });
    }
    bindSlider(sG, "G");
    bindSlider(sR, "R");
    bindSlider(sE, "E");

    for (var b = 0; b < presetBtns.length; b++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-6b-preset"), true, true);
        });
      })(presetBtns[b]);
    }

    window.addEventListener("resize", renderAll);
    // Initial vivid populated render with 1.1 full orbits already visible
    applyPreset("dawkins", false, false);

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     LAB 6C: Concorde Fallacy & Abandonment Lab (Dawkins & Carlisle, 1976)
     ======================================================================== */
  var lab6c = (function () {
    var cv = document.getElementById("cv-6c");
    if (!cv) return null;

    var sS = document.getElementById("s6c-s");
    var sF = document.getElementById("s6c-f");
    var sN = document.getElementById("s6c-n");
    var oS = document.getElementById("o6c-s");
    var oF = document.getElementById("o6c-f");
    var oN = document.getElementById("o6c-n");

    var tStay = document.getElementById("t6c-stay");
    var tStaySub = document.getElementById("t6c-stay-sub");
    var tNew = document.getElementById("t6c-new");
    var tNewSub = document.getElementById("t6c-new-sub");
    var tOpt = document.getElementById("t6c-opt");
    var tOptSub = document.getElementById("t6c-opt-sub");
    var tFall = document.getElementById("t6c-fall");
    var tFallSub = document.getElementById("t6c-fall-sub");

    var coach = document.getElementById("coach-6c");
    var verdict = document.getElementById("verdict-6c");
    var presetBtns = document.querySelectorAll("[data-6c-preset]");

    // Gross offspring fitness of completing current clutch = 100; 1 week = 10 energy units
    // Concorde fallacist adds illusory attachment bonus = +6 * S (60% of sunk cost) to staying
    var state = { S: 6.0, F: 5.5, N: 55 };
    var PRESETS = {
      concorde_trap:  { S: 6.0, F: 5.5, N: 55 },
      zero_sunk:      { S: 0.0, F: 5.5, N: 55 },
      almost_fledged: { S: 6.0, F: 2.5, N: 55 },
      costly_restart: { S: 2.0, F: 6.5, N: 25 }
    };

    function draw() {
      var S = state.S, F = state.F, N = state.N;
      var sunkCost = 10 * S;
      var remCost = 10 * F;
      var stayFuture = 100 - remCost;
      var newFuture = N;
      var diff = stayFuture - newFuture;

      var optStay = stayFuture >= newFuture;
      var fallStay = (stayFuture + 6 * S) >= newFuture;
      var inTrap = (!optStay) && fallStay;
      var trapLoss = inTrap ? (newFuture - stayFuture) : 0;

      if (oS) oS.textContent = S.toFixed(1) + " 周（−" + Math.round(sunkCost) + "）";
      if (oF) oF.textContent = F.toFixed(1) + " 周（−" + Math.round(remCost) + "）";
      if (oN) oN.textContent = "+" + N + " 分";

      if (tStay) {
        tStay.textContent = fmtSigned(stayFuture, 0) + " 分";
        tStay.style.color = stayFuture >= newFuture ? COLORS.mint : COLORS.coral;
      }
      if (tStaySub) tStaySub.textContent = "成巢 100 − 剩余投入 " + Math.round(remCost);

      if (tNew) tNew.textContent = "+" + N + " 分";
      if (tNewSub) tNewSub.textContent = "总账差 Δ = " + fmtSigned(diff, 0) + "（与 S 无关）";

      if (tOpt) {
        tOpt.textContent = optStay ? "理性留守硬扛" : "果断止损重开";
        tOpt.style.color = optStay ? COLORS.mint : COLORS.sky;
      }
      if (tOptSub) {
        tOptSub.textContent = "未来实得 " + fmtSigned(optStay ? stayFuture : newFuture, 0) + " 分（最优）";
      }

      if (tFall) {
        if (inTrap) {
          tFall.textContent = "执迷硬扛 · 亏 " + Math.round(trapLoss) + " 分";
          tFall.style.color = COLORS.coral;
        } else {
          tFall.textContent = fallStay ? "碰巧留守 · 无额外损失" : "止损重开 · 无额外损失";
          tFall.style.color = COLORS.gold;
        }
      }
      if (tFallSub) {
        if (inTrap) tFallSub.textContent = "已落入红色协和陷阱区！";
        else if (optStay) tFallSub.textContent = "因未来确实划算（非因沉没成本）";
        else tFallSub.textContent = "沉没错觉尚不足以扭曲结果";
      }

      if (coach) {
        if (inTrap) {
          coach.textContent = "典型协和陷阱！硬扛未来只赚 " + fmtSigned(stayFuture, 0) + "，重开能赚 +" + N + "。执念者被沉没的 " + S.toFixed(1) + " 周绑架而死守旧窝，白白少赚 " + Math.round(trapLoss) + " 分繁殖收益。把 S 拖回 0 周验证一下！";
        } else if (optStay) {
          coach.textContent = "此时理性最优确实是「留守硬扛」，但这绝非因为过去投入了 " + S.toFixed(1) + " 周，而是因为剩余投入仅 " + F.toFixed(1) + " 周（或重开仅值 +" + N + "），未来账面领先 " + fmtSigned(diff, 0) + " 分！";
        } else {
          coach.textContent = "两位决策者此刻都选择止损重开（+" + N + " > " + fmtSigned(stayFuture, 0) + "）。现在试着把「已经投入的沉没成本 S」向右拖大：看执念者何时被拽进红色陷阱区！";
        }
      }
      if (verdict) {
        if (inTrap) {
          verdict.textContent = "执念者被 " + S.toFixed(1) + " 周沉没成本绑架，错失止损重开，比最优策略白亏 " + Math.round(trapLoss) + " 分。";
        } else if (optStay) {
          verdict.textContent = "留守划算源于剩余投入小或重开太贵，把沉没成本归零结论依然不变。";
        } else {
          verdict.textContent = "沉没成本在两条路中同步抵消，只有剩余投入与重开收益决定去留。";
        }
      }

      // Draw Canvas: Left = Sunk vs Future Stacked Proof; Right = 2D Decision Map (S vs F)
      var W = 800, H = 310;
      var ctx = setupHiDPI(cv, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var splitX = 406;

      /* ---- Left Panel: Stacked Bar Proof ---- */
      var lp = { l: 52, r: splitX - 24, t: 36, b: H - 44 };
      var lw = lp.r - lp.l, lh = lp.b - lp.t;
      var vMin = -105, vMax = 100;
      function ly(val) {
        var cl = Math.max(vMin, Math.min(vMax, val));
        return lp.t + (1 - (cl - vMin) / (vMax - vMin)) * lh;
      }

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("沉没成本基底 vs 未来边际净收益", lp.l, 20);

      var yTicks = [-80, -40, 0, 40, 80];
      ctx.font = "10.5px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (var ti = 0; ti < yTicks.length; ti++) {
        var tv = yTicks[ti];
        var ty = ly(tv);
        ctx.strokeStyle = tv === 0 ? "#4c6c5c" : COLORS.grid;
        ctx.lineWidth = tv === 0 ? 1.5 : 1;
        ctx.beginPath(); ctx.moveTo(lp.l, ty); ctx.lineTo(lp.r, ty); ctx.stroke();
        ctx.fillStyle = tv === 0 ? COLORS.text : COLORS.muted;
        ctx.fillText(tv > 0 ? "+" + tv : String(tv), lp.l - 7, ty);
      }

      var yZero = ly(0);
      var barW = 76;
      var bx1 = lp.l + lw * 0.27 - barW / 2;
      var bx2 = lp.l + lw * 0.73 - barW / 2;
      var ySunk = ly(-sunkCost);

      // Sunk cost blocks (IDENTICAL below zero on BOTH bars)
      if (sunkCost > 0.1) {
        var sh = ySunk - yZero;
        var xs = [bx1, bx2];
        for (var si = 0; si < 2; si++) {
          ctx.fillStyle = "rgba(110, 126, 118, 0.34)";
          ctx.fillRect(xs[si], yZero, barW, sh);
          ctx.strokeStyle = COLORS.sunk;
          ctx.lineWidth = 1.2;
          ctx.strokeRect(xs[si], yZero, barW, sh);
          if (sh > 18) {
            ctx.fillStyle = COLORS.muted;
            ctx.font = "10.5px monospace";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("沉没 −" + Math.round(sunkCost), xs[si] + barW / 2, yZero + sh / 2);
          }
        }
        // Horizontal equality connector proving sunk cost cancels identically
        ctx.strokeStyle = "rgba(142, 163, 152, 0.5)";
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(bx1 + barW, ySunk);
        ctx.lineTo(bx2, ySunk);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = COLORS.muted;
        ctx.font = "10px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText("两边同步抵消", (bx1 + barW + bx2) / 2, ySunk - 2);
      }

      // Future bar 1: Stay (if negative, stack below sunk base so zero overlap)
      var yStay = ly(stayFuture);
      ctx.fillStyle = optStay ? "rgba(82, 209, 160, 0.78)" : "rgba(242, 107, 91, 0.76)";
      if (stayFuture >= 0) {
        ctx.fillRect(bx1, yStay, barW, yZero - yStay);
        ctx.fillStyle = optStay ? COLORS.mint : COLORS.coral;
        ctx.font = "bold 12px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(fmtSigned(stayFuture, 0), bx1 + barW / 2, yStay - 4);
      } else {
        var yStayBot = ly(-sunkCost + stayFuture);
        ctx.fillRect(bx1, ySunk, barW, Math.max(4, yStayBot - ySunk));
        ctx.fillStyle = COLORS.coral;
        ctx.font = "bold 11.5px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText("净损 " + fmtSigned(stayFuture, 0), bx1 + barW / 2, yZero - 4);
      }

      // Future bar 2: Restart new brood
      var yNew = ly(newFuture);
      ctx.fillStyle = !optStay ? "rgba(94, 184, 232, 0.85)" : "rgba(94, 184, 232, 0.45)";
      ctx.fillRect(bx2, yNew, barW, yZero - yNew);
      ctx.fillStyle = COLORS.sky;
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText("+" + N, bx2 + barW / 2, yNew - 4);

      // Delta bracket between future tops
      var midX = (bx1 + barW + bx2) / 2;
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(bx1 + barW + 4, yStay);
      ctx.lineTo(midX, yStay);
      ctx.lineTo(midX, yNew);
      ctx.lineTo(bx2 - 4, yNew);
      ctx.stroke();

      ctx.fillStyle = COLORS.gold;
      ctx.font = "bold 10.5px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Δ=" + fmtSigned(diff, 0), midX, (yStay + yNew) / 2 - (Math.abs(yStay - yNew) < 16 ? 12 : 0));

      // Column labels
      ctx.fillStyle = COLORS.text;
      ctx.font = "11.5px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText("硬扛当前窝", bx1 + barW / 2, lp.b + 10);
      ctx.fillText("止损重开新窝", bx2 + barW / 2, lp.b + 10);

      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(lp.l, lp.t, lw, lh);

      /* ---- Right Panel: 2D Decision Map (S vs F) ---- */
      var rp = { l: splitX + 42, r: W - 20, t: 36, b: H - 44 };
      var rw = rp.r - rp.l, rh = rp.b - rp.t;
      var sMax = 8, fMin = 1, fMax = 12;

      function rx(sVal) { return rp.l + (sVal / sMax) * rw; }
      function ry(fVal) {
        var cl = Math.max(fMin, Math.min(fMax, fVal));
        return rp.t + (1 - (cl - fMin) / (fMax - fMin)) * rh;
      }

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("决策地图：横轴沉没 S vs 纵轴剩余 F", rp.l, 20);

      var fOpt = (100 - N) / 10; // Horizontal rational cutoff
      var fOptClamped = Math.max(fMin, Math.min(fMax, fOpt));

      // Rational Stay Zone (below fOpt)
      if (fOptClamped > fMin) {
        ctx.fillStyle = "rgba(82, 209, 160, 0.10)";
        ctx.fillRect(rp.l, ry(fOptClamped), rw, rp.b - ry(fOptClamped));
      }

      // Concorde Trap Wedge: between F = fOpt and F = fOpt + 0.6*S
      ctx.fillStyle = "rgba(242, 107, 91, 0.22)";
      ctx.beginPath();
      ctx.moveTo(rx(0), ry(fOptClamped));
      for (var si2 = 0; si2 <= 40; si2++) {
        var sv = (si2 / 40) * sMax;
        var fc = Math.max(fMin, Math.min(fMax, fOpt + 0.6 * sv));
        ctx.lineTo(rx(sv), ry(fc));
      }
      ctx.lineTo(rx(sMax), ry(fOptClamped));
      ctx.closePath();
      ctx.fill();

      // Grid lines
      ctx.lineWidth = 1;
      ctx.font = "10.5px monospace";
      for (var fs = 2; fs <= 12; fs += 2) {
        var fy = ry(fs);
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath(); ctx.moveTo(rp.l, fy); ctx.lineTo(rp.r, fy); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(fs + "w", rp.l - 6, fy);
      }
      for (var ss = 0; ss <= 8; ss += 2) {
        var sx2 = rx(ss);
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath(); ctx.moveTo(sx2, rp.t); ctx.lineTo(sx2, rp.b); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(ss + "周", sx2, rp.b + 7);
      }

      // Sloped Concorde Fallacist boundary
      ctx.strokeStyle = COLORS.coral;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (var sc = 0; sc <= 40; sc++) {
        var sv2 = (sc / 40) * sMax;
        var fc2 = fOpt + 0.6 * sv2;
        var clampedFc = Math.max(fMin, Math.min(fMax, fc2));
        if (sc === 0) ctx.moveTo(rx(sv2), ry(clampedFc)); else ctx.lineTo(rx(sv2), ry(clampedFc));
      }
      ctx.stroke();

      // Flat Optimal Marginal boundary
      if (fOpt >= fMin && fOpt <= fMax) {
        var yOptLine = ry(fOpt);
        ctx.strokeStyle = COLORS.gold;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(rp.l, yOptLine);
        ctx.lineTo(rp.r, yOptLine);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = COLORS.gold;
        ctx.font = "bold 10.5px monospace";
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        ctx.fillText("最优水平线 F*=" + fOpt.toFixed(1) + "w", rp.r - 4, yOptLine - 4);
      }

      // Zone labels
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      if (fOpt < 10.5) {
        var labelY = ry(Math.min(fMax - 0.8, fOpt + 1.8));
        ctx.fillStyle = COLORS.coral;
        ctx.fillText("⚡ 协和陷阱区", rp.r - 8, labelY);
      }
      if (fOpt > 2.4) {
        ctx.fillStyle = COLORS.mint;
        ctx.textAlign = "left";
        ctx.fillText("理性留守区", rp.l + 8, ry(Math.max(1.5, fOpt * 0.55)));
      }

      // Frame
      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(rp.l, rp.t, rw, rh);

      // Horizontal guide at current F (shows dragging S moves strictly horizontally!)
      var curX = rx(S), curY = ry(F);
      ctx.strokeStyle = "rgba(232, 239, 233, 0.25)";
      ctx.lineWidth = 1.1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(rp.l, curY); ctx.lineTo(rp.r, curY); ctx.stroke();
      ctx.setLineDash([]);

      // Current state marker
      ctx.fillStyle = inTrap ? COLORS.coral : (optStay ? COLORS.mint : COLORS.sky);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(curX, curY, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11.5px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("已投入沉没成本 S（周）→", rp.l + rw / 2, H - 10);
    }

    function applyPreset(name, markTried) {
      var cfg = PRESETS[name];
      if (!cfg) return;
      state.S = cfg.S;
      state.F = cfg.F;
      state.N = cfg.N;
      if (sS) sS.value = String(cfg.S);
      if (sF) sF.value = String(cfg.F);
      if (sN) sN.value = String(cfg.N);
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-6c-preset") === name);
      }
      draw();
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-6c");
    }

    function bind(el, key) {
      if (!el) return;
      el.addEventListener("input", function () {
        state[key] = parseFloat(el.value);
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        draw();
        if (window.Unboring) window.Unboring.markLabTried("lab-6c");
      });
    }

    bind(sS, "S");
    bind(sF, "F");
    bind(sN, "N");

    for (var i = 0; i < presetBtns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-6c-preset"), true);
        });
      })(presetBtns[i]);
    }

    window.addEventListener("resize", draw);
    draw();

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     Bridge: Quiz "Jump to Simulation" Verification Events
     ======================================================================== */
  window.addEventListener("unboring:load-sim", function (e) {
    var d = (e && e.detail) || {};
    if (d.labId === "lab-6a" && lab6a && d.preset) {
      lab6a.applyPreset(d.preset, true);
    } else if (d.labId === "lab-6b" && lab6b && d.preset) {
      lab6b.applyPreset(d.preset, true, true);
    } else if (d.labId === "lab-6c" && lab6c && d.preset) {
      lab6c.applyPreset(d.preset, true);
    }
  });
})();
