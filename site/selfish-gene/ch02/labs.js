/* ==========================================================================
   《自私的基因》第 02 站 · 3 座实时演化仿真仪
   - LAB 2A: 减数分裂重组与基因寿命追踪仪（Meiosis Crossing-Over & Longevity）
   - LAB 2B: 牛津赛艇队选拔模拟器（Dawkins' Rowing Crew & Epistasis）
   - LAB 2C: 梅达沃衰老堆积仪（Medawar Mutation Accumulation & Selection Shadow）
   ========================================================================== */
(function () {
  "use strict";

  var COLORS = {
    bg: "#0c1210",
    panel: "#141d19",
    grid: "#1b2822",
    axis: "#4b6658",
    text: "#d6e2db",
    muted: "#8ea398",
    coral: "#f26b5b",
    emerald: "#52d1a0",
    amber: "#f2b349",
    purple: "#b78bfa",
    sky: "#5eb8e8",
    maternal: "#e39b4f",
    paternal: "#56a8dc"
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
    if (d < 0) d = 0;
    var absStr = Math.abs(n).toFixed(d);
    if (n > 0.0001) return "+" + absStr;
    if (n < -0.0001) return "−" + absStr;
    return (0).toFixed(d);
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    if (rad < 0) rad = 0;
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  /* ========================================================================
     LAB 2A: Meiosis Crossing-Over & Gene Longevity Lab
     ======================================================================== */
  var lab2a = (function () {
    var cv = document.getElementById("cv-2a");
    if (!cv) return null;

    var sLen = document.getElementById("s2a-len");
    var sRate = document.getElementById("s2a-rate");
    var oLen = document.getElementById("o2a-len");
    var oRate = document.getElementById("o2a-rate");

    var btnPlay = document.getElementById("btn-2a-play");
    var btnStep = document.getElementById("btn-2a-step");
    var btnReset = document.getElementById("btn-2a-reset");
    var presetBtns = document.querySelectorAll("[data-2a-preset]");

    var tRisk = document.getElementById("t2a-risk");
    var tHalf = document.getElementById("t2a-half");
    var tHalfSub = document.getElementById("t2a-half-sub");
    var tP50 = document.getElementById("t2a-p50");
    var tP100 = document.getElementById("t2a-p100");
    var tGen = document.getElementById("t2a-gen");
    var tStatus = document.getElementById("t2a-status");
    var coach = document.getElementById("coach-2a");
    var verdict = document.getElementById("verdict-2a");

    var PRESETS = {
      whole:   { L: 100, c: 100 },
      cluster: { L: 25,  c: 100 },
      cistron: { L: 2,   c: 100 },
      clone:   { L: 100, c: 0 }
    };

    var st = {
      L: 25,
      c: 100,
      gen: 0,
      intact: true,
      brokenAt: null,
      lastCut: 22,
      lastCutActive: false,
      lastCutHit: false,
      // Segments representing current descendant chromosome mosaic: [{start, end, src}] src: "M" | "P"
      gameteSegs: [{ start: 0, end: 22, src: "M" }, { start: 22, end: 100, src: "P" }],
      running: false,
      timerId: null
    };

    function getUnitBounds() {
      var half = st.L / 2;
      return { a: 50 - half, b: 50 + half };
    }

    function computeStats() {
      var r = (st.c / 100) * (st.L / 100);
      var p50 = Math.pow(1 - r, 50);
      var p100 = Math.pow(1 - r, 100);
      var halfLife = null;
      if (r <= 0) {
        halfLife = Infinity;
      } else if (r >= 0.9999) {
        halfLife = 0;
      } else {
        halfLife = Math.log(0.5) / Math.log(1 - r);
      }
      return { r: r, p50: p50, p100: p100, halfLife: halfLife };
    }

    function resetLineage(previewCut) {
      stopPlay();
      st.gen = 0;
      st.intact = true;
      st.brokenAt = null;
      st.lastCutActive = false;
      st.lastCutHit = false;
      if (st.c === 0) {
        st.lastCut = null;
        st.gameteSegs = [{ start: 0, end: 100, src: "M" }];
      } else {
        // Illustrative preview cut outside unit if possible so canvas looks rich at Gen 0
        var bnd = getUnitBounds();
        var sample = typeof previewCut === "number" ? previewCut : (bnd.a > 12 ? Math.round(bnd.a * 0.55) : 50);
        st.lastCut = sample;
        st.gameteSegs = [{ start: 0, end: sample, src: "M" }, { start: sample, end: 100, src: "P" }];
      }
      updateUI();
      draw();
    }

    function spliceSegments(segs, cutPos) {
      // Keep left of cutPos from current lineage, swap right of cutPos to fresh partner ("P" or "M" opposite)
      var out = [];
      for (var i = 0; i < segs.length; i++) {
        var sg = segs[i];
        if (sg.end <= cutPos) {
          out.push({ start: sg.start, end: sg.end, src: sg.src });
        } else if (sg.start < cutPos && sg.end > cutPos) {
          out.push({ start: sg.start, end: cutPos, src: sg.src });
        }
      }
      var rightSrc = (st.gen % 2 === 0) ? "P" : "M";
      if (cutPos < 100) {
        out.push({ start: cutPos, end: 100, src: rightSrc });
      }
      return out;
    }

    function stepOneGen() {
      if (st.gen >= 50) {
        stopPlay();
        return;
      }
      st.gen++;
      var prob = st.c / 100;
      var bnd = getUnitBounds();
      if (prob > 0 && Math.random() < prob) {
        var cut = Math.random() * 100;
        // For L=100%, guarantee cut falls strictly inside (0,100)
        if (cut < 1) cut = 1 + Math.random() * 98;
        if (cut > 99) cut = 1 + Math.random() * 98;
        st.lastCut = cut;
        st.lastCutActive = true;
        var hit = (cut > bnd.a && cut < bnd.b) || (st.L >= 100);
        st.lastCutHit = hit;
        if (hit && st.intact) {
          st.intact = false;
          st.brokenAt = st.gen;
        }
        // Keep tracked region on whichever side retains it, or splice visibly
        if (st.gen === 1) {
          if (cut < bnd.a) {
            st.gameteSegs = [{ start: 0, end: cut, src: "P" }, { start: cut, end: 100, src: "M" }];
          } else {
            st.gameteSegs = [{ start: 0, end: cut, src: "M" }, { start: cut, end: 100, src: "P" }];
          }
        } else {
          if (cut < bnd.a) {
            // Replace left flanking region, keep tracked unit on right
            var rightPart = [];
            rightPart.push({ start: 0, end: cut, src: (st.gen % 2 === 0 ? "P" : "M") });
            for (var i = 0; i < st.gameteSegs.length; i++) {
              var s = st.gameteSegs[i];
              if (s.end > cut) {
                rightPart.push({ start: Math.max(cut, s.start), end: s.end, src: s.src });
              }
            }
            st.gameteSegs = rightPart;
          } else {
            st.gameteSegs = spliceSegments(st.gameteSegs, cut);
          }
        }
      } else {
        st.lastCutActive = false;
        st.lastCutHit = false;
        if (st.c === 0) {
          st.lastCut = null;
          st.gameteSegs = [{ start: 0, end: 100, src: "M" }];
        }
      }
      updateUI();
      draw();
      if (st.gen >= 50) stopPlay();
    }

    function stopPlay() {
      st.running = false;
      if (st.timerId) {
        clearInterval(st.timerId);
        st.timerId = null;
      }
      if (btnPlay) btnPlay.textContent = st.gen > 0 && st.gen < 50 ? "▶ 继续分裂" : "▶ 播放跨代减数分裂";
    }

    function startPlay() {
      if (st.gen >= 50) {
        resetLineage();
      }
      st.running = true;
      if (btnPlay) btnPlay.textContent = "⏸ 暂停分裂";
      if (st.timerId) clearInterval(st.timerId);
      st.timerId = setInterval(function () {
        stepOneGen();
      }, 260);
    }

    function updateUI() {
      var stats = computeStats();
      if (oLen) oLen.textContent = st.L + "% 染色体";
      if (oRate) oRate.textContent = st.c + "%";

      if (tRisk) {
        tRisk.textContent = (stats.r * 100).toFixed(1) + "%";
        tRisk.style.color = stats.r === 0 ? COLORS.emerald : (stats.r <= 0.05 ? COLORS.amber : COLORS.coral);
      }
      if (tHalf) {
        if (stats.halfLife === Infinity) {
          tHalf.textContent = "∞ 永不拆散";
          tHalf.style.color = COLORS.emerald;
        } else if (stats.halfLife === 0) {
          tHalf.textContent = "< 1 代";
          tHalf.style.color = COLORS.coral;
        } else {
          tHalf.textContent = stats.halfLife.toFixed(1) + " 代";
          tHalf.style.color = stats.halfLife >= 25 ? COLORS.emerald : COLORS.amber;
        }
      }
      if (tHalfSub) {
        if (stats.halfLife === Infinity) tHalfSub.textContent = "无性克隆：重组率为零";
        else if (stats.halfLife === 0) tHalfSub.textContent = "第 1 次减数分裂即拆散";
        else tHalfSub.textContent = "平均完好寿命约 " + (1 / stats.r).toFixed(1) + " 代";
      }
      if (tP50) {
        var p50Pct = stats.p50 * 100;
        tP50.textContent = p50Pct < 0.01 && p50Pct > 0 ? "<0.01%" : p50Pct.toFixed(2) + "%";
      }
      if (tP100) {
        var p100Pct = stats.p100 * 100;
        tP100.textContent = "第 100 代完好率 " + (p100Pct < 0.01 && p100Pct > 0 ? "<0.01%" : p100Pct.toFixed(2) + "%");
      }
      if (tGen) {
        if (st.gen === 0) {
          tGen.textContent = "第 0 代 · 完好";
          tGen.style.color = COLORS.emerald;
        } else if (st.intact) {
          tGen.textContent = "第 " + st.gen + " 代 · 仍完好";
          tGen.style.color = COLORS.emerald;
        } else {
          tGen.textContent = "第 " + st.brokenAt + " 代被切碎";
          tGen.style.color = COLORS.coral;
        }
      }
      if (tStatus) {
        if (st.gen === 0) tStatus.textContent = "点击播放观察实况切割";
        else if (st.c === 0) tStatus.textContent = "零重组：整条染色体原样克隆";
        else if (st.intact) tStatus.textContent = "切口暂未命中追踪绿区";
        else tStatus.textContent = "单支已断裂（曲线仍示群体理论占比）";
      }

      if (coach) {
        if (stats.r === 0) {
          coach.textContent = "重组率 c = 0%：模拟蚜虫孤雌生殖等无性克隆情形。整条染色体永不拆散，第 50 代与第 100 代完好率均为 100%，基因与个体的边界在此重合。";
        } else if (stats.r >= 0.95) {
          coach.textContent = "整条染色体（L=" + st.L + "%）面对每次减数分裂几乎必被剪开，1 代之内便彻底重组。个体基因型注定转瞬即逝，不可能作为长期复制单位。";
        } else if (stats.r <= 0.03) {
          coach.textContent = "短小片段（L=" + st.L + "%）单代被剪刀命中的风险仅 " + (stats.r * 100).toFixed(1) + "%！半衰期高达 " + stats.halfLife.toFixed(1) + " 代，第 50 代仍有 " + (stats.p50 * 100).toFixed(1) + "% 拷贝一字未拆，足以承受自然选择。";
        } else {
          coach.textContent = "大型基因簇（L=" + st.L + "%）半衰期只有 " + stats.halfLife.toFixed(1) + " 代：还没来得及让演化分辨优劣，第 10 代就只剩 " + (Math.pow(1 - stats.r, 10) * 100).toFixed(1) + "% 完好。把 L 往左拉到 2% 对比看看！";
        }
      }

      if (verdict) {
        if (stats.r === 0) {
          verdict.textContent = "无性克隆彻底关掉重组洗牌，整条染色体连成一块，传百代依旧完好无损。";
        } else if (stats.r >= 0.95) {
          verdict.textContent = "整条染色体每代几乎必遭互换切割，一代之内便拆散重组，无从保持不朽。";
        } else if (stats.r <= 0.05) {
          verdict.textContent = "短小片段单代断裂风险极低，跨越多代仍大量留存，足以充当自然选择单位。";
        } else {
          verdict.textContent = "中等长度基因簇半衰期仅几代，尚未完成长期筛选便频繁被交叉互换拆散。";
        }
      }
    }

    function draw() {
      var W = 800, H = 360;
      var ctx = setupHiDPI(cv, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var bnd = getUnitBounds();
      var stats = computeStats();

      // ==================== TOP BAND: Chromosome Crossing-Over ====================
      var cx0 = 116, cx1 = 768, cw = cx1 - cx0;
      function pxOf(pct) { return cx0 + (pct / 100) * cw; }

      ctx.fillStyle = COLORS.muted;
      ctx.font = "600 11.5px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("MEIOSIS CROSSING-OVER · 同源染色体交叉互换实况（第 " + st.gen + " 代）", 16, 16);

      // Right status tag
      ctx.textAlign = "right";
      if (st.c === 0) {
        ctx.fillStyle = COLORS.emerald;
        ctx.fillText("∞ 无性克隆 · 零重组切口", W - 16, 16);
      } else if (st.gen === 0) {
        ctx.fillStyle = COLORS.amber;
        ctx.fillText("就绪 · 下方虚线标示单次互换切口", W - 16, 16);
      } else if (st.intact) {
        ctx.fillStyle = COLORS.emerald;
        ctx.fillText("✓ 追踪片段本代完好传递", W - 16, 16);
      } else {
        ctx.fillStyle = COLORS.coral;
        ctx.fillText("✕ 追踪片段在第 " + st.brokenAt + " 代被切碎", W - 16, 16);
      }

      // Draw bracket for tracked genetic unit above maternal chromosome
      var ua = pxOf(bnd.a), ub = pxOf(bnd.b);
      var barH = 16;
      var yMat = 48, yPat = 84, yGam = 132;

      ctx.strokeStyle = st.intact ? COLORS.emerald : COLORS.coral;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ua, yMat - 4);
      ctx.lineTo(ua, yMat - 10);
      ctx.lineTo(ub, yMat - 10);
      ctx.lineTo(ub, yMat - 4);
      ctx.stroke();

      ctx.fillStyle = st.intact ? COLORS.emerald : COLORS.coral;
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText("追踪片段 L=" + st.L + "%", (ua + ub) / 2, yMat - 12);

      // Labels on left
      ctx.font = "600 11.5px sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.maternal;
      ctx.fillText("母源染色体", cx0 - 12, yMat + barH / 2);
      ctx.fillStyle = COLORS.paternal;
      ctx.fillText("父源染色体", cx0 - 12, yPat + barH / 2);
      ctx.fillStyle = COLORS.text;
      ctx.fillText("传代配子", cx0 - 12, yGam + barH / 2);

      // Draw Maternal chromosome bar
      roundRectPath(ctx, cx0, yMat, cw, barH, 8);
      ctx.fillStyle = "rgba(227, 155, 79, 0.34)";
      ctx.fill();
      ctx.strokeStyle = COLORS.maternal;
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Highlight tracked unit on Maternal chromosome
      var unitW = Math.max(4, ub - ua);
      roundRectPath(ctx, ua, yMat + 1, unitW, barH - 2, 4);
      ctx.fillStyle = COLORS.emerald;
      ctx.fill();

      // Draw Paternal chromosome bar
      roundRectPath(ctx, cx0, yPat, cw, barH, 8);
      ctx.fillStyle = "rgba(86, 168, 220, 0.34)";
      ctx.fill();
      ctx.strokeStyle = COLORS.paternal;
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Draw Recombinant Gamete chromosome (clipped mosaic of segments)
      ctx.save();
      roundRectPath(ctx, cx0, yGam, cw, barH + 2, 8);
      ctx.clip();
      for (var i = 0; i < st.gameteSegs.length; i++) {
        var sg = st.gameteSegs[i];
        var sx = pxOf(sg.start);
        var sw = pxOf(sg.end) - sx;
        ctx.fillStyle = sg.src === "M" ? "rgba(227, 155, 79, 0.45)" : "rgba(86, 168, 220, 0.45)";
        ctx.fillRect(sx, yGam, sw + 0.5, barH + 2);
      }
      // Overlay tracked unit status on gamete
      if (st.intact) {
        ctx.fillStyle = COLORS.emerald;
        ctx.fillRect(ua, yGam + 1, unitW, barH);
      } else {
        // Show fractured half-emerald / half-coral pattern inside tracked region
        ctx.fillStyle = "rgba(242, 107, 91, 0.78)";
        ctx.fillRect(ua, yGam + 1, unitW, barH);
        ctx.strokeStyle = "#111815";
        ctx.lineWidth = 1.5;
        for (var hatch = ua - 10; hatch < ub + 10; hatch += 8) {
          ctx.beginPath();
          ctx.moveTo(hatch, yGam);
          ctx.lineTo(hatch + 10, yGam + barH + 2);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Gamete border
      roundRectPath(ctx, cx0, yGam, cw, barH + 2, 8);
      ctx.strokeStyle = st.intact ? COLORS.emerald : COLORS.coral;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Draw Chiasma cross & cut laser if c > 0 and lastCut exists
      if (st.c > 0 && st.lastCut !== null) {
        var cutX = pxOf(st.lastCut);
        var cutCol = st.lastCutHit ? COLORS.coral : COLORS.amber;

        // Vertical laser line
        ctx.strokeStyle = cutCol;
        ctx.lineWidth = st.lastCutActive ? 2.0 : 1.3;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(cutX, yMat - 2);
        ctx.lineTo(cutX, yGam + barH + 8);
        ctx.stroke();
        ctx.setLineDash([]);

        // Chiasma X between Maternal and Paternal
        var midY = (yMat + barH + yPat) / 2;
        ctx.strokeStyle = cutCol;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cutX - 8, midY - 7);
        ctx.lineTo(cutX + 8, midY + 7);
        ctx.moveTo(cutX + 8, midY - 7);
        ctx.lineTo(cutX - 8, midY + 7);
        ctx.stroke();

        // Cut label
        ctx.fillStyle = cutCol;
        ctx.font = "bold 10.5px monospace";
        ctx.textAlign = cutX > 660 ? "right" : "left";
        ctx.textBaseline = "middle";
        var cutLabel = st.gen === 0
          ? "示意切口 " + st.lastCut.toFixed(0) + "%"
          : (st.lastCutHit ? "切中片段! (" + st.lastCut.toFixed(1) + "%)" : "切口 " + st.lastCut.toFixed(1) + "%");
        ctx.fillText(cutLabel, cutX > 660 ? cutX - 10 : cutX + 10, yGam - 11);
      }

      // Divider between Top and Bottom bands
      ctx.strokeStyle = "#1f2e27";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(16, 168);
      ctx.lineTo(W - 16, 168);
      ctx.stroke();

      // ==================== BOTTOM BAND: Survival Probability Curve ====================
      var pad = { l: 64, r: 30, t: 194, b: 34 };
      var gw = W - pad.l - pad.r;
      var gh = H - pad.t - pad.b;

      ctx.fillStyle = COLORS.muted;
      ctx.font = "600 11.5px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("理论完好存活曲线 P(t) = (1 − c·L/100)^t（跨 50 代）", pad.l, 182);

      function gx(g) { return pad.l + (g / 50) * gw; }
      function gy(p) { return pad.t + (1 - p) * gh; }

      // Grid
      ctx.font = "10.5px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (var yp = 0; yp <= 4; yp++) {
        var frac = yp / 4;
        var yy = gy(frac);
        ctx.strokeStyle = yp === 2 ? "rgba(242, 179, 73, 0.32)" : COLORS.grid;
        ctx.setLineDash(yp === 2 ? [4, 4] : []);
        ctx.beginPath();
        ctx.moveTo(pad.l, yy);
        ctx.lineTo(W - pad.r, yy);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = yp === 2 ? COLORS.amber : COLORS.muted;
        ctx.fillText((frac * 100) + "%", pad.l - 8, yy);
      }

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (var tx = 0; tx <= 50; tx += 10) {
        var xx = gx(tx);
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath();
        ctx.moveTo(xx, pad.t);
        ctx.lineTo(xx, H - pad.b);
        ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.fillText("第" + tx + "代", xx, H - pad.b + 7);
      }

      // Axes frame
      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(pad.l, pad.t);
      ctx.lineTo(pad.l, H - pad.b);
      ctx.lineTo(W - pad.r, H - pad.b);
      ctx.stroke();

      // Reference dashed curve: Short cistron (L=2%, c=100%)
      ctx.strokeStyle = "rgba(94, 184, 232, 0.38)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      for (var r1 = 0; r1 <= 50; r1++) {
        var rx = gx(r1), ry = gy(Math.pow(0.98, r1));
        if (r1 === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(94, 184, 232, 0.72)";
      ctx.font = "10.5px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText("参考：短顺反子 L=2%", W - pad.r - 4, gy(Math.pow(0.98, 50)) - 4);

      // Active curve filled area
      var curveCol = stats.r === 0 ? COLORS.emerald : (stats.r <= 0.05 ? COLORS.emerald : (stats.r >= 0.8 ? COLORS.coral : COLORS.amber));
      ctx.fillStyle = stats.r >= 0.8 ? "rgba(242, 107, 91, 0.14)" : (stats.r <= 0.05 ? "rgba(82, 209, 160, 0.14)" : "rgba(242, 179, 73, 0.13)");
      ctx.beginPath();
      ctx.moveTo(gx(0), gy(0));
      for (var g0 = 0; g0 <= 50; g0++) {
        ctx.lineTo(gx(g0), gy(Math.pow(1 - stats.r, g0)));
      }
      ctx.lineTo(gx(50), gy(0));
      ctx.closePath();
      ctx.fill();

      // Active curve stroke
      ctx.strokeStyle = curveCol;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (var g1 = 0; g1 <= 50; g1++) {
        var px = gx(g1), py = gy(Math.pow(1 - stats.r, g1));
        if (g1 === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Half-life marker if within 0 < tHalf <= 50
      if (stats.halfLife > 0.1 && stats.halfLife <= 50) {
        var hx = gx(stats.halfLife);
        var hy = gy(0.5);
        ctx.strokeStyle = COLORS.amber;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx, H - pad.b);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = COLORS.bg;
        ctx.strokeStyle = COLORS.amber;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(hx, hy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = COLORS.amber;
        ctx.font = "bold 11px monospace";
        ctx.textAlign = hx > 640 ? "right" : "left";
        ctx.textBaseline = "bottom";
        ctx.fillText("半衰期 t½ = " + stats.halfLife.toFixed(1) + " 代", hx > 640 ? hx - 8 : hx + 8, hy - 5);
      }

      // Live dot at current generation
      var curG = Math.min(50, st.gen);
      var curP = Math.pow(1 - stats.r, curG);
      var dotX = gx(curG), dotY = gy(curP);
      ctx.fillStyle = COLORS.bg;
      ctx.strokeStyle = curveCol;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(dotX, dotY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    function applyPreset(name, autoStart, markTried) {
      var cfg = PRESETS[name];
      if (!cfg) return;
      st.L = cfg.L;
      st.c = cfg.c;
      if (sLen) sLen.value = cfg.L;
      if (sRate) sRate.value = cfg.c;
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-2a-preset") === name);
      }
      resetLineage();
      if (autoStart) startPlay();
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-2a");
    }

    if (sLen) {
      sLen.addEventListener("input", function () {
        st.L = parseInt(sLen.value, 10);
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        resetLineage();
        if (window.Unboring) window.Unboring.markLabTried("lab-2a");
      });
    }
    if (sRate) {
      sRate.addEventListener("input", function () {
        st.c = parseInt(sRate.value, 10);
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        resetLineage();
        if (window.Unboring) window.Unboring.markLabTried("lab-2a");
      });
    }
    if (btnPlay) {
      btnPlay.addEventListener("click", function () {
        if (st.running) stopPlay(); else startPlay();
        if (window.Unboring) window.Unboring.markLabTried("lab-2a");
      });
    }
    if (btnStep) {
      btnStep.addEventListener("click", function () {
        stopPlay();
        stepOneGen();
        if (window.Unboring) window.Unboring.markLabTried("lab-2a");
      });
    }
    if (btnReset) {
      btnReset.addEventListener("click", function () {
        resetLineage();
      });
    }
    for (var b = 0; b < presetBtns.length; b++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-2a-preset"), true, true);
        });
      })(presetBtns[b]);
    }

    window.addEventListener("resize", draw);
    applyPreset("cluster", false, false);

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     LAB 2B: Dawkins' Oxford Rowing Crew Gene-Selection Lab
     ======================================================================== */
  var lab2b = (function () {
    var cv = document.getElementById("cv-2b");
    if (!cv) return null;

    var sDe = document.getElementById("s2b-de");
    var sEpi = document.getElementById("s2b-epi");
    var oDe = document.getElementById("o2b-de");
    var oEpi = document.getElementById("o2b-epi");

    var btn60 = document.getElementById("btn-2b-60");
    var btn1 = document.getElementById("btn-2b-1");
    var btnReset = document.getElementById("btn-2b-reset");
    var presetBtns = document.querySelectorAll("[data-2b-preset]");

    var tRaces = document.getElementById("t2b-races");
    var tMode = document.getElementById("t2b-mode");
    var tL1 = document.getElementById("t2b-l1");
    var tL1Rank = document.getElementById("t2b-l1-rank");
    var tR1 = document.getElementById("t2b-r1");
    var tR1Rank = document.getElementById("t2b-r1-rank");
    var tVerdict = document.getElementById("t2b-verdict");
    var tSub = document.getElementById("t2b-sub");
    var coach = document.getElementById("coach-2b");
    var verdict = document.getElementById("verdict-2b");

    // 16 Rowers: 8 Port (L1-L8) + 8 Starboard (R1-R8)
    var BASE_ROSTER = [
      { id: "L1", side: "L", name: "德语王牌", skill: 10, special: "DE_STAR" },
      { id: "L2", side: "L", name: "左二强手", skill: 5,  special: "" },
      { id: "L3", side: "L", name: "左三稳健", skill: 2,  special: "" },
      { id: "L4", side: "L", name: "左四均衡", skill: 0,  special: "" },
      { id: "L5", side: "L", name: "左五均衡", skill: -1, special: "" },
      { id: "L6", side: "L", name: "左六偏弱", skill: -3, special: "" },
      { id: "L7", side: "L", name: "左七偏弱", skill: -5, special: "" },
      { id: "L8", side: "L", name: "左八新手", skill: -8, special: "" },
      { id: "R1", side: "R", name: "英语王牌", skill: 9,  special: "EN_STAR" },
      { id: "R2", side: "R", name: "右二强手", skill: 5,  special: "" },
      { id: "R3", side: "R", name: "右三稳健", skill: 2,  special: "" },
      { id: "R4", side: "R", name: "右四均衡", skill: 0,  special: "" },
      { id: "R5", side: "R", name: "右五均衡", skill: -1, special: "" },
      { id: "R6", side: "R", name: "右六偏弱", skill: -3, special: "" },
      { id: "R7", side: "R", name: "右七偏弱", skill: -5, special: "" },
      { id: "R8", side: "R", name: "右八新手", skill: -8, special: "" }
    ];

    // Balanced fill order for additional German speakers (L1 is always DE, R1 is always EN; R4 last for exact 2/14 mirror symmetry)
    var DE_ORDER = ["L4", "L5", "R5", "L3", "R3", "L6", "R6", "L2", "R2", "L7", "R7", "L8", "R8", "R4"];

    var PRESETS = {
      skill:    { deCount: 2,  epi: 0,   runs: 60 },
      en_dom:   { deCount: 2,  epi: 100, runs: 60 },
      de_dom:   { deCount: 14, epi: 100, runs: 60 },
      one_race: { deCount: 2,  epi: 0,   runs: 1 }
    };

    var st = {
      deCount: 2,
      epi: 0,
      races: 0,
      rowers: [],
      lastRace: null,
      animProgress: 1,
      rafId: null,
      animStart: 0
    };

    function buildRowers() {
      var deSet = { L1: true };
      var need = Math.max(0, Math.min(14, st.deCount - 1));
      for (var d = 0; d < need; d++) deSet[DE_ORDER[d]] = true;

      st.rowers = [];
      for (var i = 0; i < BASE_ROSTER.length; i++) {
        var b = BASE_ROSTER[i];
        st.rowers.push({
          id: b.id,
          side: b.side,
          name: b.name,
          skill: b.skill,
          special: b.special,
          lang: deSet[b.id] ? "DE" : "EN",
          wins: 0,
          trials: 0
        });
      }
      st.races = 0;
      st.lastRace = null;
    }

    function shuffleArr(arr) {
      var a = arr.slice();
      for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
      }
      return a;
    }

    function scoreBoat(crew) {
      var skillSum = 0;
      var nDE = 0;
      for (var i = 0; i < crew.length; i++) {
        skillSum += crew[i].skill;
        if (crew[i].lang === "DE") nDE++;
      }
      var nEN = crew.length - nDE;
      // Pairwise same-language harmony: C(nDE,2) + C(nEN,2), ranges from 12 (4-4 split) to 28 (8-0)
      var samePairs = (nDE * (nDE - 1)) / 2 + (nEN * (nEN - 1)) / 2;
      var epiBonus = (st.epi / 100) * 3.2 * (samePairs - 12);
      // Mild river chop / luck noise
      var chop = (Math.random() + Math.random() - 1) * 8;
      return {
        crew: crew,
        skillSum: skillSum,
        epiBonus: epiBonus,
        total: skillSum + epiBonus + chop,
        nDE: nDE,
        nEN: nEN
      };
    }

    function runOneRaceInternal() {
      var ports = [], stars = [];
      for (var i = 0; i < st.rowers.length; i++) {
        if (st.rowers[i].side === "L") ports.push(st.rowers[i]);
        else stars.push(st.rowers[i]);
      }
      ports = shuffleArr(ports);
      stars = shuffleArr(stars);

      var crewA = [ports[0], ports[1], ports[2], ports[3], stars[0], stars[1], stars[2], stars[3]];
      var crewB = [ports[4], ports[5], ports[6], ports[7], stars[4], stars[5], stars[6], stars[7]];

      var resA = scoreBoat(crewA);
      var resB = scoreBoat(crewB);
      var winA = resA.total >= resB.total;

      for (var a = 0; a < crewA.length; a++) {
        crewA[a].trials++;
        if (winA) crewA[a].wins++;
      }
      for (var b = 0; b < crewB.length; b++) {
        crewB[b].trials++;
        if (!winA) crewB[b].wins++;
      }
      st.races++;
      st.lastRace = { A: resA, B: resB, winner: winA ? "A" : "B" };
    }

    function getSortedRowers() {
      return st.rowers.slice().sort(function (a, b) {
        var wa = a.trials > 0 ? a.wins / a.trials : 0;
        var wb = b.trials > 0 ? b.wins / b.trials : 0;
        if (Math.abs(wb - wa) > 0.0001) return wb - wa;
        return b.skill - a.skill;
      });
    }

    function runBatch(count, animate, markTried) {
      for (var i = 0; i < count; i++) runOneRaceInternal();
      updateTelemetry();
      if (animate) {
        st.animProgress = 0;
        st.animStart = performance.now();
        if (st.rafId) cancelAnimationFrame(st.rafId);
        var tick = function (ts) {
          var elapsed = ts - st.animStart;
          st.animProgress = Math.min(1, elapsed / 680);
          draw();
          if (st.animProgress < 1) {
            st.rafId = requestAnimationFrame(tick);
          } else {
            st.rafId = null;
          }
        };
        st.rafId = requestAnimationFrame(tick);
      } else {
        st.animProgress = 1;
        draw();
      }
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-2b");
    }

    function updateTelemetry() {
      if (oDe) oDe.textContent = st.deCount + " 德 / " + (16 - st.deCount) + " 英";
      if (oEpi) oEpi.textContent = st.epi === 0 ? "0%（无隔阂）" : st.epi + "%";
      if (tRaces) tRaces.textContent = st.races + " 场";
      if (tMode) {
        if (st.epi === 0) tMode.textContent = "无语言隔阂 · 纯加性实力测试";
        else if (st.deCount <= 5) tMode.textContent = "英语多数基因库 · 强上位效应";
        else if (st.deCount >= 11) tMode.textContent = "德语多数基因库 · 强上位效应";
        else tMode.textContent = "英德势均力敌 · 混合语境";
      }

      var sorted = getSortedRowers();
      var l1Obj = null, l1Rank = 0, r1Obj = null, r1Rank = 0;
      for (var i = 0; i < sorted.length; i++) {
        if (sorted[i].id === "L1") { l1Obj = sorted[i]; l1Rank = i + 1; }
        if (sorted[i].id === "R1") { r1Obj = sorted[i]; r1Rank = i + 1; }
      }

      if (tL1 && l1Obj) {
        if (l1Obj.trials === 0) {
          tL1.textContent = "—";
          if (tL1Rank) tL1Rank.textContent = "待开赛统计";
        } else {
          var l1Rate = (l1Obj.wins / l1Obj.trials) * 100;
          tL1.textContent = l1Rate.toFixed(1) + "%";
          tL1.style.color = l1Rank <= 8 ? COLORS.emerald : COLORS.coral;
          if (tL1Rank) tL1Rank.textContent = "第 " + l1Rank + " 名（" + (l1Rank <= 8 ? "入选正式队" : "落入淘汰区") + "）";
        }
      }
      if (tR1 && r1Obj) {
        if (r1Obj.trials === 0) {
          tR1.textContent = "—";
          if (tR1Rank) tR1Rank.textContent = "待开赛统计";
        } else {
          var r1Rate = (r1Obj.wins / r1Obj.trials) * 100;
          tR1.textContent = r1Rate.toFixed(1) + "%";
          tR1.style.color = r1Rank <= 8 ? COLORS.sky : COLORS.coral;
          if (tR1Rank) tR1Rank.textContent = "第 " + r1Rank + " 名（" + (r1Rank <= 8 ? "入选正式队" : "落入淘汰区") + "）";
        }
      }

      if (tVerdict && tSub) {
        if (st.races === 0) {
          tVerdict.textContent = "待开赛";
          tVerdict.style.color = COLORS.muted;
          tSub.textContent = "点击上方按钮开始随机洗牌";
        } else if (st.races <= 3) {
          tVerdict.textContent = "样本过小失真";
          tVerdict.style.color = COLORS.amber;
          tSub.textContent = "弱手搭顺风车，强手被拖累";
        } else if (st.epi === 0) {
          tVerdict.textContent = "纯实力主导";
          tVerdict.style.color = COLORS.emerald;
          tSub.textContent = "跨轮平均筛出体能王牌";
        } else if (l1Rank > 8 && st.deCount <= 6) {
          tVerdict.textContent = "背景淘汰王牌";
          tVerdict.style.color = COLORS.coral;
          tSub.textContent = "沟通扣分压过 L1 个人实力";
        } else if (l1Rank <= 3 && r1Rank > 8) {
          tVerdict.textContent = "语境反转逆袭";
          tVerdict.style.color = COLORS.emerald;
          tSub.textContent = "同一 L1 夺冠，英语王牌出局";
        } else {
          tVerdict.textContent = "实力×默契共选";
          tVerdict.style.color = COLORS.amber;
          tSub.textContent = "加性实力与基因背景共同定胜负";
        }
      }

      if (coach) {
        if (st.races === 0) {
          coach.textContent = "战绩已清零。点「单场试划」看一次随机分船有多看运气，或点「跑 60 场」观察长期统计如何剥离噪音！";
        } else if (st.races <= 3) {
          coach.textContent = "只跑了 " + st.races + " 场！你看右侧排行榜：赢船里混进的弱手照样拿着 100% 胜率，输船里的王牌反而是 0%。现在点「跑 60 场随机洗牌选拔」，看大样本怎样还原本色！";
        } else if (st.epi === 0) {
          coach.textContent = "无语言隔阂下，经过 " + st.races + " 场随机洗牌，体能最高的 L1(+10) 与 R1(+9) 稳居榜首，L8/R8(-8) 垫底。现在一键切到「英语占多数」开启上位效应！";
        } else if (st.deCount <= 5) {
          coach.textContent = "注意看金色标牌 L1！体能全池第一（+10），但因全池只有 " + st.deCount + " 人说德语，每次坐进英语艇都破坏默契，掉到第 " + l1Rank + " 名。现在一键点「德语占多数」看他原地逆袭！";
        } else if (st.deCount >= 11) {
          coach.textContent = "同一位 L1 体能分毫未改，仅因基因库切成 " + st.deCount + " 名德语桨手，他立刻飙到第 " + l1Rank + " 名；反倒是英语王牌 R1(+9) 跌到了第 " + r1Rank + " 名！这就是上位效应。";
        } else {
          coach.textContent = "当前英德人数接近（" + st.deCount + " 德 / " + (16 - st.deCount) + " 英），沟通优势不再一边倒，个人体能与同语运气共同左右排位。";
        }
      }

      if (verdict) {
        if (st.races <= 3 && st.races > 0) {
          verdict.textContent = "单场洗牌充满队友运气与噪音，只有跨几十轮重组平均才能筛出真实实力。";
        } else if (st.epi === 0) {
          verdict.textContent = "无上位隔阂时，跨轮洗牌抹平队友运气，个人实力最强的王牌稳居胜率榜首。";
        } else if (st.deCount <= 5) {
          verdict.textContent = "同一位德语王牌落入英语多数池，沟通内耗压倒个人实力，反被选拔淘汰。";
        } else if (st.deCount >= 11) {
          verdict.textContent = "切换至德语多数池后，同一位王牌兼具实力与默契，立刻从垫底逆袭夺冠。";
        } else {
          verdict.textContent = "好基因从不是孤立标签，而是指在当前基因库背景下平均最能带队取胜的桨手。";
        }
      }
    }

    function drawBoat(ctx, xNose, yCenter, crew, label, infoText, isWinner, strokePhase) {
      var hullLen = 148;
      var hullH = 18;
      var xTail = xNose - hullLen;

      // Wake trail behind stern
      ctx.strokeStyle = "rgba(94, 184, 232, 0.22)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(xTail, yCenter - 3);
      ctx.lineTo(xTail - 26, yCenter - 10);
      ctx.moveTo(xTail, yCenter + 3);
      ctx.lineTo(xTail - 26, yCenter + 10);
      ctx.stroke();

      // Oars (4 port on top, 4 starboard on bottom)
      var oarSweep = Math.sin(strokePhase) * 6;
      for (var i = 0; i < 8; i++) {
        var r = crew[i];
        var sx = xTail + 18 + i * 16;
        var dir = r.side === "L" ? -1 : 1;
        ctx.strokeStyle = r.lang === "DE" ? "rgba(242, 179, 73, 0.72)" : "rgba(94, 184, 232, 0.72)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx, yCenter + dir * 7);
        ctx.lineTo(sx - 6 + oarSweep, yCenter + dir * 21);
        ctx.stroke();
      }

      // Sleek pointed shell hull
      ctx.fillStyle = isWinner ? "#21362c" : "#182420";
      ctx.strokeStyle = isWinner ? COLORS.emerald : COLORS.axis;
      ctx.lineWidth = isWinner ? 2 : 1.3;
      ctx.beginPath();
      ctx.moveTo(xNose, yCenter);
      ctx.quadraticCurveTo(xNose - 22, yCenter - hullH / 2, xTail + 24, yCenter - hullH / 2);
      ctx.quadraticCurveTo(xTail + 6, yCenter - hullH / 2 + 2, xTail, yCenter);
      ctx.quadraticCurveTo(xTail + 6, yCenter + hullH / 2 - 2, xTail + 24, yCenter + hullH / 2);
      ctx.quadraticCurveTo(xNose - 22, yCenter + hullH / 2, xNose, yCenter);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 8 rower seats inside hull
      for (var j = 0; j < 8; j++) {
        var rw = crew[j];
        var rx = xTail + 18 + j * 16;
        var col = rw.lang === "DE" ? COLORS.amber : COLORS.sky;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(rx, yCenter, 4.3, 0, Math.PI * 2);
        ctx.fill();
        if (rw.id === "L1" || rw.id === "R1") {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(rx, yCenter, 6.8, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Boat tag & score info
      ctx.fillStyle = isWinner ? COLORS.emerald : COLORS.muted;
      ctx.font = "bold 11.5px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText(label + (isWinner ? "  ★ 胜出" : ""), 22, yCenter - 26);

      ctx.fillStyle = COLORS.text;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(infoText, 22, yCenter + 27);
    }

    function draw() {
      var W = 800, H = 360;
      var ctx = setupHiDPI(cv, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var splitX = 406;

      // ==================== LEFT: River Isis Rowing Lanes ====================
      ctx.fillStyle = "#0e1918";
      roundRectPath(ctx, 12, 30, splitX - 24, 286, 8);
      ctx.fill();
      ctx.strokeStyle = "#1f3330";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = COLORS.muted;
      ctx.font = "600 11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("OXFORD ISIS RIVER · 最新一轮随机组队竞速", 16, 16);

      // Subtle water waves
      ctx.strokeStyle = "rgba(94, 184, 232, 0.08)";
      ctx.lineWidth = 1;
      for (var wy = 56; wy < 306; wy += 24) {
        ctx.beginPath();
        for (var wx = 20; wx < splitX - 20; wx += 28) {
          ctx.moveTo(wx, wy);
          ctx.quadraticCurveTo(wx + 7, wy - 3, wx + 14, wy);
        }
        ctx.stroke();
      }

      // Lane divider
      ctx.strokeStyle = "rgba(142, 163, 152, 0.25)";
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(18, 173);
      ctx.lineTo(splitX - 18, 173);
      ctx.stroke();
      ctx.setLineDash([]);

      // Finish line
      var finishX = splitX - 38;
      ctx.strokeStyle = "rgba(242, 179, 73, 0.5)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(finishX, 36);
      ctx.lineTo(finishX, 310);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.amber;
      ctx.font = "10px monospace";
      ctx.textAlign = "center";
      ctx.fillText("终点", finishX, 45);

      if (st.lastRace) {
        var rA = st.lastRace.A;
        var rB = st.lastRace.B;
        var p = st.animProgress;
        // Ease-out cubic
        var ease = 1 - Math.pow(1 - p, 3);
        var diff = Math.max(-24, Math.min(24, rA.total - rB.total));
        var leadPx = Math.max(8, Math.min(34, Math.abs(diff) * 1.4));

        var noseStart = 192;
        var noseWin = finishX - 2;
        var noseLose = finishX - 2 - leadPx;

        var noseA = noseStart + ease * ((st.lastRace.winner === "A" ? noseWin : noseLose) - noseStart);
        var noseB = noseStart + ease * ((st.lastRace.winner === "B" ? noseWin : noseLose) - noseStart);
        var phase = p * Math.PI * 6;

        var infoA = "体能 " + fmtSigned(rA.skillSum, 0) + "  默契 " + fmtSigned(rA.epiBonus, 0) + "  (德" + rA.nDE + "/英" + rA.nEN + ")";
        var infoB = "体能 " + fmtSigned(rB.skillSum, 0) + "  默契 " + fmtSigned(rB.epiBonus, 0) + "  (德" + rB.nDE + "/英" + rB.nEN + ")";

        drawBoat(ctx, noseA, 108, rA.crew, "A 艇（4左+4右）", infoA, st.lastRace.winner === "A" && p >= 0.95, phase);
        drawBoat(ctx, noseB, 236, rB.crew, "B 艇（4左+4右）", infoB, st.lastRace.winner === "B" && p >= 0.95, phase + 0.7);
      } else {
        ctx.fillStyle = COLORS.muted;
        ctx.font = "12.5px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("点击「跑 60 场随机洗牌选拔」或「单场试划」开赛", splitX / 2, 173);
      }

      // Legend bottom-left
      ctx.font = "11px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.amber;
      ctx.fillText("● 德语(DE)", 18, 338);
      ctx.fillStyle = COLORS.sky;
      ctx.fillText("● 英语(EN)", 96, 338);
      ctx.fillStyle = "#ffffff";
      ctx.fillText("◎ 白圈标出 L1(+10) / R1(+9)", 176, 338);

      // ==================== RIGHT: 16-Rower Sorted Win-Rate Leaderboard ====================
      var lx = splitX + 12, lw = W - lx - 14;
      ctx.fillStyle = COLORS.muted;
      ctx.font = "600 11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("16 人个人累计胜率榜（前 8 名入选）", lx, 16);

      var sorted = getSortedRowers();
      var topY = 30;
      var rowH = 19.8;
      var barStartX = lx + 116;
      var barMaxW = lw - 160;

      for (var i = 0; i < sorted.length; i++) {
        var rw = sorted[i];
        var ry = topY + i * rowH + (i >= 8 ? 10 : 0);
        var rate = rw.trials > 0 ? rw.wins / rw.trials : 0;
        var isStar = rw.id === "L1" || rw.id === "R1";
        var inTop8 = i < 8;

        // Subtle highlight band for L1 (our hero epistasis case)
        if (rw.id === "L1") {
          ctx.fillStyle = "rgba(242, 179, 73, 0.14)";
          roundRectPath(ctx, lx - 2, ry - 1, lw + 4, rowH - 2, 4);
          ctx.fill();
        } else if (rw.id === "R1") {
          ctx.fillStyle = "rgba(94, 184, 232, 0.10)";
          roundRectPath(ctx, lx - 2, ry - 1, lw + 4, rowH - 2, 4);
          ctx.fill();
        }

        // Rank & ID label
        ctx.font = isStar ? "bold 11px monospace" : "10.5px monospace";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = inTop8 ? COLORS.text : COLORS.muted;
        var rankTxt = (i + 1 < 10 ? " " : "") + (i + 1) + ".";
        ctx.fillText(rankTxt, lx + 2, ry + rowH / 2 - 1);

        ctx.fillStyle = rw.lang === "DE" ? COLORS.amber : COLORS.sky;
        var tag = rw.id + (rw.id === "L1" ? "★德" : (rw.id === "R1" ? "◆英" : (rw.lang === "DE" ? " 德" : " 英")));
        ctx.fillText(tag, lx + 26, ry + rowH / 2 - 1);

        ctx.fillStyle = COLORS.muted;
        ctx.font = "10px monospace";
        ctx.fillText(fmtSigned(rw.skill, 0), lx + 82, ry + rowH / 2 - 1);

        // Bar track
        ctx.fillStyle = "#16211d";
        roundRectPath(ctx, barStartX, ry + 3, barMaxW, 11, 3);
        ctx.fill();

        // Bar fill
        var fillW = Math.max(2, rate * barMaxW);
        ctx.fillStyle = rw.id === "L1"
          ? (inTop8 ? COLORS.amber : COLORS.coral)
          : (inTop8 ? COLORS.emerald : "rgba(242, 107, 91, 0.58)");
        roundRectPath(ctx, barStartX, ry + 3, fillW, 11, 3);
        ctx.fill();

        // Percentage readout
        ctx.fillStyle = isStar ? "#ffffff" : COLORS.text;
        ctx.font = isStar ? "bold 10.5px monospace" : "10px monospace";
        ctx.textAlign = "right";
        ctx.fillText(rw.trials > 0 ? Math.round(rate * 100) + "%" : "—", lx + lw - 2, ry + rowH / 2 - 1);
      }

      // Cut line between rank #8 and #9
      var cutY = topY + 8 * rowH + 4;
      ctx.strokeStyle = "rgba(242, 107, 91, 0.65)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(lx, cutY);
      ctx.lineTo(lx + lw, cutY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(lx + lw - 128, cutY - 6, 128, 12);
      ctx.fillStyle = COLORS.coral;
      ctx.font = "bold 9.5px sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText("▲ 入选正式队  /  ▼ 淘汰区", lx + lw - 2, cutY);
    }

    function applyPreset(name, animate, markTried) {
      var cfg = PRESETS[name];
      if (!cfg) return;
      st.deCount = cfg.deCount;
      st.epi = cfg.epi;
      if (sDe) sDe.value = cfg.deCount;
      if (sEpi) sEpi.value = cfg.epi;
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-2b-preset") === name);
      }
      buildRowers();
      runBatch(cfg.runs, animate, markTried);
    }

    if (sDe) {
      sDe.addEventListener("input", function () {
        st.deCount = parseInt(sDe.value, 10);
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        buildRowers();
        runBatch(60, false, true);
      });
    }
    if (sEpi) {
      sEpi.addEventListener("input", function () {
        st.epi = parseInt(sEpi.value, 10);
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        buildRowers();
        runBatch(60, false, true);
      });
    }
    if (btn60) {
      btn60.addEventListener("click", function () {
        runBatch(60, true, true);
      });
    }
    if (btn1) {
      btn1.addEventListener("click", function () {
        runBatch(1, true, true);
      });
    }
    if (btnReset) {
      btnReset.addEventListener("click", function () {
        buildRowers();
        updateTelemetry();
        draw();
      });
    }
    for (var b = 0; b < presetBtns.length; b++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-2b-preset"), true, true);
        });
      })(presetBtns[b]);
    }

    window.addEventListener("resize", draw);
    applyPreset("skill", false, false);

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     LAB 2C: Medawar Aging & Selection Shadow Lab
     ======================================================================== */
  var lab2c = (function () {
    var cv = document.getElementById("cv-2c");
    if (!cv) return null;

    var sOnset = document.getElementById("s2c-onset");
    var sMort = document.getElementById("s2c-mort");
    var oOnset = document.getElementById("o2c-onset");
    var oMort = document.getElementById("o2c-mort");

    var btnPlay = document.getElementById("btn-2c-play");
    var btnReset = document.getElementById("btn-2c-reset");
    var presetBtns = document.querySelectorAll("[data-2c-preset]");

    var tSurv = document.getElementById("t2c-surv");
    var tSel = document.getElementById("t2c-sel");
    var tQ60 = document.getElementById("t2c-q60");
    var tEq = document.getElementById("t2c-eq");
    var tVerdict = document.getElementById("t2c-verdict");
    var tZone = document.getElementById("t2c-zone");
    var coach = document.getElementById("coach-2c");
    var verdict = document.getElementById("verdict-2c");

    var MAX_AGE = 90;
    var GENS = 60;
    var Q0 = 0.15;
    var MU_MUT = 0.002; // Recurrent mutation inflow per generation

    var PRESETS = {
      young:    { onset: 15, mort: 2.0 },
      mid:      { onset: 42, mort: 2.0 },
      old:      { onset: 68, mort: 2.0 },
      predator: { onset: 42, mort: 7.0 }
    };

    var st = {
      onset: 42,
      mort: 2.0,
      animGen: GENS,
      rafId: null,
      animStart: 0
    };

    function fertilityAt(age) {
      if (age < 12) return 0;
      var u = age - 12;
      return Math.pow(u, 1.4) * Math.exp(-u / 9);
    }

    function computeDemographic(mortPct) {
      var mu = mortPct / 100;
      var l = [];
      var lm = [];
      var totalR0 = 0;
      var maxLM = 0;
      for (var a = 0; a <= MAX_AGE; a++) {
        var la = Math.exp(-mu * a);
        var val = la * fertilityAt(a);
        l.push(la);
        lm.push(val);
        totalR0 += val;
        if (val > maxLM) maxLM = val;
      }
      if (totalR0 <= 0) totalR0 = 1;
      // Selection force s(a) = remaining share of expected lifetime reproduction at or after age a
      var s = [];
      var cum = 0;
      for (var k = MAX_AGE; k >= 0; k--) {
        cum += lm[k];
        s[k] = cum / totalR0;
      }
      return { l: l, lm: lm, s: s, maxLM: maxLM || 1 };
    }

    function simulateAllele(selCoeff) {
      var q = Q0;
      var arr = [q];
      for (var g = 1; g <= GENS; g++) {
        var denom = 1 - selCoeff * q;
        if (denom < 0.001) denom = 0.001;
        var qAfterSel = (q * (1 - selCoeff)) / denom;
        q = qAfterSel + MU_MUT * (1 - qAfterSel);
        if (q > 1) q = 1;
        if (q < 0) q = 0;
        arr.push(q);
      }
      return arr;
    }

    function updateTelemetry(demo, traj) {
      var a = st.onset;
      var la = demo.l[a];
      var sa = demo.s[a];
      var q60 = traj[GENS];

      if (oOnset) oOnset.textContent = a + " 岁";
      if (oMort) oMort.textContent = st.mort.toFixed(1) + "% / 年";

      if (tSurv) tSurv.textContent = (la * 100).toFixed(1) + "%";
      if (tSel) {
        tSel.textContent = (sa * 100).toFixed(1) + "%";
        tSel.style.color = sa >= 0.4 ? COLORS.emerald : (sa <= 0.04 ? COLORS.coral : COLORS.amber);
      }
      if (tQ60) {
        tQ60.textContent = (q60 * 100).toFixed(1) + "%";
        tQ60.style.color = q60 >= 0.12 ? COLORS.coral : (q60 <= 0.01 ? COLORS.emerald : COLORS.amber);
      }
      if (tEq) {
        var eqEst = sa > 0.0001 ? Math.min(1, MU_MUT / sa) : 1;
        tEq.textContent = "长期理论平衡 ≈ " + (eqEst * 100).toFixed(1) + "%";
      }

      if (tVerdict && tZone) {
        if (sa >= 0.6) {
          tVerdict.textContent = "迅速清除";
          tVerdict.style.color = COLORS.emerald;
          tZone.textContent = "位于强自然选择清扫区";
        } else if (sa <= 0.03) {
          tVerdict.textContent = "躲入阴影并堆积";
          tVerdict.style.color = COLORS.coral;
          tZone.textContent = "几乎免疫选择，演化成衰老病灶";
        } else if (st.mort >= 5.0 && a >= 30) {
          tVerdict.textContent = "阴影前移 · 早衰";
          tVerdict.style.color = COLORS.coral;
          tZone.textContent = "高天敌让中年突变逃脱清扫";
        } else {
          tVerdict.textContent = "缓慢压制";
          tVerdict.style.color = COLORS.amber;
          tZone.textContent = "处于选择衰减坡道";
        }
      }

      if (coach) {
        if (sa >= 0.6) {
          coach.textContent = "发病年龄仅 " + a + " 岁，携带者尚有 " + (sa * 100).toFixed(1) + "% 的繁殖潜力未兑现就被击杀！右侧曲线在 3 代内直接砸向 0%，青春期致死基因毫无容身之地。";
        } else if (sa <= 0.03) {
          coach.textContent = "发病推迟到 " + a + " 岁后，剩余繁殖权重暴跌至仅 " + (sa * 100).toFixed(1) + "%！右侧频率不但没下降，反在微突变下攀升到 " + (q60 * 100).toFixed(1) + "%——衰老正是这样在阴影里堆积出来的。";
        } else if (st.mort >= 5.0) {
          coach.textContent = "外源死亡率拉高到 " + st.mort.toFixed(1) + "%/年：仅 " + (la * 100).toFixed(1) + "% 个体能活到 " + a + " 岁，选择力度缩水至 " + (sa * 100).toFixed(1) + "%，右侧中年致病基因顽强留存 " + (q60 * 100).toFixed(1) + "%！";
        } else {
          coach.textContent = a + " 岁处于选择衰减坡道（剩余选择力度 " + (sa * 100).toFixed(1) + "%），60 代缓慢压低至 " + (q60 * 100).toFixed(1) + "%。试试把「外源死亡率」拉到 7%，看选择阴影怎么前移吞噬中年！";
        }
      }

      if (verdict) {
        if (sa >= 0.6) {
          verdict.textContent = "繁殖前发作的致死突变断绝后代，自然选择会在几代之内将其彻底清扫出局。";
        } else if (sa <= 0.03) {
          verdict.textContent = "晚年致死基因藏在选择阴影深处，清扫力度趋近于零，随微突变逐代堆积。";
        } else if (st.mort >= 5.0) {
          verdict.textContent = "外源死亡率飙升把选择阴影拉向中年，天敌越多的环境越容易演化出早衰。";
        } else {
          verdict.textContent = "中年致病突变仍有部分剩余繁殖权重，选择只能缓慢压制而难以瞬间清空。";
        }
      }
    }

    function draw() {
      var W = 800, H = 330;
      var ctx = setupHiDPI(cv, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var demo = computeDemographic(st.mort);
      var baseDemo = computeDemographic(2.0);
      var sa = demo.s[st.onset];
      var traj = simulateAllele(sa);

      updateTelemetry(demo, traj);

      // ==================== LEFT PANEL: Survival & Selection Shadow ====================
      var lp = { l: 48, r: 414, t: 36, b: H - 42 };
      var lw = lp.r - lp.l, lh = lp.b - lp.t;
      function lx(age) { return lp.l + (age / MAX_AGE) * lw; }
      function ly(v) { return lp.b - v * lh; }

      ctx.fillStyle = COLORS.muted;
      ctx.font = "600 11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("年龄存活 l(a) 与自然选择力度 s(a)", lp.l, 16);

      // Shade Selection Shadow region where s(a) < 0.05
      var shadowStartAge = MAX_AGE;
      for (var saIdx = 0; saIdx <= MAX_AGE; saIdx++) {
        if (demo.s[saIdx] < 0.05) { shadowStartAge = saIdx; break; }
      }
      if (shadowStartAge < MAX_AGE) {
        var sx0 = lx(shadowStartAge);
        var shadowW = lp.r - sx0;
        ctx.fillStyle = "rgba(242, 107, 91, 0.10)";
        ctx.fillRect(sx0, lp.t, shadowW, lh);
        ctx.fillStyle = "rgba(242, 107, 91, 0.82)";
        ctx.font = "bold 10.5px sans-serif";
        ctx.textBaseline = "top";
        if (shadowW >= 66) {
          ctx.textAlign = "center";
          ctx.fillText("选择阴影区", (sx0 + lp.r) / 2, lp.t + 6);
        } else {
          ctx.textAlign = "right";
          ctx.fillText("选择阴影区", lp.r - 4, lp.t + 6);
        }
      }

      // Grid lines
      ctx.font = "10px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (var yi = 0; yi <= 4; yi++) {
        var yv = yi / 4;
        var py = ly(yv);
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(lp.l, py); ctx.lineTo(lp.r, py); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.fillText((yv * 100) + "%", lp.l - 6, py);
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (var ag = 0; ag <= MAX_AGE; ag += 15) {
        var ax = lx(ag);
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath(); ctx.moveTo(ax, lp.t); ctx.lineTo(ax, lp.b); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.fillText(ag + "岁", ax, lp.b + 7);
      }

      // Realized fertility hump l(a)*m(a)
      ctx.fillStyle = "rgba(242, 179, 73, 0.18)";
      ctx.beginPath();
      ctx.moveTo(lx(0), lp.b);
      for (var af = 0; af <= MAX_AGE; af++) {
        ctx.lineTo(lx(af), ly((demo.lm[af] / demo.maxLM) * 0.48));
      }
      ctx.lineTo(lx(MAX_AGE), lp.b);
      ctx.closePath();
      ctx.fill();

      // Baseline μ=2% selection curve if user raised mortality
      if (Math.abs(st.mort - 2.0) >= 0.5) {
        ctx.strokeStyle = "rgba(82, 209, 160, 0.30)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        for (var ab = 0; ab <= MAX_AGE; ab++) {
          var bx = lx(ab), by = ly(baseDemo.s[ab]);
          if (ab === 0) ctx.moveTo(bx, by); else ctx.lineTo(bx, by);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Extrinsic survival curve l(a)
      ctx.strokeStyle = COLORS.sky;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (var al = 0; al <= MAX_AGE; al++) {
        var x1 = lx(al), y1 = ly(demo.l[al]);
        if (al === 0) ctx.moveTo(x1, y1); else ctx.lineTo(x1, y1);
      }
      ctx.stroke();

      // Selection force curve s(a)
      ctx.strokeStyle = COLORS.emerald;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (var as = 0; as <= MAX_AGE; as++) {
        var x2 = lx(as), y2 = ly(demo.s[as]);
        if (as === 0) ctx.moveTo(x2, y2); else ctx.lineTo(x2, y2);
      }
      ctx.stroke();

      // Left axes frame
      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(lp.l, lp.t, lw, lh);

      // Vertical probe at onset age
      var ox = lx(st.onset);
      ctx.strokeStyle = COLORS.coral;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(ox, lp.t);
      ctx.lineTo(ox, lp.b);
      ctx.stroke();
      ctx.setLineDash([]);

      // Probe dots on l(a) and s(a)
      ctx.fillStyle = COLORS.sky;
      ctx.beginPath(); ctx.arc(ox, ly(demo.l[st.onset]), 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = COLORS.emerald;
      ctx.beginPath(); ctx.arc(ox, ly(demo.s[st.onset]), 5.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = COLORS.coral;
      ctx.font = "bold 11px monospace";
      ctx.textAlign = st.onset > 64 ? "right" : "left";
      ctx.textBaseline = "bottom";
      ctx.fillText("发病 " + st.onset + "岁", st.onset > 64 ? ox - 6 : ox + 6, lp.t - 3);

      // Left legend
      ctx.font = "10.5px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.emerald;
      ctx.fillText("━ 选择力度 s(a)", lp.l, H - 12);
      ctx.fillStyle = COLORS.sky;
      ctx.fillText("━ 存活率 l(a)", lp.l + 104, H - 12);
      ctx.fillStyle = COLORS.amber;
      ctx.fillText("■ 繁殖高峰", lp.l + 196, H - 12);

      // ==================== RIGHT PANEL: 60-Gen Allele Frequency ====================
      var rp = { l: 468, r: W - 20, t: 36, b: H - 42 };
      var rw = rp.r - rp.l, rh = rp.b - rp.t;

      ctx.fillStyle = COLORS.muted;
      ctx.font = "600 11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("致死突变基因频率 60 代演化轨迹 q(t)", rp.l, 16);

      // Dynamic clean Y-max (at least 0.30)
      var refOld = simulateAllele(baseDemo.s[68]);
      var refYoung = simulateAllele(baseDemo.s[15]);
      var peakQ = 0.25;
      for (var pq = 0; pq <= GENS; pq++) {
        if (traj[pq] > peakQ) peakQ = traj[pq];
        if (refOld[pq] > peakQ) peakQ = refOld[pq];
      }
      var yMax = Math.ceil((peakQ * 1.15) * 10) / 10;
      if (yMax < 0.30) yMax = 0.30;
      if (yMax > 1.0) yMax = 1.0;

      function rx(g) { return rp.l + (g / GENS) * rw; }
      function ry(q) { return rp.b - (Math.min(yMax, q) / yMax) * rh; }

      // Grid
      ctx.font = "10px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (var ryi = 0; ryi <= 4; ryi++) {
        var qv = (ryi / 4) * yMax;
        var qy = ry(qv);
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(rp.l, qy); ctx.lineTo(rp.r, qy); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.fillText(Math.round(qv * 100) + "%", rp.l - 6, qy);
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (var rg = 0; rg <= GENS; rg += 15) {
        var gx2 = rx(rg);
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath(); ctx.moveTo(gx2, rp.t); ctx.lineTo(gx2, rp.b); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.fillText("第" + rg + "代", gx2, rp.b + 7);
      }

      // Initial q0 = 15% reference line
      ctx.strokeStyle = "rgba(242, 179, 73, 0.32)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(rp.l, ry(Q0));
      ctx.lineTo(rp.r, ry(Q0));
      ctx.stroke();
      ctx.setLineDash([]);

      // Reference faint curves: 68岁 (old) & 15岁 (young)
      ctx.strokeStyle = "rgba(242, 107, 91, 0.30)";
      ctx.lineWidth = 1.3;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      for (var o1 = 0; o1 <= GENS; o1++) {
        if (o1 === 0) ctx.moveTo(rx(o1), ry(refOld[o1])); else ctx.lineTo(rx(o1), ry(refOld[o1]));
      }
      ctx.stroke();

      ctx.strokeStyle = "rgba(82, 209, 160, 0.30)";
      ctx.beginPath();
      for (var y0 = 0; y0 <= GENS; y0++) {
        if (y0 === 0) ctx.moveTo(rx(y0), ry(refYoung[y0])); else ctx.lineTo(rx(y0), ry(refYoung[y0]));
      }
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "rgba(242, 107, 91, 0.68)";
      ctx.font = "10px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText("参考：68岁晚发", rp.r - 4, ry(refOld[GENS]) - 3);

      // Active trajectory up to animGen
      var maxIdx = Math.max(0, Math.min(GENS, Math.round(st.animGen)));
      var lineCol = traj[GENS] >= 0.12 ? COLORS.coral : (traj[GENS] <= 0.01 ? COLORS.emerald : COLORS.amber);

      ctx.fillStyle = traj[GENS] >= 0.12 ? "rgba(242, 107, 91, 0.14)" : (traj[GENS] <= 0.01 ? "rgba(82, 209, 160, 0.14)" : "rgba(242, 179, 73, 0.14)");
      ctx.beginPath();
      ctx.moveTo(rx(0), rp.b);
      for (var gi = 0; gi <= maxIdx; gi++) {
        ctx.lineTo(rx(gi), ry(traj[gi]));
      }
      ctx.lineTo(rx(maxIdx), rp.b);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (var gj = 0; gj <= maxIdx; gj++) {
        if (gj === 0) ctx.moveTo(rx(gj), ry(traj[gj])); else ctx.lineTo(rx(gj), ry(traj[gj]));
      }
      ctx.stroke();

      // Head dot
      var hx2 = rx(maxIdx), hy2 = ry(traj[maxIdx]);
      ctx.fillStyle = COLORS.bg;
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(hx2, hy2, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Right axes frame
      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(rp.l, rp.t, rw, rh);

      // Right bottom note
      ctx.fillStyle = COLORS.muted;
      ctx.font = "10.5px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("虚线基准：初始 15% · 每代自发微突变 +0.2%", rp.l, H - 12);
    }

    function playReplay(markTried) {
      if (st.rafId) cancelAnimationFrame(st.rafId);
      st.animGen = 0;
      st.animStart = performance.now();
      var step = function (ts) {
        var elapsed = ts - st.animStart;
        st.animGen = Math.min(GENS, (elapsed / 950) * GENS);
        draw();
        if (st.animGen < GENS) {
          st.rafId = requestAnimationFrame(step);
        } else {
          st.rafId = null;
        }
      };
      st.rafId = requestAnimationFrame(step);
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-2c");
    }

    function applyPreset(name, replay, markTried) {
      var cfg = PRESETS[name];
      if (!cfg) return;
      st.onset = cfg.onset;
      st.mort = cfg.mort;
      if (sOnset) sOnset.value = cfg.onset;
      if (sMort) sMort.value = cfg.mort;
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-2c-preset") === name);
      }
      if (replay) {
        playReplay(markTried);
      } else {
        st.animGen = GENS;
        draw();
        if (markTried && window.Unboring) window.Unboring.markLabTried("lab-2c");
      }
    }

    if (sOnset) {
      sOnset.addEventListener("input", function () {
        st.onset = parseInt(sOnset.value, 10);
        st.animGen = GENS;
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        draw();
        if (window.Unboring) window.Unboring.markLabTried("lab-2c");
      });
    }
    if (sMort) {
      sMort.addEventListener("input", function () {
        st.mort = parseFloat(sMort.value);
        st.animGen = GENS;
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        draw();
        if (window.Unboring) window.Unboring.markLabTried("lab-2c");
      });
    }
    if (btnPlay) {
      btnPlay.addEventListener("click", function () { playReplay(true); });
    }
    if (btnReset) {
      btnReset.addEventListener("click", function () {
        if (st.rafId) { cancelAnimationFrame(st.rafId); st.rafId = null; }
        st.animGen = GENS;
        draw();
      });
    }
    for (var b = 0; b < presetBtns.length; b++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-2c-preset"), true, true);
        });
      })(presetBtns[b]);
    }

    window.addEventListener("resize", draw);
    applyPreset("mid", false, false);

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     Bridge: Quiz Jump-to-Simulation Verification Events
     ======================================================================== */
  window.addEventListener("unboring:load-sim", function (e) {
    var d = (e && e.detail) || {};
    if (d.labId === "lab-2a" && lab2a && d.preset) {
      lab2a.applyPreset(d.preset, true, true);
    } else if (d.labId === "lab-2b" && lab2b && d.preset) {
      lab2b.applyPreset(d.preset, true, true);
    } else if (d.labId === "lab-2c" && lab2c && d.preset) {
      lab2c.applyPreset(d.preset, true, true);
    }
  });
})();
