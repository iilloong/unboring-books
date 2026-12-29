/* ==========================================================================
   《自私的基因》第 07 章 · 3 座实时重复博弈与互惠仿真仪
   - LAB 7A: 未来阴影门槛仪（Shadow of the Future w* Plotter）
   - LAB 7B: 阿克塞尔罗德生态循环锦标赛（6 策略 × 50 代 + 误传噪音 η）
   - LAB 7C: 吸血蝙蝠血债账本（Wilkinson 1984 · 12 蝠 60 晚树洞互惠网络）
   ========================================================================== */
(function () {
  "use strict";

  var COLORS = {
    bg: "#0c1210",
    grid: "#1b2822",
    axis: "#4b6658",
    text: "#d6e2db",
    muted: "#8ea398",
    TFT: "#52d1a0",
    TF2T: "#5eb8e8",
    PAV: "#f2b349",
    GRIM: "#b78bfa",
    ALLC: "#94e2c2",
    ALLD: "#f26b5b",
    gold: "#f2b349",
    coral: "#f26b5b",
    dove: "#52d1a0",
    blue: "#5eb8e8"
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
    if (!isFinite(n)) return "—";
    if (n > 0.0001) return "+" + n.toFixed(d);
    if (n < -0.0001) return "−" + Math.abs(n).toFixed(d);
    var z = "0";
    if (d > 0) {
      z += ".";
      for (var i = 0; i < d; i++) z += "0";
    }
    return z;
  }

  function makeLCG(seed) {
    var s = (seed >>> 0) || 1234567;
    return function () {
      s = (Math.imul ? Math.imul(s, 1664525) : ((s * 1664525) | 0)) + 1013904223;
      s = s >>> 0;
      return s / 4294967296;
    };
  }

  /* ========================================================================
     LAB 7A: Shadow of the Future w* Plotter
     ======================================================================== */
  var lab7a = (function () {
    var cv = document.getElementById("cv-7a");
    if (!cv) return null;

    var sT = document.getElementById("s7a-t");
    var sR = document.getElementById("s7a-r");
    var sP = document.getElementById("s7a-p");
    var sS = document.getElementById("s7a-s");
    var sW = document.getElementById("s7a-w");

    var oT = document.getElementById("o7a-t");
    var oR = document.getElementById("o7a-r");
    var oP = document.getElementById("o7a-p");
    var oS = document.getElementById("o7a-s");
    var oW = document.getElementById("o7a-w");

    var mCC = document.getElementById("m7a-cc");
    var mCD = document.getElementById("m7a-cd");
    var mDC = document.getElementById("m7a-dc");
    var mDD = document.getElementById("m7a-dd");

    var tWstar = document.getElementById("t7a-wstar");
    var tWsub = document.getElementById("t7a-wsub");
    var tTft = document.getElementById("t7a-tft");
    var tTftTot = document.getElementById("t7a-tft-tot");
    var tAlld = document.getElementById("t7a-alld");
    var tAlldTot = document.getElementById("t7a-alld-tot");
    var tAlt = document.getElementById("t7a-alt");
    var tAltTot = document.getElementById("t7a-alt-tot");

    var coach = document.getElementById("coach-7a");
    var verdict = document.getElementById("verdict-7a");
    var presetBtns = document.querySelectorAll("[data-7a-preset]");

    var st = { T: 5, R: 3, P: 1, S: 0, w: 0.75 };

    var PRESETS = {
      classic:     { T: 5, R: 3, P: 1, S: 0, w: 75 },
      oneshot:     { T: 5, R: 3, P: 1, S: 0, w: 10 },
      longterm:    { T: 5, R: 3, P: 1, S: 0, w: 90 },
      tempt9:      { T: 9, R: 3, P: 1, S: 0, w: 80 },
      q1_greyzone: { T: 5, R: 3, P: 1, S: 0, w: 60 }
    };

    function draw() {
      var T = st.T, R = st.R, P = st.P, S = st.S, w = st.w;
      var validPD = (T > R && R > P && P > S);
      var valid2R = (2 * R > T + S);

      var w1 = (T > P) ? (T - R) / (T - P) : 99;
      var w2 = (R > S) ? (T - R) / (R - S) : 99;
      var wStar = Math.max(w1, w2);
      var wLow = Math.min(w1, w2);

      // Normalized per-round discounted scores (1-w)*V (strictly order-preserving with total V)
      var vTft = R;
      var vAlld = (1 - w) * T + w * P;
      var vAlt = (T + w * S) / (1 + w);

      var expRounds = 1 / (1 - w);
      var totTft = R / (1 - w);
      var totAlld = T + (w * P) / (1 - w);
      var totAlt = (T + w * S) / (1 - w * w);

      if (oT) oT.textContent = fmtSigned(T, 1);
      if (oR) oR.textContent = fmtSigned(R, 1);
      if (oP) oP.textContent = fmtSigned(P, 1);
      if (oS) oS.textContent = fmtSigned(S, 1);
      if (oW) oW.textContent = Math.round(w * 100) + "%";

      if (mCC) mCC.textContent = "R = " + fmtSigned(R, 1);
      if (mCD) mCD.textContent = "S = " + fmtSigned(S, 1);
      if (mDC) mDC.textContent = "T = " + fmtSigned(T, 1);
      if (mDD) mDD.textContent = "P = " + fmtSigned(P, 1);

      if (tWstar) {
        if (!validPD) {
          tWstar.textContent = "非囚徒困境";
          tWstar.style.color = COLORS.coral;
        } else if (!valid2R) {
          tWstar.textContent = "不可达 (>100%)";
          tWstar.style.color = COLORS.coral;
        } else {
          tWstar.textContent = (wStar * 100).toFixed(1) + "%";
          tWstar.style.color = COLORS.gold;
        }
      }
      if (tWsub) {
        if (!validPD) {
          tWsub.textContent = "需满足 T > R > P > S";
        } else if (!valid2R) {
          tWsub.textContent = "2R ≤ T+S：防 ALLD " + (w1 * 100).toFixed(1) + "% · 交替无法阻挡";
        } else {
          tWsub.textContent = "防 ALLD " + (w1 * 100).toFixed(1) + "% · 防交替 " + (w2 * 100).toFixed(1) + "%";
        }
      }

      if (tTft) tTft.textContent = vTft.toFixed(2) + " /轮";
      if (tTftTot) tTftTot.textContent = "折现总分 " + totTft.toFixed(1) + "（约 " + expRounds.toFixed(1) + " 轮）";
      if (tAlld) tAlld.textContent = vAlld.toFixed(2) + " /轮";
      if (tAlldTot) tAlldTot.textContent = "折现总分 " + totAlld.toFixed(1);
      if (tAlt) tAlt.textContent = vAlt.toFixed(2) + " /轮";
      if (tAltTot) tAltTot.textContent = "折现总分 " + totAlt.toFixed(1);

      if (coach) {
        if (!validPD) {
          coach.textContent = "注意：当前分值打破了 T > R > P > S，已不是标准囚徒困境。把滑杆调回 T > R > P > S 即可恢复未来阴影门槛计算。";
        } else if (!valid2R) {
          coach.textContent = "你刚撞上了重复囚徒困境的第二条铁律 2R > T + S！此刻 T=" + T.toFixed(1) + " 冲破 2R=" + (2 * R).toFixed(1) + "，交替剥削者均分逼近 " + ((T + S) / 2).toFixed(2) + " > R，哪怕 w 逼近 100% 也防不住——试着把 R 抬高到 " + ((T + S) / 2 + 0.5).toFixed(1) + " 看看防线如何重建！";
        } else if (w >= wStar - 0.0005) {
          coach.textContent = "当前 w = " + Math.round(w * 100) + "% 已跨过临界门槛 w* = " + (wStar * 100).toFixed(1) + "%！预期交手 " + expRounds.toFixed(1) + " 轮，持续合作总分 " + totTft.toFixed(1) + " 同时压制 ALLD（" + totAlld.toFixed(1) + "）与交替背叛（" + totAlt.toFixed(1) + "）。";
        } else if (w >= wLow - 0.0005) {
          coach.textContent = "当前 w = " + Math.round(w * 100) + "% 落在琥珀色过渡灰区（" + (wLow * 100).toFixed(1) + "% 至 " + (wStar * 100).toFixed(1) + "%）：虽然已经压住 ALLD（" + vAlld.toFixed(2) + " < " + vTft.toFixed(2) + "），但交替背叛 CDCD（" + vAlt.toFixed(2) + "）依然能持续偷分！";
        } else {
          coach.textContent = "当前 w = " + Math.round(w * 100) + "% 偏低（预期仅打 " + expRounds.toFixed(1) + " 轮）：背叛者捞走首轮 T=" + T.toFixed(1) + " 后根本不怕秋后算账，ALLD 与 CDCD 双双压过合作。";
        }
      }

      if (verdict) {
        if (!validPD) {
          verdict.textContent = "当前分值打破 T>R>P>S 顺序，已不再构成标准囚徒困境。";
        } else if (!valid2R) {
          verdict.textContent = "诱惑 T 冲破 2R，交替剥削全程压过互助，合作防线失效。";
        } else if (w >= wStar - 0.0005) {
          verdict.textContent = "重逢概率跨过 w*，守信复利同时压制永远背叛与交替剥削。";
        } else if (w >= wLow - 0.0005) {
          verdict.textContent = "当前处于过渡灰区：压得住一类背叛，却仍防不住另一类偷袭。";
        } else {
          verdict.textContent = "未来阴影过薄，背叛者赚走首轮横财后离场，合作守不住。";
        }
      }

      // Render Canvas
      var W = 800, H = 340;
      var ctx = setupHiDPI(cv, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var pad = { l: 64, r: 30, t: 54, b: 54 };
      var gw = W - pad.l - pad.r;
      var gh = H - pad.t - pad.b;

      var wMax = 0.95;
      var yMin = Math.min(0, Math.floor(S - 0.5));
      var yMax = Math.max(6, Math.ceil(Math.max(T, R) + 0.8));

      function xOf(prob) { return pad.l + (Math.min(wMax, Math.max(0, prob)) / wMax) * gw; }
      function yOf(val) { return pad.t + (1 - (val - yMin) / (yMax - yMin)) * gh; }

      // Shaded regime zones
      if (validPD) {
        var xLow = xOf(Math.min(wMax, Math.max(0, wLow)));
        var xHigh = xOf(Math.min(wMax, Math.max(0, wStar)));

        // Left: Both defectors beat TFT
        ctx.fillStyle = "rgba(242, 107, 91, 0.08)";
        ctx.fillRect(pad.l, pad.t, Math.max(0, xLow - pad.l), gh);

        // Middle: Grey zone (one beat, one still wins)
        if (xHigh > xLow) {
          ctx.fillStyle = "rgba(242, 179, 73, 0.08)";
          ctx.fillRect(xLow, pad.t, xHigh - xLow, gh);
        }

        // Right: Cooperation stable zone
        if (valid2R && wStar < wMax) {
          ctx.fillStyle = "rgba(82, 209, 160, 0.09)";
          ctx.fillRect(xHigh, pad.t, W - pad.r - xHigh, gh);
        }
      }

      // Grid lines Y
      ctx.lineWidth = 1;
      ctx.font = "11px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      var yStep = (yMax - yMin) > 7 ? 2 : 1;
      for (var yv = yMin; yv <= yMax; yv += yStep) {
        var py = yOf(yv);
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath();
        ctx.moveTo(pad.l, py);
        ctx.lineTo(W - pad.r, py);
        ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.fillText(yv.toFixed(1), pad.l - 10, py);
      }

      // Grid lines X
      var xTicks = [0, 0.2, 0.4, 0.6, 0.8, 0.95];
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (var xi = 0; xi < xTicks.length; xi++) {
        var xx = xOf(xTicks[xi]);
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath();
        ctx.moveTo(xx, pad.t);
        ctx.lineTo(xx, H - pad.b);
        ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.fillText(Math.round(xTicks[xi] * 100) + "%", xx, H - pad.b + 10);
      }

      // Axes frame
      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(pad.l, pad.t);
      ctx.lineTo(pad.l, H - pad.b);
      ctx.lineTo(W - pad.r, H - pad.b);
      ctx.stroke();

      // Axis labels
      ctx.fillStyle = COLORS.muted;
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("下轮重逢概率 w（未来阴影厚度：从一锤子买卖 0% 到长相厮守 95%）", pad.l + gw / 2, H - 14);

      ctx.save();
      ctx.translate(18, pad.t + gh / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11.5px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("折现轮均分 (1−w)V", 0, 0);
      ctx.restore();

      // Curve 1: TFT vs TFT (constant R)
      ctx.strokeStyle = COLORS.TFT;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(xOf(0), yOf(R));
      ctx.lineTo(xOf(wMax), yOf(R));
      ctx.stroke();

      // Curve 2: ALLD vs TFT: (1-x)T + xP
      ctx.strokeStyle = COLORS.ALLD;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(xOf(0), yOf(T));
      ctx.lineTo(xOf(wMax), yOf((1 - wMax) * T + wMax * P));
      ctx.stroke();

      // Curve 3: CDCD vs TFT: (T + xS) / (1 + x)
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      var steps = 95;
      for (var k = 0; k <= steps; k++) {
        var wk = (k / steps) * wMax;
        var vk = (T + wk * S) / (1 + wk);
        var cx = xOf(wk);
        var cy = yOf(vk);
        if (k === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
      }
      ctx.stroke();

      // Threshold drop lines & markers
      if (validPD) {
        if (w1 > 0 && w1 <= wMax) {
          var x1 = xOf(w1), yR = yOf(R);
          ctx.strokeStyle = "rgba(242, 107, 91, 0.55)";
          ctx.lineWidth = 1.3;
          ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.moveTo(x1, yR); ctx.lineTo(x1, H - pad.b); ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = COLORS.bg;
          ctx.strokeStyle = COLORS.ALLD;
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(x1, yR, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

          ctx.fillStyle = COLORS.ALLD;
          ctx.font = "bold 11px monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          ctx.fillText("w1=" + (w1 * 100).toFixed(0) + "%", x1, H - pad.b - 6);
        }

        if (valid2R && w2 > 0 && w2 <= wMax) {
          var x2 = xOf(w2), yR2 = yOf(R);
          ctx.strokeStyle = "rgba(242, 179, 73, 0.7)";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.moveTo(x2, yR2); ctx.lineTo(x2, H - pad.b); ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = COLORS.bg;
          ctx.strokeStyle = COLORS.gold;
          ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.arc(x2, yR2, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

          ctx.fillStyle = COLORS.gold;
          ctx.font = "bold 11px monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          var lbl2 = (w2 >= w1 ? "w*=" : "w2=") + (w2 * 100).toFixed(1) + "%";
          ctx.fillText(lbl2, x2, H - pad.b - (Math.abs(w2 - w1) < 0.08 ? 20 : 6));
        }

        // Zone labels along bottom-inside
        ctx.font = "11px sans-serif";
        ctx.textBaseline = "top";
        if (wLow > 0.16) {
          ctx.fillStyle = "rgba(242, 107, 91, 0.85)";
          ctx.textAlign = "center";
          ctx.fillText("背叛占优区", (pad.l + xOf(Math.min(wMax, wLow))) / 2, pad.t + 8);
        }
        if (valid2R && wStar < wMax - 0.12) {
          ctx.fillStyle = "rgba(82, 209, 160, 0.9)";
          ctx.textAlign = "center";
          ctx.fillText("合作稳固区 (w ≥ w*)", (xOf(wStar) + W - pad.r) / 2, pad.t + 8);
        } else if (!valid2R) {
          ctx.fillStyle = "rgba(242, 107, 91, 0.92)";
          ctx.textAlign = "right";
          ctx.fillText("警告：2R ≤ T+S，CDCD 全程压过 TFT！", W - pad.r - 8, pad.t + 8);
        }
      }

      // Vertical probe at current w
      var curX = xOf(w);
      ctx.strokeStyle = "rgba(232, 239, 233, 0.45)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(curX, pad.t);
      ctx.lineTo(curX, H - pad.b);
      ctx.stroke();
      ctx.setLineDash([]);

      // Dots at current w
      var pts = [
        { y: yOf(vTft), col: COLORS.TFT },
        { y: yOf(vAlld), col: COLORS.ALLD },
        { y: yOf(vAlt), col: COLORS.gold }
      ];
      for (var pi = 0; pi < pts.length; pi++) {
        ctx.fillStyle = pts[pi].col;
        ctx.beginPath();
        ctx.arc(curX, pts[pi].y, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = COLORS.bg;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Probe pill label cleanly below legend & above plot top border
      ctx.fillStyle = "#17211d";
      ctx.strokeStyle = "#4b6658";
      ctx.lineWidth = 1;
      var pillW = 74, pillH = 20;
      var pillX = Math.max(pad.l + 2, Math.min(W - pad.r - pillW - 2, curX - pillW / 2));
      var pillY = pad.t - 24;
      ctx.fillRect(pillX, pillY, pillW, pillH);
      ctx.strokeRect(pillX, pillY, pillW, pillH);
      ctx.fillStyle = COLORS.text;
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("w = " + Math.round(w * 100) + "%", pillX + pillW / 2, pillY + pillH / 2);

      // Legend cleanly on top row (y = 15, zero overlap with probe pill at y = 30..50)
      ctx.font = "bold 11.5px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.TFT;
      ctx.fillText("━ TFT 对 TFT", pad.l, 15);
      ctx.fillStyle = COLORS.ALLD;
      ctx.fillText("━ ALLD 对 TFT", pad.l + 114, 15);
      ctx.fillStyle = COLORS.gold;
      ctx.fillText("━ 交替 CDCD 对 TFT", pad.l + 236, 15);
    }

    function applyPreset(name, markTried) {
      var cfg = PRESETS[name];
      if (!cfg) return;
      st.T = cfg.T; st.R = cfg.R; st.P = cfg.P; st.S = cfg.S; st.w = cfg.w / 100;
      if (sT) sT.value = cfg.T;
      if (sR) sR.value = cfg.R;
      if (sP) sP.value = cfg.P;
      if (sS) sS.value = cfg.S;
      if (sW) sW.value = cfg.w;
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-7a-preset") === name);
      }
      draw();
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-7a");
    }

    function bind(el, key, isPct) {
      if (!el) return;
      el.addEventListener("input", function () {
        var val = parseFloat(el.value);
        st[key] = isPct ? val / 100 : val;
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        draw();
        if (window.Unboring) window.Unboring.markLabTried("lab-7a");
      });
    }

    bind(sT, "T", false);
    bind(sR, "R", false);
    bind(sP, "P", false);
    bind(sS, "S", false);
    bind(sW, "w", true);

    for (var i = 0; i < presetBtns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-7a-preset"), true);
        });
      })(presetBtns[i]);
    }

    window.addEventListener("resize", draw);
    draw();

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     LAB 7B: Axelrod 6-Strategy Round-Robin & Noise Ecology (50 Generations)
     ======================================================================== */
  var lab7b = (function () {
    var cvBoard = document.getElementById("cv-7b-board");
    var cvEco = document.getElementById("cv-7b-eco");
    if (!cvBoard || !cvEco) return null;

    var KEYS = ["TFT", "TF2T", "PAV", "GRIM", "ALLC", "ALLD"];
    var LABELS = {
      TFT: "一报还一报 TFT",
      TF2T: "宽容两报 TF2T",
      PAV: "赢留输变 Pavlov",
      GRIM: "冷酷触发 Grim",
      ALLC: "永远合作 ALLC",
      ALLD: "永远背叛 ALLD"
    };
    var SHORT = { TFT: "TFT", TF2T: "TF2T", PAV: "Pavlov", GRIM: "Grim", ALLC: "ALLC", ALLD: "ALLD" };

    var chks = {
      TFT: document.getElementById("chk-TFT"),
      TF2T: document.getElementById("chk-TF2T"),
      PAV: document.getElementById("chk-PAV"),
      GRIM: document.getElementById("chk-GRIM"),
      ALLC: document.getElementById("chk-ALLC"),
      ALLD: document.getElementById("chk-ALLD")
    };

    var sNoise = document.getElementById("s7b-noise");
    var sRounds = document.getElementById("s7b-rounds");
    var oNoise = document.getElementById("o7b-noise");
    var oRounds = document.getElementById("o7b-rounds");

    var btnPlay = document.getElementById("btn-7b-play");
    var btnStep = document.getElementById("btn-7b-step");
    var btnReset = document.getElementById("btn-7b-reset");
    var presetBtns = document.querySelectorAll("[data-7b-preset]");

    var tGen = document.getElementById("t7b-gen");
    var tStatus = document.getElementById("t7b-status");
    var tLeader = document.getElementById("t7b-leader");
    var tLeaderSub = document.getElementById("t7b-leader-sub");
    var tAvg = document.getElementById("t7b-avg");
    var tAvgSub = document.getElementById("t7b-avg-sub");
    var tCoop = document.getElementById("t7b-coop");
    var tCoopSub = document.getElementById("t7b-coop-sub");
    var coach = document.getElementById("coach-7b");
    var verdict = document.getElementById("verdict-7b");

    var MAX_GEN = 50;
    var PAY = [[3, 0], [5, 1]]; // [myMove][oppMove], 0=C, 1=D

    var noisePct = 0;
    var rounds = 30;
    var activePreset = "classic_clean";
    var shares = { TFT: 0.22, TF2T: 0.14, PAV: 0.14, GRIM: 0.10, ALLC: 0.14, ALLD: 0.26 };
    var initialShares = { TFT: 0.22, TF2T: 0.14, PAV: 0.14, GRIM: 0.10, ALLC: 0.14, ALLD: 0.26 };
    var payoffCache = null;
    var cacheKey = "";
    var gen = 0;
    var history = [];
    var running = false;
    var rafId = null;
    var lastStepAt = 0;

    function stateCount(k) {
      if (k === "ALLC" || k === "ALLD") return 1;
      if (k === "TF2T") return 3;
      return 2;
    }

    function intend(k, s) {
      if (k === "ALLC") return 0;
      if (k === "ALLD") return 1;
      if (k === "TF2T") return s === 2 ? 1 : 0;
      return s === 1 ? 1 : 0; // TFT, PAV, GRIM
    }

    function nextState(k, s, myM, oppM) {
      if (k === "ALLC" || k === "ALLD") return 0;
      if (k === "TFT") return oppM;
      if (k === "TF2T") return oppM === 0 ? 0 : (s < 2 ? s + 1 : 2);
      if (k === "PAV") return myM === oppM ? 0 : 1;
      if (k === "GRIM") return (s === 1 || oppM === 1) ? 1 : 0;
      return 0;
    }

    function evalPair(kA, kB, M, eta) {
      var nA = stateCount(kA);
      var nB = stateCount(kB);
      var totalS = nA * nB;
      var dist = new Array(totalS);
      var nextDist = new Array(totalS);
      var idx;
      for (idx = 0; idx < totalS; idx++) dist[idx] = 0;
      dist[0] = 1.0;

      var sumA = 0, sumB = 0;
      for (var r = 0; r < M; r++) {
        for (idx = 0; idx < totalS; idx++) nextDist[idx] = 0;
        for (var sa = 0; sa < nA; sa++) {
          var ia = intend(kA, sa);
          for (var sb = 0; sb < nB; sb++) {
            var p = dist[sa * nB + sb];
            if (p <= 1e-12) continue;
            var ib = intend(kB, sb);
            for (var ma = 0; ma <= 1; ma++) {
              var pA = (ma === ia) ? (1 - eta) : eta;
              if (pA <= 0) continue;
              for (var mb = 0; mb <= 1; mb++) {
                var pB = (mb === ib) ? (1 - eta) : eta;
                if (pB <= 0) continue;
                var pr = p * pA * pB;
                sumA += pr * PAY[ma][mb];
                sumB += pr * PAY[mb][ma];
                var nsa = nextState(kA, sa, ma, mb);
                var nsb = nextState(kB, sb, mb, ma);
                nextDist[nsa * nB + nsb] += pr;
              }
            }
          }
        }
        var tmp = dist;
        dist = nextDist;
        nextDist = tmp;
      }
      return { a: sumA / M, b: sumB / M };
    }

    function getPayoffMatrix() {
      var key = rounds + "_" + noisePct;
      if (payoffCache && cacheKey === key) return payoffCache;
      var eta = noisePct / 100;
      var mat = {};
      for (var i = 0; i < KEYS.length; i++) mat[KEYS[i]] = {};
      for (var a = 0; a < KEYS.length; a++) {
        for (var b = a; b < KEYS.length; b++) {
          var res = evalPair(KEYS[a], KEYS[b], rounds, eta);
          mat[KEYS[a]][KEYS[b]] = res.a;
          mat[KEYS[b]][KEYS[a]] = res.b;
        }
      }
      payoffCache = mat;
      cacheKey = key;
      return mat;
    }

    function normalizeShares(obj) {
      var sum = 0;
      for (var i = 0; i < KEYS.length; i++) {
        obj[KEYS[i]] = Math.max(0, obj[KEYS[i]] || 0);
        sum += obj[KEYS[i]];
      }
      if (sum <= 0) {
        obj.TFT = 0.5; obj.ALLD = 0.5; sum = 1;
      }
      for (var j = 0; j < KEYS.length; j++) obj[KEYS[j]] /= sum;
    }

    function computeScores() {
      var M = getPayoffMatrix();
      var sc = {};
      var avg = 0;
      for (var i = 0; i < KEYS.length; i++) {
        var k = KEYS[i];
        var val = 0;
        for (var j = 0; j < KEYS.length; j++) {
          val += shares[KEYS[j]] * M[k][KEYS[j]];
        }
        sc[k] = val;
        avg += shares[k] * val;
      }
      return { sc: sc, avg: avg, M: M };
    }

    function recordHistory() {
      var res = computeScores();
      history.push({
        gen: gen,
        TFT: shares.TFT, TF2T: shares.TF2T, PAV: shares.PAV,
        GRIM: shares.GRIM, ALLC: shares.ALLC, ALLD: shares.ALLD,
        avg: res.avg
      });
      return res;
    }

    function stepEcology(steps) {
      var n = steps || 1;
      for (var s = 0; s < n; s++) {
        if (gen >= MAX_GEN) break;
        var res = computeScores();
        // Smooth discrete replicator with positive baseline so zero-payoff strategies decay smoothly
        var base = 0.25;
        var denom = base + res.avg;
        if (denom <= 0.01) denom = 0.01;
        for (var i = 0; i < KEYS.length; i++) {
          var k = KEYS[i];
          if (shares[k] > 0) {
            shares[k] = shares[k] * (base + res.sc[k]) / denom;
            if (shares[k] < 0.0003) shares[k] = 0;
          }
        }
        normalizeShares(shares);
        gen++;
        recordHistory();
      }
      updateTelemetry();
    }

    function updateTelemetry() {
      var res = computeScores();
      if (oNoise) oNoise.textContent = noisePct + "%";
      if (oRounds) oRounds.textContent = rounds + " 轮";
      if (tGen) tGen.textContent = "第 " + gen + " / " + MAX_GEN + " 代";
      if (tStatus) {
        if (running) tStatus.textContent = "生态演化进行中…";
        else if (gen >= MAX_GEN) tStatus.textContent = "已达 50 代 · 可调噪音或重跑";
        else tStatus.textContent = "已暂停 · 点击继续演化";
      }

      var ranked = [];
      for (var i = 0; i < KEYS.length; i++) {
        var k = KEYS[i];
        if (shares[k] > 0.001) ranked.push({ k: k, s: shares[k], score: res.sc[k] });
      }
      ranked.sort(function (a, b) { return b.s - a.s; });
      var top = ranked[0] || { k: "TFT", s: 1, score: res.avg };

      if (tLeader) {
        tLeader.textContent = SHORT[top.k] + " " + Math.round(top.s * 100) + "%";
        tLeader.style.color = COLORS[top.k];
      }
      if (tLeaderSub) tLeaderSub.textContent = "当前轮均分 " + top.score.toFixed(2);
      if (tAvg) tAvg.textContent = res.avg.toFixed(2);
      if (tAvgSub) tAvgSub.textContent = "参考：互助 3.00 / 互背 1.00";

      var niceShare = 1 - shares.ALLD;
      if (tCoop) tCoop.textContent = (niceShare * 100).toFixed(1) + "%";
      if (tCoopSub) tCoopSub.textContent = "ALLD 占比 " + (shares.ALLD * 100).toFixed(1) + "%";

      if (coach) {
        if (shares.ALLD > 0.88) {
          coach.textContent = "老实人惨遭收割！缺少会还手的报复防线时，ALLD 吞噬 ALLC 接管全场，种群轮均分一路跌向 1.00 的互背泥潭。";
        } else if (noisePct >= 5) {
          var tftSelf = res.M.TFT.TFT.toFixed(2);
          var tf2tSelf = res.M.TF2T.TF2T.toFixed(2);
          var grimSelf = res.M.GRIM.GRIM.toFixed(2);
          coach.textContent = "误传噪音 η=" + noisePct + "% 下，Grim 自碰骤降至 " + grimSelf + " 率先崩盘，纯 TFT 因报复回声跌到 " + tftSelf + "；宽容两报（自碰 " + tf2tSelf + "）与赢留输变（Pavlov）联手接管高位！";
        } else if (activePreset === "alld_80") {
          coach.textContent = "80% 烂人开局下，ALLC 迅速阵亡、Pavlov 前期也吃亏，但只占一小撮的 TFT 与宽容同伴靠抱团刷 +3、遇烂人果断回击，一路把荒原翻绿！";
        } else {
          coach.textContent = "零噪音下，TFT 与 Grim 凭着「先释放善意、遇背叛立刻回击」压死 ALLD；现在把噪音滑杆 η 拖到 10%，看它们谁会瞬间露馅！";
        }
      }

      if (verdict) {
        if (shares.ALLD > 0.85) {
          verdict.textContent = "缺少报复防线时，背叛者会迅速收割老实人，把全员拉进 1.00 泥潭。";
        } else if (noisePct >= 5 && (top.k === "TF2T" || top.k === "PAV")) {
          verdict.textContent = "误传噪音触发纯 TFT 血仇回声，宽容两报与赢留输变借势逆袭。";
        } else if (noisePct >= 5) {
          verdict.textContent = "噪音一旦升高，冷酷触发率先崩盘，纯 TFT 也被回声拖垮得分。";
        } else if (activePreset === "alld_80") {
          verdict.textContent = "哪怕烂人开局占八成，有锋芒的善意抱团也能靠复利彻底翻盘。";
        } else {
          verdict.textContent = "无噪音时一报还一报稳居前列，用报复守住合作防线并推高均分。";
        }
      }
    }

    function drawBoard() {
      var W = 380, H = 330;
      var ctx = setupHiDPI(cvBoard, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var res = computeScores();
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("TOURNAMENT SCORES · η=" + noisePct + "% · M=" + rounds, 14, 20);

      var items = [];
      for (var i = 0; i < KEYS.length; i++) {
        var k = KEYS[i];
        var active = (chks[k] && chks[k].checked) || shares[k] > 0.001;
        if (active) items.push({ k: k, score: res.sc[k], share: shares[k] });
      }
      items.sort(function (a, b) { return b.score - a.score; });

      var barL = 114, barR = W - 64;
      var barW = barR - barL;
      var startY = 48;
      var rowH = 34;

      // Vertical reference lines at P=1.0 and R=3.0 (scale 0..4.5)
      var maxScore = 4.5;
      function sx(v) { return barL + (Math.min(maxScore, Math.max(0, v)) / maxScore) * barW; }

      var xP = sx(1.0), xR = sx(3.0);
      ctx.strokeStyle = "rgba(242, 107, 91, 0.35)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(xP, startY - 8); ctx.lineTo(xP, startY + items.length * rowH - 6); ctx.stroke();

      ctx.strokeStyle = "rgba(82, 209, 160, 0.4)";
      ctx.beginPath(); ctx.moveTo(xR, startY - 8); ctx.lineTo(xR, startY + items.length * rowH - 6); ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = "10px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(242, 107, 91, 0.8)";
      ctx.fillText("P=1", xP, startY - 12);
      ctx.fillStyle = "rgba(82, 209, 160, 0.85)";
      ctx.fillText("R=3", xR, startY - 12);

      for (var r = 0; r < items.length; r++) {
        var it = items[r];
        var y = startY + r * rowH;
        var col = COLORS[it.k];

        // Strategy name
        ctx.fillStyle = it.share > 0.005 ? COLORS.text : COLORS.muted;
        ctx.font = "600 11.5px sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(LABELS[it.k], barL - 8, y + 11);

        // Bar well
        ctx.fillStyle = "#17211d";
        ctx.fillRect(barL, y + 2, barW, 18);

        // Score fill
        var fw = Math.max(2, sx(it.score) - barL);
        ctx.fillStyle = col;
        ctx.globalAlpha = it.share > 0.005 ? 0.88 : 0.32;
        ctx.fillRect(barL, y + 2, fw, 18);
        ctx.globalAlpha = 1;

        // Share pill inside bar or right
        ctx.fillStyle = COLORS.text;
        ctx.font = "bold 11px monospace";
        ctx.textAlign = "left";
        ctx.fillText(it.score.toFixed(2), barR + 6, y + 11);

        ctx.fillStyle = "#0c1210";
        if (fw > 38) {
          ctx.font = "bold 10px monospace";
          ctx.textAlign = "right";
          ctx.fillText(Math.round(it.share * 100) + "%", barL + fw - 5, y + 11);
        }
      }

      // Bottom self-play noise diagnostic strip
      var boxY = H - 56;
      ctx.fillStyle = "#131c18";
      ctx.strokeStyle = "#26362f";
      ctx.lineWidth = 1;
      ctx.fillRect(12, boxY, W - 24, 44);
      ctx.strokeRect(12, boxY, W - 24, 44);

      ctx.fillStyle = COLORS.muted;
      ctx.font = "10.5px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("同策略自碰轮均分（噪音冲击体检）", 20, boxY + 6);

      var m = res.M;
      var strip = [
        { k: "TFT", lbl: "TFT", v: m.TFT.TFT, x: 18 },
        { k: "TF2T", lbl: "TF2T", v: m.TF2T.TF2T, x: 96 },
        { k: "PAV", lbl: "Pavlov", v: m.PAV.PAV, x: 182 },
        { k: "GRIM", lbl: "Grim", v: m.GRIM.GRIM, x: 282 }
      ];
      for (var si = 0; si < strip.length; si++) {
        ctx.fillStyle = COLORS[strip[si].k];
        ctx.font = "bold 11px monospace";
        ctx.fillText(strip[si].lbl + ":" + strip[si].v.toFixed(2), strip[si].x, boxY + 23);
      }
    }

    function drawEco() {
      var W = 460, H = 330;
      var ctx = setupHiDPI(cvEco, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var pad = { l: 44, r: 16, t: 24, b: 22 };
      var topH = 175;
      var gapY = 26;
      var botTop = pad.t + topH + gapY;
      var botH = H - botTop - pad.b;
      var gw = W - pad.l - pad.r;

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("50 代策略生态占比（0%–100%）", pad.l, 15);

      // Top grid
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

      function xAt(g) { return pad.l + (g / MAX_GEN) * gw; }

      for (var k = 0; k < KEYS.length; k++) {
        var key = KEYS[k];
        var ever = false;
        for (var c = 0; c < history.length; c++) {
          if (history[c][key] > 0.001) { ever = true; break; }
        }
        if (!ever) continue;

        ctx.strokeStyle = COLORS[key];
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        for (var i = 0; i < history.length; i++) {
          var hx = xAt(history[i].gen);
          var hy = pad.t + (1 - history[i][key]) * topH;
          if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
        }
        ctx.stroke();

        var last = history[history.length - 1];
        if (last) {
          ctx.fillStyle = COLORS[key];
          ctx.beginPath();
          ctx.arc(xAt(last.gen), pad.t + (1 - last[key]) * topH, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Bottom panel: Average population score
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText("种群平均每轮得分 Ē(t)", pad.l, botTop - 6);

      var yLo = 0.5, yHi = 3.4;
      function yFit(v) {
        var cl = Math.max(yLo, Math.min(yHi, v));
        return botTop + (1 - (cl - yLo) / (yHi - yLo)) * botH;
      }

      var y3 = yFit(3.0), y1 = yFit(1.0);
      ctx.strokeStyle = "rgba(82, 209, 160, 0.45)";
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(pad.l, y3); ctx.lineTo(W - pad.r, y3); ctx.stroke();

      ctx.strokeStyle = "rgba(242, 107, 91, 0.42)";
      ctx.beginPath(); ctx.moveTo(pad.l, y1); ctx.lineTo(W - pad.r, y1); ctx.stroke();
      ctx.setLineDash([]);

      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.TFT;
      ctx.fillText("3.0", pad.l - 6, y3);
      ctx.fillStyle = COLORS.ALLD;
      ctx.fillText("1.0", pad.l - 6, y1);

      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(pad.l, pad.t, gw, topH);
      ctx.strokeRect(pad.l, botTop, gw, botH);

      // Generation X ticks
      ctx.fillStyle = COLORS.muted;
      ctx.font = "10px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (var gx = 0; gx <= MAX_GEN; gx += 10) {
        ctx.fillText("G" + gx, xAt(gx), botTop + botH + 5);
      }

      if (history.length > 0) {
        ctx.strokeStyle = COLORS.gold;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (var j = 0; j < history.length; j++) {
          var fx = xAt(history[j].gen);
          var fy = yFit(history[j].avg);
          if (j === 0) ctx.moveTo(fx, fy); else ctx.lineTo(fx, fy);
        }
        ctx.stroke();
        var lj = history[history.length - 1];
        ctx.fillStyle = COLORS.gold;
        ctx.beginPath();
        ctx.arc(xAt(lj.gen), yFit(lj.avg), 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function loop(ts) {
      if (running) {
        if (ts - lastStepAt > 110) {
          stepEcology(1);
          lastStepAt = ts;
          if (gen >= MAX_GEN) {
            running = false;
            if (btnPlay) btnPlay.textContent = "▶ 重播 50 代";
            updateTelemetry();
          }
        }
      }
      drawBoard();
      drawEco();
      if (running) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = null;
      }
    }

    function ensureLoop() {
      if (!rafId) rafId = requestAnimationFrame(loop);
    }

    function resetFromSelection(customShares, autoStart, preStepN) {
      running = false;
      gen = 0;
      history = [];
      if (customShares) {
        shares = {};
        for (var i = 0; i < KEYS.length; i++) {
          var k = KEYS[i];
          shares[k] = customShares[k] || 0;
          if (chks[k]) chks[k].checked = shares[k] > 0;
        }
      } else {
        var active = [];
        for (var j = 0; j < KEYS.length; j++) {
          if (chks[KEYS[j]] && chks[KEYS[j]].checked) active.push(KEYS[j]);
        }
        if (active.length === 0) {
          active = ["TFT", "ALLD"];
          if (chks.TFT) chks.TFT.checked = true;
          if (chks.ALLD) chks.ALLD.checked = true;
        }
        shares = { TFT: 0, TF2T: 0, PAV: 0, GRIM: 0, ALLC: 0, ALLD: 0 };
        for (var a = 0; a < active.length; a++) shares[active[a]] = 1 / active.length;
      }
      normalizeShares(shares);
      initialShares = {
        TFT: shares.TFT, TF2T: shares.TF2T, PAV: shares.PAV,
        GRIM: shares.GRIM, ALLC: shares.ALLC, ALLD: shares.ALLD
      };
      recordHistory();
      if (preStepN && preStepN > 0) {
        stepEcology(preStepN);
      } else {
        updateTelemetry();
      }
      if (btnPlay) btnPlay.textContent = autoStart ? "⏸ 暂停演化" : (gen > 0 && gen < MAX_GEN ? "▶ 继续演化" : "▶ 开始演化");
      drawBoard();
      drawEco();
      if (autoStart) {
        running = true;
        lastStepAt = performance.now();
        ensureLoop();
      }
    }

    var PRESETS = {
      classic_clean: {
        noise: 0, rounds: 30,
        s: { TFT: 0.22, TF2T: 0.14, PAV: 0.14, GRIM: 0.10, ALLC: 0.14, ALLD: 0.26 }
      },
      noise_10: {
        noise: 10, rounds: 30,
        s: { TFT: 0.20, TF2T: 0.18, PAV: 0.18, GRIM: 0.14, ALLC: 0.14, ALLD: 0.16 }
      },
      alld_80: {
        noise: 0, rounds: 30,
        s: { TFT: 0.08, TF2T: 0.04, PAV: 0.03, GRIM: 0.03, ALLC: 0.02, ALLD: 0.80 }
      },
      allc_alld: {
        noise: 0, rounds: 30,
        s: { TFT: 0, TF2T: 0, PAV: 0, GRIM: 0, ALLC: 0.80, ALLD: 0.20 }
      }
    };

    function applyPreset(name, autoStart, markTried, preStepN) {
      var cfg = PRESETS[name];
      if (!cfg) return;
      activePreset = name;
      noisePct = cfg.noise;
      rounds = cfg.rounds;
      if (sNoise) sNoise.value = cfg.noise;
      if (sRounds) sRounds.value = cfg.rounds;
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-7b-preset") === name);
      }
      resetFromSelection(cfg.s, !!autoStart, preStepN || 0);
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-7b");
    }

    if (btnPlay) {
      btnPlay.addEventListener("click", function () {
        if (!running && gen >= MAX_GEN) {
          resetFromSelection(initialShares, true, 0);
        } else {
          running = !running;
          btnPlay.textContent = running ? "⏸ 暂停演化" : "▶ 继续演化";
          updateTelemetry();
          if (running) {
            lastStepAt = performance.now();
            ensureLoop();
          }
        }
        if (window.Unboring) window.Unboring.markLabTried("lab-7b");
      });
    }

    if (btnStep) {
      btnStep.addEventListener("click", function () {
        running = false;
        if (gen >= MAX_GEN) {
          resetFromSelection(initialShares, false, 5);
        } else {
          stepEcology(5);
          if (btnPlay) btnPlay.textContent = gen >= MAX_GEN ? "▶ 重播 50 代" : "▶ 继续演化";
          drawBoard();
          drawEco();
        }
        if (window.Unboring) window.Unboring.markLabTried("lab-7b");
      });
    }

    if (btnReset) {
      btnReset.addEventListener("click", function () {
        resetFromSelection(initialShares, false, 0);
        if (window.Unboring) window.Unboring.markLabTried("lab-7b");
      });
    }

    if (sNoise) {
      sNoise.addEventListener("input", function () {
        noisePct = parseInt(sNoise.value, 10);
        activePreset = "custom";
        for (var p = 0; p < presetBtns.length; p++) presetBtns[p].classList.remove("active");
        // Re-simulate cleanly from initial shares up to current gen (or at least 20) for instant visual feedback
        var targetG = Math.max(gen, 20);
        resetFromSelection(initialShares, false, targetG);
        if (window.Unboring) window.Unboring.markLabTried("lab-7b");
      });
    }

    if (sRounds) {
      sRounds.addEventListener("input", function () {
        rounds = parseInt(sRounds.value, 10);
        activePreset = "custom";
        for (var p = 0; p < presetBtns.length; p++) presetBtns[p].classList.remove("active");
        var targetG = Math.max(gen, 20);
        resetFromSelection(initialShares, false, targetG);
        if (window.Unboring) window.Unboring.markLabTried("lab-7b");
      });
    }

    for (var ci = 0; ci < KEYS.length; ci++) {
      if (chks[KEYS[ci]]) {
        chks[KEYS[ci]].addEventListener("change", function () {
          activePreset = "custom";
          for (var p = 0; p < presetBtns.length; p++) presetBtns[p].classList.remove("active");
          resetFromSelection(null, false, 20);
          if (window.Unboring) window.Unboring.markLabTried("lab-7b");
        });
      }
    }

    for (var b = 0; b < presetBtns.length; b++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-7b-preset"), true, true, 0);
        });
      })(presetBtns[b]);
    }

    window.addEventListener("resize", function () { drawBoard(); drawEco(); });
    // Populate vividly on initial load (pre-step 20 generations of classic_clean)
    applyPreset("classic_clean", false, false, 20);

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     LAB 7C: Vampire Bat Roost Reciprocity Network (Wilkinson, 1984)
     ======================================================================== */
  var lab7c = (function () {
    var cvRoost = document.getElementById("cv-7c-roost");
    var cvCurve = document.getElementById("cv-7c-curve");
    if (!cvRoost || !cvCurve) return null;

    var modeBtns = document.querySelectorAll("[data-7c-mode]");
    var sForage = document.getElementById("s7c-forage");
    var oForage = document.getElementById("o7c-forage");
    var btnPlay = document.getElementById("btn-7c-play");
    var btnStep = document.getElementById("btn-7c-step");
    var btnReset = document.getElementById("btn-7c-reset");

    var tNight = document.getElementById("t7c-night");
    var tNightSub = document.getElementById("t7c-night-sub");
    var tAlive = document.getElementById("t7c-alive");
    var tAliveSub = document.getElementById("t7c-alive-sub");
    var tSaved = document.getElementById("t7c-saved");
    var tSavedSub = document.getElementById("t7c-saved-sub");
    var tCheat = document.getElementById("t7c-cheat");
    var tCheatSub = document.getElementById("t7c-cheat-sub");
    var coach = document.getElementById("coach-7c");
    var verdict = document.getElementById("verdict-7c");

    var N_BATS = 12;
    var MAX_NIGHTS = 60;
    var mode = "ledger"; // "selfish" | "ledger" | "blind"
    var foragePct = 65;
    var night = 0;
    var bats = [];
    var arcs = [];       // { from, to, kind: "blood"|"refuse", age }
    var edgeMap = {};    // persistent reciprocity network chords "min-max" -> count
    var history = [];    // { night, honestPct, cheatPct, totalPct }
    var totalShares = 0;
    var totalFlagged = 0;
    var seedCounter = 70719;
    var rng = makeLCG(seedCounter);
    var running = false;
    var rafId = null;
    var lastStepAt = 0;

    // Theoretical solitary survival curve (dies on 3 consecutive missed nights)
    function computeSolitaryTheory(pSuccess) {
      var q = 1 - pSuccess;
      var s0 = 1, s1 = 0, s2 = 0;
      var out = [1.0];
      for (var n = 1; n <= MAX_NIGHTS; n++) {
        var ns0 = (s0 + s1 + s2) * pSuccess;
        var ns1 = s0 * q;
        var ns2 = s1 * q;
        s0 = ns0; s1 = ns1; s2 = ns2;
        out.push(s0 + s1 + s2);
      }
      return out;
    }

    function initRoost(seedOverride) {
      rng = makeLCG(typeof seedOverride === "number" ? seedOverride : seedCounter);
      night = 0;
      bats = [];
      arcs = [];
      edgeMap = {};
      history = [];
      totalShares = 0;
      totalFlagged = 0;

      var cheatStart = mode === "ledger" ? 9 : (mode === "blind" ? 6 : 12);
      for (var i = 0; i < N_BATS; i++) {
        var role = mode === "selfish" ? "selfish" : (i >= cheatStart ? "cheat" : "honest");
        bats.push({
          id: i,
          role: role,
          hours: 72,
          alive: true,
          huntedOk: true,
          savedTonight: false,
          flagged: false,
          donated: 0,
          received: 0
        });
      }
      recordHistory();
    }

    function recordHistory() {
      var hTot = 0, hAlive = 0, cTot = 0, cAlive = 0, aAlive = 0;
      for (var i = 0; i < bats.length; i++) {
        if (bats[i].alive) aAlive++;
        if (bats[i].role === "cheat") {
          cTot++;
          if (bats[i].alive) cAlive++;
        } else {
          hTot++;
          if (bats[i].alive) hAlive++;
        }
      }
      history.push({
        night: night,
        honestPct: hTot > 0 ? hAlive / hTot : 0,
        cheatPct: cTot > 0 ? cAlive / cTot : null,
        totalPct: aAlive / N_BATS
      });
    }

    function recordEdge(u, v) {
      var lo = Math.min(u, v), hi = Math.max(u, v);
      var key = lo + "_" + hi;
      edgeMap[key] = (edgeMap[key] || 0) + 1;
    }

    function stepNights(count) {
      var n = count || 1;
      var pOk = foragePct / 100;

      for (var s = 0; s < n; s++) {
        if (night >= MAX_NIGHTS) break;
        night++;

        // Age existing active arcs (keep up to 4 nights fade)
        var kept = [];
        for (var ai = 0; ai < arcs.length; ai++) {
          arcs[ai].age++;
          if (arcs[ai].age <= 4) kept.push(arcs[ai]);
        }
        arcs = kept;

        // 1. Nightly foraging
        var beggars = [];
        for (var i = 0; i < bats.length; i++) {
          var b = bats[i];
          b.savedTonight = false;
          if (!b.alive) continue;
          if (rng() < pOk) {
            b.hours = 72;
            b.huntedOk = true;
          } else {
            b.hours -= 24;
            b.huntedOk = false;
            if (b.hours <= 0) {
              b.hours = 0;
              beggars.push(b);
            } else if (mode === "blind" && b.role === "cheat" && b.hours <= 24) {
              // Without a ledger, freeloaders aggressively beg whenever hungry (<=24h), draining altruists
              beggars.push(b);
            }
          }
        }

        // 2. Blood sharing phase (Wilkinson nonlinear transfer: donor -14h, recipient +24h)
        if (mode !== "selfish" && beggars.length > 0) {
          for (var si = 0; si < beggars.length; si++) {
            var beg = beggars[si];
            var rescued = false;

            var cands = [];
            for (var j = 0; j < bats.length; j++) {
              var d = bats[j];
              if (!d.alive || d.id === beg.id) continue;
              if (mode === "ledger" && d.hours >= 56) cands.push(d);
              else if (mode === "blind" && d.hours >= 38) cands.push(d);
            }

            for (var sh = cands.length - 1; sh > 0; sh--) {
              var sw = Math.floor(rng() * (sh + 1));
              var tmp = cands[sh]; cands[sh] = cands[sw]; cands[sw] = tmp;
            }

            for (var ci = 0; ci < cands.length && !rescued; ci++) {
              var cand = cands[ci];
              if (cand.role === "cheat") {
                if (mode === "ledger" && !cand.flagged) {
                  cand.flagged = true;
                  totalFlagged++;
                  arcs.push({ from: cand.id, to: beg.id, kind: "refuse", age: 0 });
                }
                continue;
              }

              if (mode === "ledger") {
                if (beg.flagged) {
                  arcs.push({ from: cand.id, to: beg.id, kind: "refuse", age: 0 });
                  continue;
                }
                cand.hours -= 14;
                cand.donated++;
                beg.hours = Math.min(72, beg.hours + 24);
                beg.received++;
                beg.savedTonight = true;
                totalShares++;
                recordEdge(cand.id, beg.id);
                arcs.push({ from: cand.id, to: beg.id, kind: "blood", age: 0 });
                rescued = true;
              } else if (mode === "blind") {
                cand.hours -= 14;
                cand.donated++;
                beg.hours = Math.min(72, beg.hours + 24);
                beg.received++;
                beg.savedTonight = true;
                totalShares++;
                recordEdge(cand.id, beg.id);
                arcs.push({ from: cand.id, to: beg.id, kind: "blood", age: 0 });
                rescued = true;
              }
            }
          }
        }

        // 3. Dawn starvation check
        for (var k = 0; k < bats.length; k++) {
          if (bats[k].alive && bats[k].hours <= 0) {
            bats[k].alive = false;
          }
        }
        recordHistory();
      }
      updateTelemetry();
    }

    function updateTelemetry() {
      if (oForage) oForage.textContent = foragePct + "%";
      if (tNight) tNight.textContent = "第 " + night + " / " + MAX_NIGHTS + " 晚";
      if (tNightSub) {
        if (running) tNightSub.textContent = "树洞夜巡模拟中…";
        else if (night >= MAX_NIGHTS) tNightSub.textContent = "60 晚结束 · 可切模式或重播";
        else tNightSub.textContent = "点击「继续」跑满 60 晚";
      }

      var hTot = 0, hAlive = 0, cTot = 0, cAlive = 0, flaggedNow = 0;
      for (var i = 0; i < bats.length; i++) {
        if (bats[i].role === "cheat") {
          cTot++;
          if (bats[i].alive) cAlive++;
          if (bats[i].flagged) flaggedNow++;
        } else {
          hTot++;
          if (bats[i].alive) hAlive++;
        }
      }
      var allAlive = hAlive + cAlive;

      if (tAlive) {
        tAlive.textContent = hAlive + " / " + hTot + " (" + Math.round((hAlive / Math.max(1, hTot)) * 100) + "%)";
        tAlive.style.color = (hAlive / Math.max(1, hTot)) >= 0.7 ? COLORS.dove : COLORS.coral;
      }
      if (tAliveSub) {
        tAliveSub.textContent = mode === "selfish" ? "单干洞穴总存活" : ("全巢总存活 " + allAlive + " / " + N_BATS);
      }

      if (tSaved) tSaved.textContent = totalShares + " 次";
      if (tSavedSub) {
        tSavedSub.textContent = mode === "selfish" ? "绝不分享：零互助" : (mode === "blind" ? "老好人超载供血（含白嫖者）" : "饱腹 −14h 换濒死 +24h");
      }

      if (tCheat) {
        if (mode === "selfish") {
          tCheat.textContent = "全员单干";
          tCheat.style.color = COLORS.muted;
        } else {
          tCheat.textContent = cAlive + " / " + cTot + " 存活";
          tCheat.style.color = mode === "blind" ? COLORS.coral : COLORS.gold;
        }
      }
      if (tCheatSub) {
        if (mode === "selfish") tCheatSub.textContent = "无互惠账本";
        else if (mode === "ledger") tCheatSub.textContent = "已识别拉黑 " + flaggedNow + " / " + cTot + " 只白嫖者";
        else tCheatSub.textContent = "不记账：白嫖者零代价吃救济";
      }

      if (coach) {
        if (mode === "selfish") {
          coach.textContent = "单打独斗的残酷算术：哪怕每晚觅食成功率有 " + foragePct + "%，60 晚内撞上一次「连衰三晚」的概率极高，洞穴存活率顺着虚线一路坠毁。";
        } else if (mode === "ledger") {
          coach.textContent = "互惠账本运行良好！9 只互惠蝠用饱腹时的 −14h 换伙伴的 +24h 救命血，几乎全员稳过 60 晚；3 只白嫖者一旦拒捐立刻被打上黑名单断供！";
        } else {
          coach.textContent = "无脑滥善的陷阱：6 只老好人替全洞 12 只蝠兜底，还任由 6 只白嫖者频频讨血；老好人被抽干警戒线、白嫖者零失血反超，逐步接管洞穴！";
        }
      }

      if (verdict) {
        if (mode === "selfish") {
          verdict.textContent = "单打独斗遇上连衰三晚即团灭，60 晚后洞穴存活率往往跌破三成。";
        } else if (mode === "ledger") {
          verdict.textContent = "饱腹小亏换濒死救命，再加上识别白嫖的长期账本，无血缘互助就能跑赢单干。";
        } else {
          verdict.textContent = "不记账的滥善替白嫖者扛下全部消耗，最终老实人先垮、白嫖者反超。";
        }
      }
    }

    function drawRoost() {
      var W = 380, H = 330;
      var ctx = setupHiDPI(cvRoost, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var cx = W / 2, cy = 168, R = 104;

      // Subtle cave perimeter ring
      ctx.strokeStyle = "#1a2822";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, R + 22, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#16211c";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("ROOST CAVE · 12 VAMPIRE BATS · NIGHT " + night, 12, 19);

      // Compute bat positions
      var pos = [];
      for (var i = 0; i < N_BATS; i++) {
        var ang = -Math.PI / 2 + (i / N_BATS) * Math.PI * 2;
        pos.push({ x: cx + Math.cos(ang) * R, y: cy + Math.sin(ang) * R });
      }

      // Draw persistent cumulative reciprocity network web
      var eKeys = Object.keys(edgeMap);
      for (var ek = 0; ek < eKeys.length; ek++) {
        var parts = eKeys[ek].split("_");
        var u = parseInt(parts[0], 10), v = parseInt(parts[1], 10);
        var cnt = edgeMap[eKeys[ek]];
        var ep1 = pos[u], ep2 = pos[v];
        var emx = (ep1.x + ep2.x) / 2 * 0.72 + cx * 0.28;
        var emy = (ep1.y + ep2.y) / 2 * 0.72 + cy * 0.28;
        var eAlpha = Math.min(0.45, 0.14 + cnt * 0.08);
        ctx.strokeStyle = "rgba(242, 107, 91, " + eAlpha.toFixed(2) + ")";
        ctx.lineWidth = Math.min(2.2, 0.9 + cnt * 0.35);
        ctx.beginPath();
        ctx.moveTo(ep1.x, ep1.y);
        ctx.quadraticCurveTo(emx, emy, ep2.x, ep2.y);
        ctx.stroke();
      }

      // Draw glowing blood-transfer arcs & refusal sparks
      for (var a = 0; a < arcs.length; a++) {
        var arc = arcs[a];
        var p1 = pos[arc.from];
        var p2 = pos[arc.to];
        var alpha = arc.age === 0 ? 0.92 : (arc.age === 1 ? 0.55 : (arc.age === 2 ? 0.28 : 0.14));
        var mx = (p1.x + p2.x) / 2 * 0.72 + cx * 0.28;
        var my = (p1.y + p2.y) / 2 * 0.72 + cy * 0.28;

        ctx.save();
        if (arc.kind === "blood") {
          ctx.strokeStyle = "rgba(242, 107, 91, " + alpha.toFixed(2) + ")";
          ctx.lineWidth = arc.age === 0 ? 2.8 : 1.6;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.quadraticCurveTo(mx, my, p2.x, p2.y);
          ctx.stroke();

          // Arrowhead near recipient
          if (arc.age <= 1) {
            var t = 0.82;
            var ax = (1 - t) * (1 - t) * p1.x + 2 * (1 - t) * t * mx + t * t * p2.x;
            var ay = (1 - t) * (1 - t) * p1.y + 2 * (1 - t) * t * my + t * t * p2.y;
            var dx = p2.x - mx, dy = p2.y - my;
            var angA = Math.atan2(dy, dx);
            ctx.fillStyle = "rgba(242, 107, 91, " + alpha.toFixed(2) + ")";
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(ax - Math.cos(angA - 0.45) * 7, ay - Math.sin(angA - 0.45) * 7);
            ctx.lineTo(ax - Math.cos(angA + 0.45) * 7, ay - Math.sin(angA + 0.45) * 7);
            ctx.closePath();
            ctx.fill();
          }
        } else {
          // Refusal / blacklist spark
          ctx.strokeStyle = "rgba(242, 179, 73, " + (alpha * 0.75).toFixed(2) + ")";
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.quadraticCurveTo(mx, my, p2.x, p2.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
      }

      // Center roost summary emblem
      ctx.fillStyle = "#131c18";
      ctx.strokeStyle = "#26362f";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      var aliveCount = 0;
      for (var c = 0; c < bats.length; c++) if (bats[c].alive) aliveCount++;
      ctx.fillStyle = aliveCount >= 8 ? COLORS.dove : (aliveCount >= 5 ? COLORS.gold : COLORS.coral);
      ctx.font = "bold 16px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(aliveCount + "/12", cx, cy - 6);
      ctx.fillStyle = COLORS.muted;
      ctx.font = "10px sans-serif";
      ctx.fillText("存活蝙蝠", cx, cy + 12);

      // Draw each bat node
      for (var bi = 0; bi < N_BATS; bi++) {
        var b = bats[bi];
        var pt = pos[bi];

        if (!b.alive) {
          // Starved marker
          ctx.fillStyle = "#141917";
          ctx.strokeStyle = "#36443d";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = "#5c6e64";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(pt.x - 4, pt.y - 4); ctx.lineTo(pt.x + 4, pt.y + 4);
          ctx.moveTo(pt.x + 4, pt.y - 4); ctx.lineTo(pt.x - 4, pt.y + 4);
          ctx.stroke();
        } else {
          // Outer hunger reserve arc (0..72h)
          var frac = Math.max(0, Math.min(1, b.hours / 72));
          var ringCol = b.hours >= 48 ? COLORS.dove : (b.hours >= 24 ? COLORS.gold : COLORS.coral);

          ctx.fillStyle = "#16201c";
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 14, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = "#26362f";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 14, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = ringCol;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 14, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
          ctx.stroke();

          // Inner role icon: diamond for freeloader, wing-dot for honest/selfish
          if (b.role === "cheat") {
            ctx.fillStyle = b.flagged ? COLORS.coral : COLORS.gold;
            ctx.beginPath();
            ctx.moveTo(pt.x, pt.y - 6);
            ctx.lineTo(pt.x + 6, pt.y);
            ctx.lineTo(pt.x, pt.y + 6);
            ctx.lineTo(pt.x - 6, pt.y);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillStyle = b.savedTonight ? COLORS.coral : (mode === "selfish" ? COLORS.blue : COLORS.dove);
            // Tiny bat wings silhouette
            ctx.beginPath();
            ctx.moveTo(pt.x, pt.y - 2);
            ctx.lineTo(pt.x + 7, pt.y - 4);
            ctx.lineTo(pt.x + 4, pt.y + 3);
            ctx.lineTo(pt.x, pt.y + 1);
            ctx.lineTo(pt.x - 4, pt.y + 3);
            ctx.lineTo(pt.x - 7, pt.y - 4);
            ctx.closePath();
            ctx.fill();
          }

          // Flagged badge if caught freeloading
          if (b.flagged) {
            ctx.fillStyle = COLORS.coral;
            ctx.font = "bold 9px monospace";
            ctx.textAlign = "center";
            ctx.textBaseline = "bottom";
            ctx.fillText("黑名单", pt.x, pt.y - 16);
          }
        }

        // Bat index subtle label
        ctx.fillStyle = b.alive ? COLORS.muted : "#4b5a52";
        ctx.font = "9.5px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText("B" + (bi + 1), pt.x, pt.y + 16);
      }

      // Bottom Legend
      ctx.font = "10.5px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.dove;
      ctx.fillText("● 互惠/诚实蝠", 14, H - 14);
      ctx.fillStyle = COLORS.gold;
      ctx.fillText("◆ 白嫖者", 118, H - 14);
      ctx.fillStyle = COLORS.coral;
      ctx.fillText("━ 吐血救命 (+24h)", 196, H - 14);
    }

    function drawCurve() {
      var W = 460, H = 330;
      var ctx = setupHiDPI(cvCurve, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var pad = { l: 48, r: 18, t: 44, b: 44 };
      var gw = W - pad.l - pad.r;
      var gh = H - pad.t - pad.b;

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("60 晚树洞存活率对比（%）", pad.l, 16);

      function xAt(n) { return pad.l + (n / MAX_NIGHTS) * gw; }
      function yAt(p) { return pad.t + (1 - p) * gh; }

      // Grid Y
      for (var p = 0; p <= 4; p++) {
        var yy = yAt(p / 4);
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pad.l, yy); ctx.lineTo(W - pad.r, yy); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.font = "10.5px monospace";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText((p * 25) + "%", pad.l - 8, yy);
      }

      // Grid X
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (var nx = 0; nx <= MAX_NIGHTS; nx += 15) {
        var xx = xAt(nx);
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath(); ctx.moveTo(xx, pad.t); ctx.lineTo(xx, H - pad.b); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.fillText("第" + nx + "晚", xx, H - pad.b + 8);
      }

      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(pad.l, pad.t, gw, gh);

      // Theoretical solitary baseline curve
      var theory = computeSolitaryTheory(foragePct / 100);
      ctx.strokeStyle = "rgba(142, 163, 152, 0.55)";
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      for (var ti = 0; ti < theory.length; ti++) {
        var tx = xAt(ti), ty = yAt(theory[ti]);
        if (ti === 0) ctx.moveTo(tx, ty); else ctx.lineTo(tx, ty);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Honest / main survival line
      if (history.length > 0) {
        var mainCol = mode === "selfish" ? COLORS.blue : COLORS.dove;
        ctx.strokeStyle = mainCol;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (var i = 0; i < history.length; i++) {
          var hx = xAt(history[i].night);
          var hy = yAt(history[i].honestPct);
          if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
        }
        ctx.stroke();

        var last = history[history.length - 1];
        ctx.fillStyle = mainCol;
        ctx.beginPath();
        ctx.arc(xAt(last.night), yAt(last.honestPct), 4, 0, Math.PI * 2);
        ctx.fill();

        // Freeloader survival line (in ledger / blind modes)
        if (last.cheatPct !== null) {
          var cCol = mode === "blind" ? COLORS.coral : COLORS.gold;
          ctx.strokeStyle = cCol;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          for (var j = 0; j < history.length; j++) {
            var cx2 = xAt(history[j].night);
            var cy2 = yAt(history[j].cheatPct);
            if (j === 0) ctx.moveTo(cx2, cy2); else ctx.lineTo(cx2, cy2);
          }
          ctx.stroke();

          ctx.fillStyle = cCol;
          ctx.beginPath();
          ctx.arc(xAt(last.night), yAt(last.cheatPct), 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Legend row inside top of chart
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      if (mode === "selfish") {
        ctx.fillStyle = COLORS.blue;
        ctx.fillText("━ 本次单干实测", pad.l + 4, pad.t - 12);
        ctx.fillStyle = COLORS.muted;
        ctx.fillText("┄ 单干理论均值", pad.l + 124, pad.t - 12);
      } else if (mode === "ledger") {
        ctx.fillStyle = COLORS.dove;
        ctx.fillText("━ 互惠蝠 (9只)", pad.l + 4, pad.t - 12);
        ctx.fillStyle = COLORS.gold;
        ctx.fillText("━ 白嫖者 (3只)", pad.l + 114, pad.t - 12);
        ctx.fillStyle = COLORS.muted;
        ctx.fillText("┄ 单干理论线", pad.l + 222, pad.t - 12);
      } else {
        ctx.fillStyle = COLORS.dove;
        ctx.fillText("━ 无脑老好人 (6只)", pad.l + 4, pad.t - 12);
        ctx.fillStyle = COLORS.coral;
        ctx.fillText("━ 白嫖者 (6只)", pad.l + 132, pad.t - 12);
        ctx.fillStyle = COLORS.muted;
        ctx.fillText("┄ 单干理论线", pad.l + 240, pad.t - 12);
      }
    }

    function loop(ts) {
      if (running) {
        if (ts - lastStepAt > 125) {
          stepNights(1);
          lastStepAt = ts;
          if (night >= MAX_NIGHTS) {
            running = false;
            if (btnPlay) btnPlay.textContent = "▶ 重播 60 晚";
            updateTelemetry();
          }
        }
      }
      drawRoost();
      drawCurve();
      if (running) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = null;
      }
    }

    function ensureLoop() {
      if (!rafId) rafId = requestAnimationFrame(loop);
    }

    function setMode(nextMode, autoStart, markTried, preStepN, fixedSeed) {
      mode = nextMode;
      running = false;
      for (var i = 0; i < modeBtns.length; i++) {
        modeBtns[i].classList.toggle("active", modeBtns[i].getAttribute("data-7c-mode") === mode);
      }
      if (typeof fixedSeed === "number") {
        initRoost(fixedSeed);
      } else {
        seedCounter = (seedCounter + 7919) >>> 0;
        initRoost(seedCounter);
      }
      if (preStepN && preStepN > 0) {
        stepNights(preStepN);
      } else {
        updateTelemetry();
      }
      if (btnPlay) btnPlay.textContent = autoStart ? "⏸ 暂停夜巡" : (night > 0 && night < MAX_NIGHTS ? "▶ 继续至 60 晚" : "▶ 开始 60 晚");
      drawRoost();
      drawCurve();
      if (autoStart) {
        running = true;
        lastStepAt = performance.now();
        ensureLoop();
      }
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-7c");
    }

    if (btnPlay) {
      btnPlay.addEventListener("click", function () {
        if (!running && night >= MAX_NIGHTS) {
          setMode(mode, true, true, 0);
        } else {
          running = !running;
          btnPlay.textContent = running ? "⏸ 暂停夜巡" : "▶ 继续至 60 晚";
          updateTelemetry();
          if (running) {
            lastStepAt = performance.now();
            ensureLoop();
          }
          if (window.Unboring) window.Unboring.markLabTried("lab-7c");
        }
      });
    }

    if (btnStep) {
      btnStep.addEventListener("click", function () {
        running = false;
        if (night >= MAX_NIGHTS) {
          setMode(mode, false, true, 5);
        } else {
          stepNights(5);
          if (btnPlay) btnPlay.textContent = night >= MAX_NIGHTS ? "▶ 重播 60 晚" : "▶ 继续至 60 晚";
          drawRoost();
          drawCurve();
          if (window.Unboring) window.Unboring.markLabTried("lab-7c");
        }
      });
    }

    if (btnReset) {
      btnReset.addEventListener("click", function () {
        setMode(mode, false, true, 0);
      });
    }

    if (sForage) {
      sForage.addEventListener("input", function () {
        foragePct = parseInt(sForage.value, 10);
        var keepN = Math.max(night, 24);
        setMode(mode, false, true, keepN);
      });
    }

    for (var m = 0; m < modeBtns.length; m++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          setMode(btn.getAttribute("data-7c-mode"), true, true, 0);
        });
      })(modeBtns[m]);
    }

    window.addEventListener("resize", function () { drawRoost(); drawCurve(); });
    // Populate vividly on first load: ledger mode pre-stepped to Night 24 with deterministic seed
    setMode("ledger", false, false, 24, 70719);

    return { setMode: setMode };
  })();

  /* ========================================================================
     Bridge: Quiz "Jump to Simulation" Verification Events
     ======================================================================== */
  window.addEventListener("unboring:load-sim", function (e) {
    var d = (e && e.detail) || {};
    if (d.labId === "lab-7a" && lab7a && d.preset) {
      lab7a.applyPreset(d.preset, true);
    } else if (d.labId === "lab-7b" && lab7b && d.preset) {
      lab7b.applyPreset(d.preset, true, true, 0);
    } else if (d.labId === "lab-7c" && lab7c && d.preset) {
      lab7c.setMode(d.preset, true, true, 0);
    }
  });
})();
