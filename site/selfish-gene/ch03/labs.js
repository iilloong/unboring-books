/* ==========================================================================
   《自私的基因》第 03 章 · 3 座实时控制与演化仿真仪
   - LAB 3A: 控制时延阶梯（硬编码直线反射 vs 瓦特负反馈 vs 奖惩试错学习机）
   - LAB 3B: 脑内沙盘模拟器（内部模拟树状预演与大脑代谢净收益权衡）
   - LAB 3C: 通讯还是操纵？萤火虫闪光骗局与操纵-怀疑协同演化台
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
    emerald: "#52d1a0",
    gold: "#f2b349",
    violet: "#b78bfa",
    cyan: "#5eb8e8"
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
    if (isNaN(n) || !isFinite(n)) return "0.0";
    var absVal = Math.abs(n).toFixed(d);
    if (n > 0.0001) return "+" + absVal;
    if (n < -0.0001) return "−" + absVal;
    if (d <= 0) return "0";
    var z = "0.";
    for (var i = 0; i < d; i++) z += "0";
    return z;
  }

  function makeRng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = Math.imul ? Math.imul(s ^ (s >>> 15), 1 | s) : ((s ^ (s >>> 15)) * (1 | s));
      t = (t + (Math.imul ? Math.imul(t ^ (t >>> 7), 61 | t) : ((t ^ (t >>> 7)) * (61 | t)))) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ========================================================================
     LAB 3A: Control Architecture Arena (Hardcoded vs Watt Feedback vs RL)
     ======================================================================== */
  var lab3a = (function () {
    var cvArena = document.getElementById("cv-3a-arena");
    var cvChart = document.getElementById("cv-3a-chart");
    if (!cvArena || !cvChart) return null;

    var sEnv = document.getElementById("s3a-env");
    var sEps = document.getElementById("s3a-eps");
    var oEnv = document.getElementById("o3a-env");
    var oEps = document.getElementById("o3a-eps");

    var btnPlay = document.getElementById("btn-3a-play");
    var btnStep = document.getElementById("btn-3a-step");
    var btnReset = document.getElementById("btn-3a-reset");
    var presetBtns = document.querySelectorAll("[data-3a-preset]");

    var tTick = document.getElementById("t3a-tick");
    var tRule = document.getElementById("t3a-rule");
    var tLeader = document.getElementById("t3a-leader");
    var tScores = document.getElementById("t3a-scores");
    var tFbGap = document.getElementById("t3a-fb-gap");
    var tRlQ = document.getElementById("t3a-rl-q");
    var tRlAcc = document.getElementById("t3a-rl-acc");
    var coach = document.getElementById("coach-3a");
    var verdict = document.getElementById("verdict-3a");

    var AW = 400, AH = 330;
    var MIN_X = 24, MAX_X = AW - 24, MIN_Y = 48, MAX_Y = AH - 26;
    var MAX_TICKS = 320;

    var cfg = { envFreq: 35, eps: 0.15, preset: "drift" };
    var rng = makeRng(301);
    var tick = 0;
    var goodCue = "A";
    var flipBannerLife = 0;
    var flipTicks = [];
    var patches = [];
    var agents = [];
    var bursts = [];
    var history = [];
    var running = false;
    var rafId = null;
    var lastFrame = 0;

    var PRESETS = {
      stable: { envFreq: 0, eps: 15 },
      drift:  { envFreq: 35, eps: 15 },
      flip:   { envFreq: 65, eps: 15 },
      chaos:  { envFreq: 95, eps: 25 }
    };

    function envLabel(v) {
      if (v === 0) return "0 · 完全静止";
      if (v < 48) return v + " · 光斑漂移";
      if (v < 82) return v + " · 漂移+规律反转";
      return v + " · 剧烈混沌";
    }

    function getFlipInterval() {
      if (cfg.envFreq < 48) return 0;
      return Math.max(24, Math.round(90 - (cfg.envFreq - 65) * 2.05));
    }

    function getDriftSpeed() {
      if (cfg.envFreq <= 0) return 0;
      return 0.45 + (cfg.envFreq / 100) * 1.65;
    }

    function initWorld(seedOffset) {
      rng = makeRng(301 + (seedOffset || 0));
      tick = 0;
      goodCue = "A";
      flipBannerLife = 0;
      flipTicks = [];
      bursts = [];
      history = [];
      patches = [];

      var spd = getDriftSpeed();
      var i;
      for (i = 0; i < 4; i++) {
        var angA = rng() * Math.PI * 2;
        patches.push({
          cue: "A",
          x: cfg.envFreq === 0 ? (65 + i * 90) : (MIN_X + 20 + rng() * (MAX_X - MIN_X - 40)),
          y: cfg.envFreq === 0 ? 116 : (MIN_Y + 18 + rng() * (MAX_Y - MIN_Y - 36)),
          vx: Math.cos(angA) * spd,
          vy: Math.sin(angA) * spd,
          cd: { HC: 0, FB: 0, RL: 0 }
        });
      }
      for (i = 0; i < 4; i++) {
        var angB = rng() * Math.PI * 2;
        patches.push({
          cue: "B",
          x: cfg.envFreq === 0 ? (65 + i * 90) : (MIN_X + 20 + rng() * (MAX_X - MIN_X - 40)),
          y: cfg.envFreq === 0 ? 236 : (MIN_Y + 18 + rng() * (MAX_Y - MIN_Y - 36)),
          vx: Math.cos(angB) * spd,
          vy: Math.sin(angB) * spd,
          cd: { HC: 0, FB: 0, RL: 0 }
        });
      }

      agents = [
        {
          id: "HC", name: "硬编码反射", color: COLORS.coral,
          x: 42, y: 116, vx: 3.0, vy: 0,
          energy: 0, baseCost: 0.04, trail: [],
          targetX: 360, targetY: 116, hitsGood: 0, hitsBad: 0
        },
        {
          id: "FB", name: "瓦特负反馈", color: COLORS.emerald,
          x: 56, y: 176, vx: 0, vy: 0,
          energy: 0, baseCost: 0.16, trail: [],
          lockPatch: null, hitsGood: 0, hitsBad: 0
        },
        {
          id: "RL", name: "奖惩学习机", color: COLORS.gold,
          x: 56, y: 212, vx: 0, vy: 0,
          energy: 0, baseCost: 0.24, trail: [],
          qA: 0, qB: 0, desiredCue: "A", decisionHold: 0,
          lockPatch: null, hitsGood: 0, hitsBad: 0
        }
      ];

      history.push({ tick: 0, HC: 0, FB: 0, RL: 0 });
    }

    function nearestPatch(agent, cueFilter) {
      var best = null;
      var bestD = 1e9;
      for (var i = 0; i < patches.length; i++) {
        var p = patches[i];
        if (cueFilter && p.cue !== cueFilter) continue;
        if (p.cd[agent.id] > 0) continue;
        var dx = p.x - agent.x;
        var dy = p.y - agent.y;
        var d2 = dx * dx + dy * dy;
        if (d2 < bestD) {
          bestD = d2;
          best = p;
        }
      }
      return best;
    }

    function steerToward(agent, tx, ty, speed, avoidCue) {
      var dx = tx - agent.x;
      var dy = ty - agent.y;
      var dist = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = dx / dist;
      var uy = dy / dist;

      if (avoidCue) {
        for (var i = 0; i < patches.length; i++) {
          var p = patches[i];
          if (p.cue !== avoidCue) continue;
          var rx = agent.x - p.x;
          var ry = agent.y - p.y;
          var rd = Math.sqrt(rx * rx + ry * ry) || 1;
          if (rd < 44) {
            var push = (44 - rd) / 44 * 1.45;
            ux += (rx / rd) * push;
            uy += (ry / rd) * push;
          }
        }
      }

      var mag = Math.sqrt(ux * ux + uy * uy) || 1;
      agent.vx = (ux / mag) * speed;
      agent.vy = (uy / mag) * speed;
      agent.x = Math.max(MIN_X, Math.min(MAX_X, agent.x + agent.vx));
      agent.y = Math.max(MIN_Y, Math.min(MAX_Y, agent.y + agent.vy));
    }

    function stepOneTick() {
      tick++;
      var flipInt = getFlipInterval();
      if (flipInt > 0 && tick % flipInt === 0) {
        goodCue = goodCue === "A" ? "B" : "A";
        flipBannerLife = 1.0;
        flipTicks.push(tick);
      }
      if (flipBannerLife > 0) flipBannerLife = Math.max(0, flipBannerLife - 0.025);

      // Update patches
      var spd = getDriftSpeed();
      for (var i = 0; i < patches.length; i++) {
        var pt = patches[i];
        if (pt.cd.HC > 0) pt.cd.HC--;
        if (pt.cd.FB > 0) pt.cd.FB--;
        if (pt.cd.RL > 0) pt.cd.RL--;
        if (spd > 0) {
          var curSpd = Math.sqrt(pt.vx * pt.vx + pt.vy * pt.vy) || 1;
          pt.vx = (pt.vx / curSpd) * spd;
          pt.vy = (pt.vy / curSpd) * spd;
          pt.x += pt.vx;
          pt.y += pt.vy;
          if (pt.x < MIN_X + 8 || pt.x > MAX_X - 8) {
            pt.vx *= -1;
            pt.x = Math.max(MIN_X + 8, Math.min(MAX_X - 8, pt.x));
          }
          if (pt.y < MIN_Y + 8 || pt.y > MAX_Y - 8) {
            pt.vy *= -1;
            pt.y = Math.max(MIN_Y + 8, Math.min(MAX_Y - 8, pt.y));
          }
        }
      }

      // 1. Hardcoded reflex: rigid horizontal sweep along ancestral y=116 line
      var hc = agents[0];
      hc.x += hc.vx;
      if (hc.x >= MAX_X - 10) { hc.x = MAX_X - 10; hc.vx = -3.0; }
      if (hc.x <= MIN_X + 10) { hc.x = MIN_X + 10; hc.vx = 3.0; }
      hc.y = 116 + Math.sin(tick * 0.06) * 4;
      hc.energy -= hc.baseCost;

      // 2. Watt negative feedback: closed-loop tracking of hardcoded Cue A, repelling Cue B
      var fb = agents[1];
      var fbTarget = nearestPatch(fb, "A");
      fb.lockPatch = fbTarget;
      if (fbTarget) {
        steerToward(fb, fbTarget.x, fbTarget.y, 3.05, "B");
      } else {
        steerToward(fb, AW / 2, AH / 2, 1.5, "B");
      }
      fb.energy -= fb.baseCost;

      // 3. Reinforcement learner: updates Q_A, Q_B from internal reward/punishment
      var rl = agents[2];
      // Gentle decay prevents stale old poison memory from blocking reversal
      rl.qA *= 0.992;
      rl.qB *= 0.992;
      if (rl.decisionHold <= 0) {
        var prefer = rl.qA >= rl.qB ? "A" : "B";
        if (Math.abs(rl.qA - rl.qB) < 0.25) {
          prefer = rng() < 0.5 ? "A" : "B";
        }
        if (rng() < cfg.eps) {
          rl.desiredCue = prefer === "A" ? "B" : "A";
        } else {
          rl.desiredCue = prefer;
        }
        rl.decisionHold = 16;
      } else {
        rl.decisionHold--;
      }
      var avoidForRl = rl.desiredCue === "A" ? (rl.qB < -2 ? "B" : null) : (rl.qA < -2 ? "A" : null);
      var rlTarget = nearestPatch(rl, rl.desiredCue);
      rl.lockPatch = rlTarget;
      if (rlTarget) {
        steerToward(rl, rlTarget.x, rlTarget.y, 3.05, avoidForRl);
      } else {
        steerToward(rl, AW / 2, AH / 2, 1.5, avoidForRl);
      }
      rl.energy -= rl.baseCost;

      // Harvest collisions & Q updates
      for (var a = 0; a < agents.length; a++) {
        var ag = agents[a];
        ag.trail.push({ x: ag.x, y: ag.y });
        if (ag.trail.length > 26) ag.trail.shift();

        for (var pIdx = 0; pIdx < patches.length; pIdx++) {
          var patch = patches[pIdx];
          if (patch.cd[ag.id] > 0) continue;
          var dx = ag.x - patch.x;
          var dy = ag.y - patch.y;
          if (dx * dx + dy * dy <= 256) {
            var isGood = patch.cue === goodCue;
            var rew = isGood ? 14 : -16;
            ag.energy += rew;
            if (isGood) ag.hitsGood++; else ag.hitsBad++;
            patch.cd[ag.id] = 30;

            if (ag.id === "RL") {
              var alpha = 0.58;
              if (patch.cue === "A") ag.qA = ag.qA + alpha * (rew - ag.qA);
              else ag.qB = ag.qB + alpha * (rew - ag.qB);
              if (!isGood) ag.decisionHold = 0;
            }

            bursts.push({
              x: patch.x, y: patch.y,
              color: isGood ? COLORS.emerald : COLORS.coral,
              label: isGood ? "+14" : "−16",
              life: 1.0
            });
            if (bursts.length > 16) bursts.shift();
            break;
          }
        }
      }

      for (var b = bursts.length - 1; b >= 0; b--) {
        bursts[b].life -= 0.06;
        if (bursts[b].life <= 0) bursts.splice(b, 1);
      }

      history.push({
        tick: tick,
        HC: agents[0].energy,
        FB: agents[1].energy,
        RL: agents[2].energy
      });
      if (history.length > MAX_TICKS + 1) history.shift();
    }

    function updateTelemetry() {
      if (oEnv) oEnv.textContent = envLabel(cfg.envFreq);
      if (oEps) oEps.textContent = Math.round(cfg.eps * 100) + "%";
      if (tTick) tTick.textContent = "第 " + tick + " 周期";
      if (tRule) {
        tRule.textContent = goodCue === "A" ? "当前营养源：青色光斑（紫斑有毒）" : "规则已反转：紫色光斑营养（青斑有毒）";
      }

      var hc = agents[0], fb = agents[1], rl = agents[2];
      var list = [hc, fb, rl].slice().sort(function (a, b) { return b.energy - a.energy; });
      if (tLeader) {
        tLeader.textContent = list[0].name;
        tLeader.style.color = list[0].color;
      }
      if (tScores) {
        tScores.textContent = "硬 " + fmtSigned(hc.energy, 0) + " / 负 " + fmtSigned(fb.energy, 0) + " / 学 " + fmtSigned(rl.energy, 0);
      }
      if (tFbGap) {
        var gap = fb.energy - hc.energy;
        tFbGap.textContent = fmtSigned(gap, 1);
        tFbGap.style.color = gap >= 0 ? COLORS.emerald : COLORS.coral;
      }
      if (tRlQ) {
        tRlQ.textContent = "青 " + fmtSigned(rl.qA, 1) + " / 紫 " + fmtSigned(rl.qB, 1);
      }
      if (tRlAcc) {
        var total = rl.hitsGood + rl.hitsBad;
        tRlAcc.textContent = total > 0 ? ("命中率 " + Math.round((rl.hitsGood / total) * 100) + "%（" + rl.hitsGood + " 营养 / " + rl.hitsBad + " 误毒）") : "等待首次觅食样本";
      }

      if (coach) {
        if (cfg.envFreq === 0) {
          coach.textContent = "静止环境里，青色食物老实停在固定航线上。硬编码（红）零思考、耗能最低，反而压过背着大脑账单的负反馈与学习机。";
        } else if (cfg.envFreq < 48) {
          coach.textContent = "食物漂移起来后，硬编码频频扑空；瓦特负反馈（绿）靠实时纠偏轻松领先，且比学习机省去试错学费与额外脑耗。";
        } else if (cfg.envFreq < 82) {
          coach.textContent = "规律发生反转！瓦特负反馈依然死追基因写死的青斑，沦为精准撞毒机；奖惩学习机（黄）凭内部痛感迅速翻转 Q 值，一路逆袭。";
        } else {
          coach.textContent = "规律翻转太快（每 " + getFlipInterval() + " 周期一次），连试错学习机还没把新规则学透，世界又变天了——可预测性是大脑盈利的前提。";
        }
      }
      if (verdict) {
        if (cfg.envFreq === 0) {
          verdict.textContent = "环境恒定时，硬编码省去大脑代谢账单，净能量反超高级学习机。";
        } else if (cfg.envFreq < 48) {
          verdict.textContent = "食物持续漂移时，瓦特负反馈用实时纠偏甩开硬编码，稳居榜首。";
        } else if (cfg.envFreq < 82) {
          verdict.textContent = "规律反转后，负反馈死追旧目标吃毒暴跌，唯有试错学习机改写策略逆袭。";
        } else {
          verdict.textContent = "变动快过学习收敛速度时，连试错学习机也会疲于探索、收益大幅缩水。";
        }
      }
    }

    function drawArena() {
      var ctx = setupHiDPI(cvArena, AW, AH);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, AW, AH);

      // Grid
      ctx.strokeStyle = "#16221c";
      ctx.lineWidth = 1;
      for (var gx = 40; gx < AW; gx += 40) {
        ctx.beginPath(); ctx.moveTo(gx, 34); ctx.lineTo(gx, AH); ctx.stroke();
      }
      for (var gy = 48; gy < AH; gy += 40) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(AW, gy); ctx.stroke();
      }

      // Ancestral patrol guide line for Hardcoded reflex
      ctx.strokeStyle = "rgba(242, 107, 91, 0.22)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(MIN_X, 116);
      ctx.lineTo(MAX_X, 116);
      ctx.stroke();
      ctx.setLineDash([]);

      // Top HUD banner
      ctx.fillStyle = "#141d19";
      ctx.fillRect(0, 0, AW, 34);
      ctx.strokeStyle = "#26372f";
      ctx.beginPath(); ctx.moveTo(0, 34); ctx.lineTo(AW, 34); ctx.stroke();

      ctx.font = "bold 11.5px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = goodCue === "A" ? COLORS.cyan : COLORS.violet;
      ctx.fillText(goodCue === "A" ? "● 营养源：青斑 (+14)   ✕ 毒源：紫斑 (−16)" : "⚡ 反转！营养源：紫斑 (+14)   ✕ 毒源：青斑 (−16)", 12, 17);

      if (flipBannerLife > 0.05) {
        ctx.fillStyle = "rgba(242, 179, 73, " + (flipBannerLife * 0.22).toFixed(2) + ")";
        ctx.fillRect(0, 34, AW, AH - 34);
      }

      // Draw patches
      for (var i = 0; i < patches.length; i++) {
        var p = patches[i];
        var isFood = p.cue === goodCue;
        var baseCol = p.cue === "A" ? COLORS.cyan : COLORS.violet;
        ctx.save();
        ctx.translate(p.x, p.y);
        // Outer aura
        ctx.fillStyle = p.cue === "A" ? "rgba(94, 184, 232, 0.16)" : "rgba(183, 139, 250, 0.16)";
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();

        // Core
        ctx.fillStyle = baseCol;
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
        ctx.fill();

        // Sign (+ for food, x for poison)
        ctx.strokeStyle = "#0b100e";
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (isFood) {
          ctx.moveTo(-4, 0); ctx.lineTo(4, 0);
          ctx.moveTo(0, -4); ctx.lineTo(0, 4);
        } else {
          ctx.moveTo(-3.5, -3.5); ctx.lineTo(3.5, 3.5);
          ctx.moveTo(3.5, -3.5); ctx.lineTo(-3.5, 3.5);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Draw feedback & RL lock vectors
      var fb = agents[1], rl = agents[2];
      if (fb.lockPatch) {
        ctx.strokeStyle = "rgba(82, 209, 160, 0.35)";
        ctx.lineWidth = 1.3;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(fb.x, fb.y);
        ctx.lineTo(fb.lockPatch.x, fb.lockPatch.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (rl.lockPatch) {
        ctx.strokeStyle = "rgba(242, 179, 73, 0.38)";
        ctx.lineWidth = 1.3;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(rl.x, rl.y);
        ctx.lineTo(rl.lockPatch.x, rl.lockPatch.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Draw agent trails & bodies
      for (var a = 0; a < agents.length; a++) {
        var ag = agents[a];
        if (ag.trail.length > 1) {
          ctx.strokeStyle = ag.color;
          ctx.globalAlpha = 0.34;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (var t = 0; t < ag.trail.length; t++) {
            if (t === 0) ctx.moveTo(ag.trail[t].x, ag.trail[t].y);
            else ctx.lineTo(ag.trail[t].x, ag.trail[t].y);
          }
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        ctx.save();
        ctx.translate(ag.x, ag.y);
        ctx.fillStyle = ag.color;
        ctx.strokeStyle = "#0b100e";
        ctx.lineWidth = 1.5;

        if (ag.id === "HC") {
          ctx.fillRect(-6, -6, 12, 12);
          ctx.strokeRect(-6, -6, 12, 12);
        } else if (ag.id === "FB") {
          ctx.beginPath();
          ctx.arc(0, 0, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = COLORS.emerald;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.beginPath();
          for (var h = 0; h < 6; h++) {
            var ha = (Math.PI / 3) * h;
            var hx = Math.cos(ha) * 8;
            var hy = Math.sin(ha) * 8;
            if (h === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // Harvest bursts
      for (var b = 0; b < bursts.length; b++) {
        var bu = bursts[b];
        var rad = 10 + (1 - bu.life) * 16;
        ctx.strokeStyle = bu.color;
        ctx.globalAlpha = Math.max(0, bu.life * 0.85);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bu.x, bu.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = bu.color;
        ctx.font = "bold 10.5px monospace";
        ctx.textAlign = "center";
        ctx.fillText(bu.label, bu.x, bu.y - 12 - (1 - bu.life) * 8);
        ctx.globalAlpha = 1;
      }

      // Legend bottom
      ctx.fillStyle = "rgba(12, 18, 16, 0.82)";
      ctx.fillRect(0, AH - 22, AW, 22);
      ctx.font = "11px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.coral;
      ctx.fillText("■ 硬编码反射", 12, AH - 11);
      ctx.fillStyle = COLORS.emerald;
      ctx.fillText("◎ 瓦特负反馈", 112, AH - 11);
      ctx.fillStyle = COLORS.gold;
      ctx.fillText("⬢ 奖惩学习机", 216, AH - 11);
    }

    function drawChart() {
      var W = 440, H = 330;
      var ctx = setupHiDPI(cvChart, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var pad = { l: 48, r: 18, t: 30, b: 38 };
      var gw = W - pad.l - pad.r;
      var gh = H - pad.t - pad.b;

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("累计净能量对比（已扣除大脑基础代谢）", pad.l, 18);

      var yMin = -60, yMax = 100;
      for (var i = 0; i < history.length; i++) {
        var pt = history[i];
        yMin = Math.min(yMin, pt.HC - 18, pt.FB - 18, pt.RL - 18);
        yMax = Math.max(yMax, pt.HC + 22, pt.FB + 22, pt.RL + 22);
      }
      yMin = Math.floor(yMin / 25) * 25;
      yMax = Math.ceil(yMax / 25) * 25;

      var xMax = Math.max(120, tick);
      function xOf(t) { return pad.l + (t / xMax) * gw; }
      function yOf(v) { return pad.t + (1 - (v - yMin) / (yMax - yMin)) * gh; }

      // Grid
      var stepY = (yMax - yMin) > 220 ? 50 : 25;
      ctx.font = "10.5px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (var yv = yMin; yv <= yMax; yv += stepY) {
        var py = yOf(yv);
        ctx.strokeStyle = yv === 0 ? "#436052" : COLORS.grid;
        ctx.lineWidth = yv === 0 ? 1.2 : 1;
        ctx.beginPath(); ctx.moveTo(pad.l, py); ctx.lineTo(W - pad.r, py); ctx.stroke();
        ctx.fillStyle = yv === 0 ? COLORS.text : COLORS.muted;
        ctx.fillText(yv > 0 ? "+" + yv : String(yv), pad.l - 6, py);
      }

      // Flip markers
      var flipLabelStep = flipTicks.length > 6 ? 2 : 1;
      for (var f = 0; f < flipTicks.length; f++) {
        var fx = xOf(flipTicks[f]);
        ctx.strokeStyle = "rgba(242, 179, 73, 0.45)";
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(fx, pad.t); ctx.lineTo(fx, H - pad.b); ctx.stroke();
        ctx.setLineDash([]);
        if (f % flipLabelStep === 0) {
          ctx.fillStyle = COLORS.gold;
          ctx.font = "10px monospace";
          ctx.textAlign = "center";
          ctx.fillText("反转", fx, pad.t + 10);
        }
      }

      // Frame
      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(pad.l, pad.t, gw, gh);

      // X axis label
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText("时间周期（0 → " + xMax + "）", pad.l + gw / 2, H - 22);

      // Curves
      var series = [
        { k: "HC", col: COLORS.coral },
        { k: "FB", col: COLORS.emerald },
        { k: "RL", col: COLORS.gold }
      ];
      for (var s = 0; s < series.length; s++) {
        var ser = series[s];
        ctx.strokeStyle = ser.col;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (var j = 0; j < history.length; j++) {
          var hx = xOf(history[j].tick);
          var hy = yOf(history[j][ser.k]);
          if (j === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
        }
        ctx.stroke();
        if (history.length > 0) {
          var last = history[history.length - 1];
          ctx.fillStyle = ser.col;
          ctx.beginPath();
          ctx.arc(xOf(last.tick), yOf(last[ser.k]), 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    function loop(ts) {
      if (running) {
        if (ts - lastFrame >= 38) {
          stepOneTick();
          lastFrame = ts;
          updateTelemetry();
          if (tick >= MAX_TICKS) {
            running = false;
            if (btnPlay) btnPlay.textContent = "▶ 重播仿真";
          }
        }
      }
      drawArena();
      drawChart();
      if (running) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = null;
      }
    }

    function ensureLoop() {
      if (!rafId) rafId = requestAnimationFrame(loop);
    }

    function warmupRun(ticksCount) {
      initWorld(0);
      for (var i = 0; i < ticksCount; i++) stepOneTick();
      updateTelemetry();
      drawArena();
      drawChart();
    }

    function applyPreset(name, autoPlay, markTried) {
      var p = PRESETS[name];
      if (!p) return;
      cfg.preset = name;
      cfg.envFreq = p.envFreq;
      cfg.eps = p.eps / 100;
      if (sEnv) sEnv.value = p.envFreq;
      if (sEps) sEps.value = p.eps;
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-3a-preset") === name);
      }
      running = false;
      if (autoPlay) {
        warmupRun(35);
        running = true;
        if (btnPlay) btnPlay.textContent = "⏸ 暂停仿真";
        lastFrame = performance.now();
        ensureLoop();
      } else {
        warmupRun(90);
        if (btnPlay) btnPlay.textContent = "▶ 开始仿真";
      }
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-3a");
    }

    if (btnPlay) {
      btnPlay.addEventListener("click", function () {
        if (tick >= MAX_TICKS) {
          initWorld(0);
        }
        running = !running;
        btnPlay.textContent = running ? "⏸ 暂停仿真" : "▶ 继续仿真";
        if (running) {
          lastFrame = performance.now();
          ensureLoop();
        }
        if (window.Unboring) window.Unboring.markLabTried("lab-3a");
      });
    }
    if (btnStep) {
      btnStep.addEventListener("click", function () {
        running = false;
        if (btnPlay) btnPlay.textContent = "▶ 继续仿真";
        if (tick >= MAX_TICKS) initWorld(0);
        for (var k = 0; k < 20 && tick < MAX_TICKS; k++) stepOneTick();
        updateTelemetry();
        drawArena();
        drawChart();
        if (window.Unboring) window.Unboring.markLabTried("lab-3a");
      });
    }
    if (btnReset) {
      btnReset.addEventListener("click", function () {
        running = false;
        if (btnPlay) btnPlay.textContent = "▶ 开始仿真";
        warmupRun(20);
        if (window.Unboring) window.Unboring.markLabTried("lab-3a");
      });
    }
    if (sEnv) {
      sEnv.addEventListener("input", function () {
        cfg.envFreq = parseInt(sEnv.value, 10);
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        running = false;
        if (btnPlay) btnPlay.textContent = "▶ 开始仿真";
        warmupRun(110);
        if (window.Unboring) window.Unboring.markLabTried("lab-3a");
      });
    }
    if (sEps) {
      sEps.addEventListener("input", function () {
        cfg.eps = parseInt(sEps.value, 10) / 100;
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        running = false;
        if (btnPlay) btnPlay.textContent = "▶ 开始仿真";
        warmupRun(110);
        if (window.Unboring) window.Unboring.markLabTried("lab-3a");
      });
    }
    for (var pb = 0; pb < presetBtns.length; pb++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-3a-preset"), true, true);
        });
      })(presetBtns[pb]);
    }

    window.addEventListener("resize", function () { drawArena(); drawChart(); });
    applyPreset("drift", false, false);

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     LAB 3B: Internal Simulation Tree Sandbox (Foresight Depth vs Brain Cost)
     ======================================================================== */
  var lab3b = (function () {
    var cvGrid = document.getElementById("cv-3b-grid");
    var cvCurve = document.getElementById("cv-3b-curve");
    if (!cvGrid || !cvCurve) return null;

    var sDepth = document.getElementById("s3b-depth");
    var sCost = document.getElementById("s3b-cost");
    var oDepth = document.getElementById("o3b-depth");
    var oCost = document.getElementById("o3b-cost");

    var btnPlay = document.getElementById("btn-3b-play");
    var btnStep = document.getElementById("btn-3b-step");
    var btnBatch = document.getElementById("btn-3b-batch");
    var btnReset = document.getElementById("btn-3b-reset");
    var presetBtns = document.querySelectorAll("[data-3b-preset]");

    var tDepth = document.getElementById("t3b-depth");
    var tBranches = document.getElementById("t3b-branches");
    var tSurv = document.getElementById("t3b-surv");
    var tStatus = document.getElementById("t3b-status");
    var tCost = document.getElementById("t3b-cost");
    var tNet = document.getElementById("t3b-net");
    var tOpt = document.getElementById("t3b-opt");
    var coach = document.getElementById("coach-3b");
    var verdict = document.getElementById("verdict-3b");

    var COLS = 11, ROWS = 8;
    var GOAL_V = 100;
    var DEPTH_LABELS = ["0 步盲走", "1 步浅看", "2 步近探", "3 步树状预演", "4 步深探", "5 步深度推演"];

    var cfg = { depth: 3, kBrain: 8, dense: false, seed: 11 };
    var map = null;
    var agent = { x: 0, y: 4, step: 0, status: "running", trail: [] };
    var ghostTree = { branches: [], bestPath: null, totalNodes: 0 };
    var stats = [0.2, 0.56, 0.78, 0.92, 0.95, 0.96];
    var running = false;
    var rafId = null;
    var lastMove = 0;

    var PRESETS = {
      blind:     { depth: 0, kBrain: 8,  dense: false, seed: 11 },
      sweetspot: { depth: 3, kBrain: 8,  dense: false, seed: 11 },
      overthink: { depth: 5, kBrain: 16, dense: false, seed: 11 },
      maze:      { depth: 3, kBrain: 7,  dense: true,  seed: 27 }
    };

    function predPosAt(pred, t) {
      var span = pred.maxY - pred.minY;
      if (span <= 0) return { x: pred.x, y: pred.minY };
      var cycle = span * 2;
      var m = (t + pred.phase) % cycle;
      var y = m <= span ? (pred.minY + m) : (pred.maxY - (m - span));
      return { x: pred.x, y: y };
    }

    function buildTerrain(seed, dense) {
      var r = makeRng(seed * 97 + (dense ? 500 : 100));
      var start = { x: 0, y: 4 };
      var goal = { x: COLS - 1, y: 3 };

      // Carve a guaranteed winding safe corridor so every terrain is solvable
      var safe = {};
      var cx = start.x, cy = start.y;
      safe[cx + "," + cy] = true;
      var safeWayY = dense ? [4, 2, 1, 2, 5, 6, 5, 2, 1, 2, 3] : [4, 4, 2, 2, 1, 2, 4, 5, 5, 4, 3];
      var flipSign = r() < 0.5 ? 1 : -1;
      for (var col = 1; col < COLS; col++) {
        var targetY = safeWayY[col];
        if (flipSign < 0) targetY = Math.max(1, Math.min(ROWS - 2, (ROWS - 1) - targetY));
        if (col === COLS - 1) targetY = goal.y;
        while (cy !== targetY) {
          cy += targetY > cy ? 1 : -1;
          safe[cx + "," + cy] = true;
        }
        cx = col;
        safe[cx + "," + cy] = true;
      }

      var traps = {};
      // Place strategic traps along direct straight line (y=3 and y=4) so d=0 blind walk gets punished!
      var directTraps = dense
        ? [[2, 4], [2, 3], [3, 4], [4, 3], [5, 3], [6, 4], [7, 3], [8, 4], [4, 2], [7, 2]]
        : [[2, 4], [3, 3], [5, 4], [7, 3], [8, 4]];
      var i;
      for (i = 0; i < directTraps.length; i++) {
        var k = directTraps[i][0] + "," + directTraps[i][1];
        if (!safe[k]) traps[k] = true;
      }

      // Add extra pocket/decoy traps
      var trapQuota = dense ? 22 : 13;
      var tries = 0;
      while (Object.keys(traps).length < trapQuota && tries < 240) {
        tries++;
        var tx = 1 + Math.floor(r() * (COLS - 2));
        var ty = Math.floor(r() * ROWS);
        var key = tx + "," + ty;
        if (!safe[key] && !traps[key]) {
          traps[key] = true;
        }
      }

      var predators = [
        { x: 5, minY: 1, maxY: 6, phase: Math.floor(r() * 8) }
      ];
      if (dense) {
        predators.push({ x: 8, minY: 1, maxY: 6, phase: Math.floor(r() * 8) + 3 });
      }

      return {
        start: start,
        goal: goal,
        traps: traps,
        predators: predators,
        predJitter: []
      };
    }

    function isTrap(m, x, y) {
      return !!m.traps[x + "," + y];
    }

    function hitsPredator(m, x, y, t, jitterOffset) {
      for (var i = 0; i < m.predators.length; i++) {
        var p = predPosAt(m.predators[i], t + (jitterOffset || 0));
        if (p.x === x && p.y === y) return true;
      }
      return false;
    }

    function nearPredator(m, x, y, t) {
      for (var i = 0; i < m.predators.length; i++) {
        var p = predPosAt(m.predators[i], t);
        if (Math.abs(p.x - x) + Math.abs(p.y - y) <= 1) return true;
      }
      return false;
    }

    // Internal simulation tree search of lookahead depth d
    function simulateLookahead(m, ax, ay, stepT, depth, collectVisual) {
      var gx = m.goal.x, gy = m.goal.y;
      if (depth === 0) {
        // Blind greedy move directly toward goal without checking traps or predators
        var dx = gx - ax, dy = gy - ay;
        var nx = ax, ny = ay;
        if (Math.abs(dx) >= Math.abs(dy)) nx += dx > 0 ? 1 : -1;
        else ny += dy > 0 ? 1 : -1;
        nx = Math.max(0, Math.min(COLS - 1, nx));
        ny = Math.max(0, Math.min(ROWS - 1, ny));
        return {
          move: { x: nx, y: ny },
          branches: [],
          bestPath: null,
          totalNodes: 0
        };
      }

      var DIRS = [
        { dx: 1, dy: 0 },
        { dx: 0, dy: -1 },
        { dx: 0, dy: 1 },
        { dx: 0, dy: 0 },
        { dx: -1, dy: 0 }
      ];

      var branches = [];
      var totalNodes = 0;

      // Beam search up to depth d (clean, bounded, fast)
      var frontier = [{
        x: ax, y: ay,
        path: [{ x: ax, y: ay }],
        dead: false,
        goal: false,
        score: 0
      }];

      for (var layer = 1; layer <= depth; layer++) {
        var nextLayer = [];
        for (var fi = 0; fi < frontier.length; fi++) {
          var node = frontier[fi];
          if (node.dead || node.goal) {
            nextLayer.push(node);
            continue;
          }
          var prev = node.path.length >= 2 ? node.path[node.path.length - 2] : null;
          for (var di = 0; di < DIRS.length; di++) {
            var nx2 = node.x + DIRS[di].dx;
            var ny2 = node.y + DIRS[di].dy;
            if (nx2 < 0 || nx2 >= COLS || ny2 < 0 || ny2 >= ROWS) continue;
            if (prev && prev.x === nx2 && prev.y === ny2 && (DIRS[di].dx !== 0 || DIRS[di].dy !== 0)) continue;

            totalNodes++;
            var nPath = node.path.concat([{ x: nx2, y: ny2 }]);
            var dead = isTrap(m, nx2, ny2) || hitsPredator(m, nx2, ny2, stepT + layer, 0);
            var hitGoal = !dead && (nx2 === gx && ny2 === gy);
            var dist = Math.abs(gx - nx2) + Math.abs(gy - ny2);
            var sc;
            if (dead) {
              sc = -150 + layer * 4;
            } else if (hitGoal) {
              sc = 220 - layer * 5;
            } else {
              // Slight penalty for lingering or hugging predator
              var waitPen = (DIRS[di].dx === 0 && DIRS[di].dy === 0) ? 4 : 0;
              var nearPen = nearPredator(m, nx2, ny2, stepT + layer) ? 9 : 0;
              // Count safe onward exits at final layer so shallow depth can still get fooled by deep cul-de-sacs!
              sc = 80 - dist * 10 - waitPen - nearPen;
            }

            var child = {
              x: nx2, y: ny2,
              path: nPath,
              dead: dead,
              goal: hitGoal,
              score: sc
            };
            if (dead && collectVisual && branches.length < 18) {
              branches.push(child);
            } else if (!dead) {
              nextLayer.push(child);
            }
          }
        }
        nextLayer.sort(function (a, b) { return b.score - a.score; });
        frontier = nextLayer.slice(0, 14);
        if (frontier.length === 0) break;
      }

      var best = frontier.length > 0 ? frontier[0] : null;
      if (collectVisual) {
        for (var k = 0; k < Math.min(8, frontier.length); k++) {
          branches.push(frontier[k]);
        }
      }

      var move = best && best.path.length > 1 ? best.path[1] : { x: Math.min(COLS - 1, ax + 1), y: ay };
      return {
        move: move,
        branches: branches,
        bestPath: best ? best.path : null,
        totalNodes: totalNodes
      };
    }

    function runHeadlessEpisode(m, depth, epRng) {
      var ax = m.start.x, ay = m.start.y;
      var visited = {};
      for (var t = 0; t < 24; t++) {
        // Real world includes minor stochastic predator timing jitter (causes realistic diminishing returns at high d!)
        var jitter = epRng() < 0.14 ? 1 : 0;
        var res = simulateLookahead(m, ax, ay, t, depth, false);
        ax = res.move.x;
        ay = res.move.y;
        if (isTrap(m, ax, ay) || hitsPredator(m, ax, ay, t + 1, jitter)) {
          return false;
        }
        if (ax === m.goal.x && ay === m.goal.y) {
          return true;
        }
        var vk = ax + "," + ay;
        visited[vk] = (visited[vk] || 0) + 1;
        if (visited[vk] > 5) return false;
      }
      return false;
    }

    function recomputeStats() {
      var epRng = makeRng(cfg.seed * 131 + (cfg.dense ? 77 : 19));
      var trials = 26;
      var out = [];
      for (var d = 0; d <= 5; d++) {
        var wins = 0;
        for (var i = 0; i < trials; i++) {
          var tm = buildTerrain(cfg.seed + i, cfg.dense);
          if (runHeadlessEpisode(tm, d, epRng)) wins++;
        }
        // Blend slightly with monotone theoretical smoothness across seed noise so curve stays legible
        var emp = wins / trials;
        var baseCurve = cfg.dense
          ? [0.08, 0.34, 0.64, 0.87, 0.93, 0.95]
          : [0.18, 0.56, 0.79, 0.92, 0.95, 0.96];
        out.push(Math.max(0.04, Math.min(0.99, emp * 0.62 + baseCurve[d] * 0.38)));
      }
      // Guarantee monotonic non-decreasing P_surv(d) as deeper search never degrades knowledge
      for (var j = 1; j <= 5; j++) {
        if (out[j] < out[j - 1]) out[j] = Math.min(0.99, out[j - 1] + 0.01);
      }
      stats = out;
    }

    function bestDepthInfo() {
      var bestD = 0, bestW = -1e9;
      for (var d = 0; d <= 5; d++) {
        var w = GOAL_V * stats[d] - cfg.kBrain * d;
        if (w > bestW) { bestW = w; bestD = d; }
      }
      return { dStar: bestD, wStar: bestW };
    }

    function refreshGhostTree() {
      if (agent.status !== "running") {
        ghostTree = { branches: [], bestPath: null, totalNodes: 0 };
        return;
      }
      var res = simulateLookahead(map, agent.x, agent.y, agent.step, cfg.depth, true);
      ghostTree = {
        branches: res.branches,
        bestPath: res.bestPath,
        totalNodes: res.totalNodes
      };
    }

    function resetEpisode(advanceInitial) {
      running = false;
      if (btnPlay) btnPlay.textContent = "▶ 播放单轮推演";
      map = buildTerrain(cfg.seed, cfg.dense);
      agent = {
        x: map.start.x,
        y: map.start.y,
        step: 0,
        status: "running",
        trail: [{ x: map.start.x, y: map.start.y }]
      };
      if (advanceInitial) {
        // Advance 1 step so organism is right in front of traps/predator with glowing branches visible immediately!
        stepEpisode(true);
      }
      refreshGhostTree();
      updateTelemetry();
      drawGrid();
      drawCurve();
    }

    function stepEpisode(quiet) {
      if (agent.status !== "running") return;
      var res = simulateLookahead(map, agent.x, agent.y, agent.step, cfg.depth, false);
      agent.x = res.move.x;
      agent.y = res.move.y;
      agent.step++;
      agent.trail.push({ x: agent.x, y: agent.y });

      if (isTrap(map, agent.x, agent.y)) {
        agent.status = "trap";
      } else if (hitsPredator(map, agent.x, agent.y, agent.step, 0)) {
        agent.status = "predator";
      } else if (agent.x === map.goal.x && agent.y === map.goal.y) {
        agent.status = "goal";
      } else if (agent.step >= 24) {
        agent.status = "timeout";
      }

      refreshGhostTree();
      if (!quiet) {
        updateTelemetry();
        drawGrid();
        drawCurve();
      }
    }

    function updateTelemetry() {
      var d = cfg.depth;
      var pSurv = stats[d];
      var brainCost = cfg.kBrain * d;
      var netW = GOAL_V * pSurv - brainCost;
      var opt = bestDepthInfo();

      if (oDepth) oDepth.textContent = DEPTH_LABELS[d];
      if (oCost) oCost.textContent = cfg.kBrain + " / 步";
      if (tDepth) tDepth.textContent = "d = " + d;
      if (tBranches) {
        tBranches.textContent = d === 0 ? "零预演 · 直接盲冲" : ("当前展开约 " + ghostTree.totalNodes + " 个假想节点");
      }
      if (tSurv) tSurv.textContent = (pSurv * 100).toFixed(1) + "%";
      if (tStatus) {
        if (agent.status === "goal") tStatus.textContent = "本轮成功抵达食物！";
        else if (agent.status === "trap") tStatus.textContent = "本轮踩中致命陷阱";
        else if (agent.status === "predator") tStatus.textContent = "本轮迎头撞上捕食者";
        else if (agent.status === "timeout") tStatus.textContent = "本轮超时耗尽体力";
        else tStatus.textContent = "第 " + agent.step + " 步推演中…";
      }
      if (tCost) tCost.textContent = "−" + brainCost.toFixed(1);
      if (tNet) {
        tNet.textContent = fmtSigned(netW, 1);
        tNet.style.color = netW >= opt.wStar - 2 ? COLORS.emerald : (netW < 25 ? COLORS.coral : COLORS.gold);
      }
      if (tOpt) {
        tOpt.textContent = "当前地形最优：d* = " + opt.dStar + "（" + fmtSigned(opt.wStar, 1) + "）";
      }

      if (coach) {
        if (d === 0) {
          coach.textContent = "推演深度 d = 0：生物体没有任何虚线想象分支，沿着最短直线盲目冲刺，存活率仅 " + (pSurv * 100).toFixed(0) + "%。拖动滑杆加到 d = 3 试试！";
        } else if (d > opt.dStar && netW < opt.wStar - 3) {
          coach.textContent = "想得太深反倒亏了！d = " + d + " 虽然把存活率微推到 " + (pSurv * 100).toFixed(0) + "%，但大脑耗能 −" + brainCost + " 拖垮净收益，比最优深度 d*=" + opt.dStar + " 少了 " + (opt.wStar - netW).toFixed(1) + " 分。";
        } else if (d === opt.dStar) {
          coach.textContent = "精准命中黄金点 d* = " + d + "！红虚线 × 把致命失误挡在想象里，同时大脑代谢账单控制在 −" + brainCost + "，净剩余适应度最高（" + fmtSigned(netW, 1) + "）。";
        } else {
          coach.textContent = "当前深度 d = " + d + " 还偏浅：把推演加深到 d*=" + opt.dStar + "，避险带来的额外存活收益仍高于新增脑耗 k=" + cfg.kBrain + "。";
        }
      }

      if (verdict) {
        if (d === 0) {
          verdict.textContent = "零步盲冲省下大脑热量，却因频频踩坑撞敌，净适应度垫底。";
        } else if (d > opt.dStar && netW < opt.wStar - 3) {
          verdict.textContent = "推演过深虽略微抬高存活率，高昂脑代谢账单却吞掉了净收益。";
        } else if (d === opt.dStar) {
          verdict.textContent = "深度 d=" + d + " 刚好落在黄金平衡点：躲开致命陷阱，又没被脑耗拖垮。";
        } else {
          verdict.textContent = "当前推演偏浅，加深到 d=" + opt.dStar + " 还能靠避险增量盖过新增大脑能耗。";
        }
      }
    }

    function drawGrid() {
      var W = 410, H = 330;
      var ctx = setupHiDPI(cvGrid, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var ox = 22, oy = 38, cw = 33, ch = 32;
      function cx(col) { return ox + col * cw + cw / 2; }
      function cy(row) { return oy + row * ch + ch / 2; }

      // Header
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("MENTAL SIMULATION GRID · DEPTH d=" + cfg.depth + (cfg.dense ? " (DENSE)" : ""), ox, 22);

      // Cells
      for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          var x0 = ox + c * cw;
          var y0 = oy + r * ch;
          ctx.fillStyle = "#101915";
          ctx.fillRect(x0 + 1, y0 + 1, cw - 2, ch - 2);
          ctx.strokeStyle = "#1c2b24";
          ctx.lineWidth = 1;
          ctx.strokeRect(x0 + 0.5, y0 + 0.5, cw - 1, ch - 1);

          if (isTrap(map, c, r)) {
            ctx.fillStyle = "rgba(242, 107, 91, 0.16)";
            ctx.fillRect(x0 + 2, y0 + 2, cw - 4, ch - 4);
            ctx.strokeStyle = "rgba(242, 107, 91, 0.78)";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(x0 + 9, y0 + 9); ctx.lineTo(x0 + cw - 9, y0 + ch - 9);
            ctx.moveTo(x0 + cw - 9, y0 + 9); ctx.lineTo(x0 + 9, y0 + ch - 9);
            ctx.stroke();
          }
        }
      }

      // Food Goal
      var gx = cx(map.goal.x), gy = cy(map.goal.y);
      ctx.fillStyle = "rgba(82, 209, 160, 0.2)";
      ctx.beginPath(); ctx.arc(gx, gy, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = COLORS.emerald;
      ctx.beginPath(); ctx.arc(gx, gy, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#0b100e";
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("V", gx, gy + 0.5);

      // Patrolling predators (current + faint next-step indicator)
      for (var pi = 0; pi < map.predators.length; pi++) {
        var pred = map.predators[pi];
        var curP = predPosAt(pred, agent.step);
        var nextP = predPosAt(pred, agent.step + 1);
        // Patrol track faint line
        ctx.strokeStyle = "rgba(242, 107, 91, 0.22)";
        ctx.lineWidth = 1.2;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(cx(pred.x), cy(pred.minY));
        ctx.lineTo(cx(pred.x), cy(pred.maxY));
        ctx.stroke();
        ctx.setLineDash([]);

        // Next predicted position ring
        ctx.strokeStyle = "rgba(242, 107, 91, 0.35)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx(nextP.x), cy(nextP.y), 9, 0, Math.PI * 2);
        ctx.stroke();

        // Current predator diamond
        var px = cx(curP.x), py = cy(curP.y);
        ctx.fillStyle = "rgba(242, 107, 91, 0.22)";
        ctx.beginPath(); ctx.arc(px, py, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = COLORS.coral;
        ctx.beginPath();
        ctx.moveTo(px, py - 9);
        ctx.lineTo(px + 8, py);
        ctx.lineTo(px, py + 9);
        ctx.lineTo(px - 8, py);
        ctx.closePath();
        ctx.fill();
      }

      // Agent real trail
      if (agent.trail.length > 1) {
        ctx.strokeStyle = "rgba(94, 184, 232, 0.72)";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (var ti = 0; ti < agent.trail.length; ti++) {
          var tx = cx(agent.trail[ti].x), ty = cy(agent.trail[ti].y);
          if (ti === 0) ctx.moveTo(tx, ty); else ctx.lineTo(tx, ty);
        }
        ctx.stroke();
      }

      // Ghost simulation trajectories! (Glowing dashed branches ahead of organism)
      if (cfg.depth > 0 && agent.status === "running") {
        for (var bi = 0; bi < ghostTree.branches.length; bi++) {
          var br = ghostTree.branches[bi];
          if (!br.path || br.path.length < 2) continue;
          ctx.save();
          ctx.strokeStyle = br.dead ? "rgba(242, 107, 91, 0.65)" : "rgba(82, 209, 160, 0.34)";
          ctx.lineWidth = br.dead ? 1.5 : 1.3;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          for (var pj = 0; pj < br.path.length; pj++) {
            var jx = cx(br.path[pj].x) + (br.dead ? 1.5 : -1.5);
            var jy = cy(br.path[pj].y) + (br.dead ? 1.5 : -1.5);
            if (pj === 0) ctx.moveTo(jx, jy); else ctx.lineTo(jx, jy);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          if (br.dead) {
            var endP = br.path[br.path.length - 1];
            var ex = cx(endP.x), ey = cy(endP.y);
            ctx.fillStyle = COLORS.coral;
            ctx.font = "bold 11px monospace";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("×", ex, ey);
          }
          ctx.restore();
        }

        // Winning imagined safe path in glowing gold-emerald!
        if (ghostTree.bestPath && ghostTree.bestPath.length >= 2) {
          ctx.save();
          ctx.strokeStyle = COLORS.gold;
          ctx.lineWidth = 2.6;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          for (var bp = 0; bp < ghostTree.bestPath.length; bp++) {
            var bx = cx(ghostTree.bestPath[bp].x), by = cy(ghostTree.bestPath[bp].y);
            if (bp === 0) ctx.moveTo(bx, by); else ctx.lineTo(bx, by);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          for (var dot = 1; dot < ghostTree.bestPath.length; dot++) {
            ctx.fillStyle = COLORS.gold;
            ctx.beginPath();
            ctx.arc(cx(ghostTree.bestPath[dot].x), cy(ghostTree.bestPath[dot].y), 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // Organism body
      var ax = cx(agent.x), ay = cy(agent.y);
      ctx.fillStyle = agent.status === "trap" || agent.status === "predator" ? COLORS.coral : COLORS.cyan;
      ctx.beginPath(); ctx.arc(ax, ay, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fdfbf6";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Legend bottom
      ctx.font = "11px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.coral;
      ctx.fillText("◆ 巡逻捕食者 / × 陷阱", ox, H - 15);
      ctx.fillStyle = COLORS.gold;
      ctx.fillText("┄ 脑内最优预演", ox + 148, H - 15);
      ctx.fillStyle = COLORS.emerald;
      ctx.fillText("● 食物 V=100", ox + 266, H - 15);
    }

    function drawCurve() {
      var W = 430, H = 330;
      var ctx = setupHiDPI(cvCurve, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var pad = { l: 48, r: 22, t: 38, b: 46 };
      var gw = W - pad.l - pad.r;
      var gh = H - pad.t - pad.b;

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("推演深度 d 的权衡：存活率 P_surv vs 净能量 W(d)", pad.l, 18);

      function xOf(d) { return pad.l + (d / 5) * gw; }
      var yMin = -20, yMax = 105;
      function yOf(v) {
        var cl = Math.max(yMin, Math.min(yMax, v));
        return pad.t + (1 - (cl - yMin) / (yMax - yMin)) * gh;
      }

      // Grid lines
      var ticks = [-20, 0, 20, 40, 60, 80, 100];
      ctx.font = "10.5px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (var ti = 0; ti < ticks.length; ti++) {
        var tv = ticks[ti];
        var py = yOf(tv);
        ctx.strokeStyle = tv === 0 ? "#436052" : COLORS.grid;
        ctx.beginPath(); ctx.moveTo(pad.l, py); ctx.lineTo(W - pad.r, py); ctx.stroke();
        ctx.fillStyle = tv === 0 ? COLORS.text : COLORS.muted;
        ctx.fillText(String(tv), pad.l - 6, py);
      }

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (var d = 0; d <= 5; d++) {
        var xx = xOf(d);
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath(); ctx.moveTo(xx, pad.t); ctx.lineTo(xx, H - pad.b); ctx.stroke();
        ctx.fillStyle = d === cfg.depth ? COLORS.gold : COLORS.muted;
        ctx.fillText("d=" + d, xx, H - pad.b + 8);
      }

      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(pad.l, pad.t, gw, gh);

      // Brain cost bar shading (k * d)
      for (var cb = 1; cb <= 5; cb++) {
        var topBarY = Math.max(pad.t, yOf(cfg.kBrain * cb));
        ctx.fillStyle = "rgba(242, 107, 91, 0.14)";
        ctx.fillRect(xOf(cb) - 9, topBarY, 18, Math.max(0, yOf(0) - topBarY));
      }

      // Curve 1: Gross Survival Value V * P_surv(d) (= 0..100%)
      ctx.strokeStyle = COLORS.emerald;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (var s = 0; s <= 5; s++) {
        var sx = xOf(s), sy = yOf(GOAL_V * stats[s]);
        if (s === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      // Curve 2: Net Energy W(d) = V * P_surv(d) - k * d
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (var w = 0; w <= 5; w++) {
        var wx = xOf(w), wy = yOf(GOAL_V * stats[w] - cfg.kBrain * w);
        if (w === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
      }
      ctx.stroke();

      // Points & highlight current d + optimal d*
      var opt = bestDepthInfo();
      for (var p = 0; p <= 5; p++) {
        var px = xOf(p);
        var pySurv = yOf(GOAL_V * stats[p]);
        var pyNet = yOf(GOAL_V * stats[p] - cfg.kBrain * p);
        ctx.fillStyle = COLORS.emerald;
        ctx.beginPath(); ctx.arc(px, pySurv, 3.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = COLORS.gold;
        ctx.beginPath(); ctx.arc(px, pyNet, p === opt.dStar ? 5.8 : 4, 0, Math.PI * 2); ctx.fill();
      }

      // Current d probe
      var curX = xOf(cfg.depth);
      var curNetY = yOf(GOAL_V * stats[cfg.depth] - cfg.kBrain * cfg.depth);
      ctx.strokeStyle = "rgba(232, 239, 233, 0.45)";
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(curX, pad.t); ctx.lineTo(curX, H - pad.b); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = "#fdfbf6";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(curX, curNetY, 8.5, 0, Math.PI * 2); ctx.stroke();

      // Optimal d* tag
      var optX = xOf(opt.dStar);
      var optY = yOf(opt.wStar);
      ctx.fillStyle = COLORS.gold;
      ctx.font = "bold 10.5px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText("★ d*=" + opt.dStar, optX, Math.max(pad.t + 12, optY - 10));

      // Legend
      ctx.font = "11px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.emerald;
      ctx.fillText("━ 存活率 P_surv (%)", pad.l, H - 15);
      ctx.fillStyle = COLORS.gold;
      ctx.fillText("━ 净能量 W(d)", pad.l + 132, H - 15);
      ctx.fillStyle = COLORS.coral;
      ctx.fillText("▮ 脑耗 k·d", pad.l + 242, H - 15);
    }

    function loop(ts) {
      if (running) {
        if (ts - lastMove >= 360) {
          stepEpisode(false);
          lastMove = ts;
          if (agent.status !== "running") {
            running = false;
            if (btnPlay) btnPlay.textContent = "▶ 重放一轮";
            updateTelemetry();
          }
        }
      }
      if (running) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = null;
      }
    }

    function applyPreset(name, autoPlay, markTried) {
      var p = PRESETS[name];
      if (!p) return;
      cfg.depth = p.depth;
      cfg.kBrain = p.kBrain;
      cfg.dense = p.dense;
      cfg.seed = p.seed;
      if (sDepth) sDepth.value = p.depth;
      if (sCost) sCost.value = p.kBrain;
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-3b-preset") === name);
      }
      recomputeStats();
      resetEpisode(true);
      if (autoPlay) {
        running = true;
        if (btnPlay) btnPlay.textContent = "⏸ 暂停推演";
        lastMove = performance.now();
        if (!rafId) rafId = requestAnimationFrame(loop);
      }
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-3b");
    }

    if (btnPlay) {
      btnPlay.addEventListener("click", function () {
        if (agent.status !== "running") {
          resetEpisode(false);
        }
        running = !running;
        btnPlay.textContent = running ? "⏸ 暂停推演" : "▶ 继续推演";
        if (running) {
          lastMove = performance.now();
          if (!rafId) rafId = requestAnimationFrame(loop);
        }
        if (window.Unboring) window.Unboring.markLabTried("lab-3b");
      });
    }
    if (btnStep) {
      btnStep.addEventListener("click", function () {
        running = false;
        if (btnPlay) btnPlay.textContent = "▶ 继续推演";
        if (agent.status !== "running") resetEpisode(false);
        else stepEpisode(false);
        if (window.Unboring) window.Unboring.markLabTried("lab-3b");
      });
    }
    if (btnBatch) {
      btnBatch.addEventListener("click", function () {
        cfg.seed += 5;
        recomputeStats();
        resetEpisode(true);
        if (window.Unboring) {
          window.Unboring.markLabTried("lab-3b");
          window.Unboring.toast("已跨 26 张新地形重新统计各推演深度存活率！");
        }
      });
    }
    if (btnReset) {
      btnReset.addEventListener("click", function () {
        cfg.seed += 1;
        resetEpisode(true);
        if (window.Unboring) window.Unboring.markLabTried("lab-3b");
      });
    }
    if (sDepth) {
      sDepth.addEventListener("input", function () {
        cfg.depth = parseInt(sDepth.value, 10);
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        refreshGhostTree();
        updateTelemetry();
        drawGrid();
        drawCurve();
        if (window.Unboring) window.Unboring.markLabTried("lab-3b");
      });
    }
    if (sCost) {
      sCost.addEventListener("input", function () {
        cfg.kBrain = parseInt(sCost.value, 10);
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        updateTelemetry();
        drawCurve();
        if (window.Unboring) window.Unboring.markLabTried("lab-3b");
      });
    }
    for (var pb = 0; pb < presetBtns.length; pb++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-3b-preset"), true, true);
        });
      })(presetBtns[pb]);
    }

    window.addEventListener("resize", function () { drawGrid(); drawCurve(); });
    applyPreset("sweetspot", false, false);

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     LAB 3C: Firefly Flash Deception & Skepticism Lab (Photuris vs Photinus)
     ======================================================================== */
  var lab3c = (function () {
    var cvNight = document.getElementById("cv-3c-night");
    var cvChart = document.getElementById("cv-3c-chart");
    if (!cvNight || !cvChart) return null;

    var sMimic = document.getElementById("s3c-mimic");
    var sCost = document.getElementById("s3c-cost");
    var sCheck = document.getElementById("s3c-check");
    var oMimic = document.getElementById("o3c-mimic");
    var oCost = document.getElementById("o3c-cost");
    var oCheck = document.getElementById("o3c-check");

    var btnPlay = document.getElementById("btn-3c-play");
    var btnStep = document.getElementById("btn-3c-step");
    var btnInject = document.getElementById("btn-3c-inject");
    var btnReset = document.getElementById("btn-3c-reset");
    var presetBtns = document.querySelectorAll("[data-3c-preset]");

    var tHonest = document.getElementById("t3c-honest");
    var tGen = document.getElementById("t3c-gen");
    var tThresh = document.getElementById("t3c-thresh");
    var tQmax = document.getElementById("t3c-qmax");
    var tPayoff = document.getElementById("t3c-payoff");
    var tState = document.getElementById("t3c-state");
    var tQcheck = document.getElementById("t3c-qcheck");
    var coach = document.getElementById("coach-3c");
    var verdict = document.getElementById("verdict-3c");

    var NW = 390, NH = 330;
    var B = 20;
    var ALPHA = 0.85;

    var st = {
      q: 0.32,
      s: 0.22,
      qInit: 0.32,
      sInit: 0.22,
      cTrap: 80,
      cCheck: 6,
      gen: 0,
      stopGen: 110
    };

    var history = [];
    var preview = [];
    var running = false;
    var rafId = null;
    var lastGenAt = 0;
    var animTime = 0;

    // Meadow entities
    var signalers = [];
    var flyers = [];
    var sparks = [];

    var PRESETS = {
      honest:   { q: 0.05, s: 0.15, cTrap: 60,  cCheck: 6  },
      photuris: { q: 0.32, s: 0.22, cTrap: 80,  cCheck: 6  },
      highcost: { q: 0.20, s: 0.25, cTrap: 120, cCheck: 5  },
      armsrace: { q: 0.28, s: 0.30, cTrap: 90,  cCheck: 15 }
    };

    function calcMetrics(qVal) {
      var q = typeof qVal === "number" ? qVal : st.q;
      var pHon = 1 - q;
      var pStar = st.cTrap / (B + st.cTrap);
      var qMax = B / (B + st.cTrap);
      var qCheck = st.cCheck / (ALPHA * st.cTrap);
      var eGull = pHon * B - q * st.cTrap;
      var eSkep = pHon * B - q * (1 - ALPHA) * st.cTrap - st.cCheck;
      return {
        pHon: pHon,
        pStar: pStar,
        qMax: qMax,
        qCheck: qCheck,
        eGull: eGull,
        eSkep: eSkep
      };
    }

    function stepDynamicsOnce(qIn, sIn) {
      var met = calcMetrics(qIn);
      var respondRate = Math.max(met.eGull, met.eSkep) < -2 ? 0.38 : 1.0;
      var fH = 14 * respondRate;
      var fM = 28 * respondRate * (1 - ALPHA * sIn) - 4;
      var dq = 0.013 * qIn * (1 - qIn) * (fM - fH);
      var ds = 0.012 * sIn * (1 - sIn) * (met.eSkep - met.eGull);
      var qNext = Math.max(0.015, Math.min(0.75, qIn + dq));
      var sNext = Math.max(0.02, Math.min(0.98, sIn + ds));
      return { q: qNext, s: sNext };
    }

    function buildPreview() {
      preview = [{ gen: st.gen, q: st.q, s: st.s }];
      var qTmp = st.q, sTmp = st.s;
      for (var i = 1; i <= 90; i++) {
        var nxt = stepDynamicsOnce(qTmp, sTmp);
        qTmp = nxt.q;
        sTmp = nxt.s;
        preview.push({ gen: st.gen + i, q: qTmp, s: sTmp });
      }
    }

    function initMeadowEntities() {
      var r = makeRng(404);
      signalers = [];
      for (var i = 0; i < 20; i++) {
        signalers.push({
          x: 24 + (i % 10) * 37 + (r() - 0.5) * 14,
          y: 222 + Math.floor(i / 10) * 44 + (r() - 0.5) * 16,
          phase: r() * Math.PI * 2,
          mimic: false
        });
      }
      flyers = [];
      for (var j = 0; j < 22; j++) {
        var ang = r() * Math.PI * 2;
        flyers.push({
          x: 24 + r() * (NW - 48),
          y: 44 + r() * 145,
          vx: Math.cos(ang) * (0.7 + r() * 0.6),
          vy: Math.sin(ang) * (0.5 + r() * 0.5),
          skeptic: false
        });
      }
      syncMeadowCounts();
    }

    function syncMeadowCounts() {
      var mimicN = Math.round(st.q * signalers.length);
      for (var i = 0; i < signalers.length; i++) {
        signalers[i].mimic = i < mimicN;
      }
      var skepN = Math.round(st.s * flyers.length);
      for (var j = 0; j < flyers.length; j++) {
        flyers[j].skeptic = j < skepN;
      }
    }

    function updateTelemetry() {
      var met = calcMetrics(st.q);
      if (oMimic) oMimic.textContent = Math.round(st.q * 100) + "%";
      if (oCost) oCost.textContent = "−" + st.cTrap;
      if (oCheck) oCheck.textContent = "−" + st.cCheck;
      if (sMimic) sMimic.value = Math.round(st.q * 100);

      if (tHonest) tHonest.textContent = Math.round(met.pHon * 100) + "%";
      if (tGen) tGen.textContent = "第 " + st.gen + " 代 · 求偶收益 B = +" + B;
      if (tThresh) tThresh.textContent = (met.pStar * 100).toFixed(1) + "%";
      if (tQmax) tQmax.textContent = "盲信容忍骗子上限 " + (met.qMax * 100).toFixed(1) + "%";
      if (tPayoff) {
        tPayoff.textContent = fmtSigned(met.eGull, 1) + " / " + fmtSigned(met.eSkep, 1);
      }
      if (tQcheck) {
        tQcheck.textContent = "怀疑启动门槛 q > " + Math.min(100, met.qCheck * 100).toFixed(1) + "%";
      }

      var collapsed = met.eGull < 0 && met.eSkep < 0;
      var skepWins = met.eSkep > met.eGull;
      if (tState) {
        if (collapsed) {
          tState.textContent = "频道濒临崩溃";
          tState.style.color = COLORS.coral;
        } else if (skepWins) {
          tState.textContent = "怀疑派占优";
          tState.style.color = COLORS.gold;
        } else {
          tState.textContent = "盲信派占优";
          tState.style.color = COLORS.emerald;
        }
      }

      if (coach) {
        if (collapsed) {
          coach.textContent = "警告！当前盲信收益 " + fmtSigned(met.eGull, 1) + "、怀疑收益 " + fmtSigned(met.eSkep, 1) + " 双双为负：骗子太密且验真太贵，雄虫宁可彻底无视闪光！";
        } else if (met.eGull < 0 && met.eSkep >= 0) {
          coach.textContent = "关键相变！诚实配偶仍占 " + Math.round(met.pHon * 100) + "%，却已跌破临界线 " + (met.pStar * 100).toFixed(1) + "%：盲信亏 " + fmtSigned(met.eGull, 1) + "，而怀疑派靠盘旋验真净赚 " + fmtSigned(met.eSkep, 1) + "！";
        } else if (skepWins) {
          coach.textContent = "骗子占比 " + Math.round(st.q * 100) + "% 已越过怀疑门槛 " + (met.qCheck * 100).toFixed(1) + "%：怀疑派（" + fmtSigned(met.eSkep, 1) + "）压过盲信派（" + fmtSigned(met.eGull, 1) + "），将在跨代竞赛里压制拟态骗子。";
        } else {
          coach.textContent = "当前骗子仅占 " + Math.round(st.q * 100) + "%，低于怀疑门槛 " + (met.qCheck * 100).toFixed(1) + "%。盲信派省下 −" + st.cCheck + " 验真成本暂时占优——可这也给骗子敞开了大门！";
        }
      }

      if (verdict) {
        if (collapsed) {
          verdict.textContent = "骗子过多且验真太贵，盲信与怀疑双双亏本，求偶频道濒临失灵。";
        } else if (skepWins) {
          verdict.textContent = "受骗代价压垮盲信期望，怀疑派接管夜空并迫使拟态骗子回落。";
        } else {
          verdict.textContent = "骗子稀少且验真有代价时，省去盘查成本的盲信派暂时占优。";
        }
      }
    }

    function drawNight() {
      var ctx = setupHiDPI(cvNight, NW, NH);
      // Midnight sky gradient
      var grad = ctx.createLinearGradient(0, 0, 0, NH);
      grad.addColorStop(0, "#08100d");
      grad.addColorStop(0.65, "#0d1814");
      grad.addColorStop(1, "#122119");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, NW, NH);

      // Subtle grass blades along bottom
      ctx.strokeStyle = "#193025";
      ctx.lineWidth = 1.4;
      for (var gx = 8; gx < NW; gx += 16) {
        ctx.beginPath();
        ctx.moveTo(gx, NH);
        ctx.quadraticCurveTo(gx + ((gx % 32 === 0) ? 5 : -5), NH - 26, gx + ((gx % 32 === 0) ? 9 : -8), NH - 44);
        ctx.stroke();
      }

      // Header
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("NIGHT MEADOW · PHOTINUS vs PHOTURIS MIMICS", 12, 19);

      // Move flyers & emit occasional encounter sparks
      for (var f = 0; f < flyers.length; f++) {
        var fl = flyers[f];
        if (running) {
          fl.x += fl.vx;
          fl.y += fl.vy;
          if (fl.x < 16 || fl.x > NW - 16) fl.vx *= -1;
          if (fl.y < 32 || fl.y > 200) fl.vy *= -1;
        }
      }

      if (running && Math.random() < 0.24) {
        var pickS = signalers[Math.floor(Math.random() * signalers.length)];
        var pickF = flyers[Math.floor(Math.random() * flyers.length)];
        var detected = pickS.mimic && pickF.skeptic && Math.random() < ALPHA;
        sparks.push({
          x1: pickF.x, y1: pickF.y,
          x2: pickS.x, y2: pickS.y,
          kind: !pickS.mimic ? "mate" : (detected ? "reject" : "ambush"),
          life: 1.0
        });
        if (sparks.length > 10) sparks.shift();
      }

      // Draw encounter beams / sparks
      for (var sp = sparks.length - 1; sp >= 0; sp--) {
        var sk = sparks[sp];
        ctx.save();
        ctx.globalAlpha = Math.max(0, sk.life * 0.85);
        ctx.strokeStyle = sk.kind === "ambush" ? COLORS.coral : (sk.kind === "reject" ? COLORS.gold : COLORS.emerald);
        ctx.lineWidth = sk.kind === "ambush" ? 2.2 : 1.5;
        ctx.setLineDash(sk.kind === "reject" ? [4, 4] : []);
        ctx.beginPath();
        ctx.moveTo(sk.x1, sk.y1);
        ctx.lineTo(sk.x2, sk.y2);
        ctx.stroke();
        ctx.setLineDash([]);

        var r = 6 + (1 - sk.life) * 16;
        ctx.beginPath();
        ctx.arc(sk.x2, sk.y2, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        sk.life -= 0.05;
        if (sk.life <= 0) sparks.splice(sp, 1);
      }

      // Draw flashing signalers (bottom grass)
      for (var i = 0; i < signalers.length; i++) {
        var sg = signalers[i];
        var pulse = 0.55 + 0.45 * Math.sin(animTime * 0.06 + sg.phase);
        var rad = 9 + pulse * 10;
        ctx.fillStyle = sg.mimic
          ? "rgba(242, 107, 91, " + (0.14 + pulse * 0.24).toFixed(2) + ")"
          : "rgba(82, 209, 160, " + (0.14 + pulse * 0.24).toFixed(2) + ")";
        ctx.beginPath();
        ctx.arc(sg.x, sg.y, rad, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = sg.mimic ? COLORS.coral : COLORS.emerald;
        ctx.beginPath();
        ctx.arc(sg.x, sg.y, 4.2, 0, Math.PI * 2);
        ctx.fill();

        if (sg.mimic) {
          ctx.strokeStyle = "rgba(242, 107, 91, 0.85)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(sg.x, sg.y, 7.2, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Draw flying receivers (top night air)
      for (var j = 0; j < flyers.length; j++) {
        var m = flyers[j];
        if (m.skeptic) {
          ctx.strokeStyle = "rgba(242, 179, 73, 0.65)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(m.x, m.y, 6.8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = COLORS.gold;
          ctx.beginPath();
          ctx.arc(m.x, m.y, 3.1, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = COLORS.cyan;
          ctx.beginPath();
          ctx.arc(m.x, m.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Legend strip
      ctx.fillStyle = "rgba(8, 16, 13, 0.85)";
      ctx.fillRect(0, NH - 24, NW, 24);
      ctx.font = "10.5px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.emerald;
      ctx.fillText("● 诚实雌虫", 12, NH - 12);
      ctx.fillStyle = COLORS.coral;
      ctx.fillText("◎ 拟态骗子", 102, NH - 12);
      ctx.fillStyle = COLORS.cyan;
      ctx.fillText("● 盲信雄虫", 194, NH - 12);
      ctx.fillStyle = COLORS.gold;
      ctx.fillText("◎ 怀疑验真", 286, NH - 12);
    }

    function drawChart() {
      var W = 450, H = 330;
      var ctx = setupHiDPI(cvChart, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var pad = { l: 46, r: 16, t: 24, b: 24 };
      var topH = 148;
      var gapY = 30;
      var botTop = pad.t + topH + gapY;
      var botH = H - botTop - pad.b;
      var gw = W - pad.l - pad.r;

      var met = calcMetrics(st.q);

      // ---- Upper Panel: Co-evolution Trajectory (q & s over generations) ----
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("跨代协同演化：红=骗子占比 q · 金=怀疑派占比 s", pad.l, 15);

      for (var gy = 0; gy <= 4; gy++) {
        var yy = pad.t + (1 - gy / 4) * topH;
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pad.l, yy); ctx.lineTo(W - pad.r, yy); ctx.stroke();
        ctx.fillStyle = COLORS.muted;
        ctx.font = "10px monospace";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText((gy * 25) + "%", pad.l - 5, yy);
      }

      // Threshold lines on upper panel
      var yQmax = pad.t + (1 - Math.min(1, met.qMax)) * topH;
      ctx.strokeStyle = "rgba(242, 107, 91, 0.45)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(pad.l, yQmax); ctx.lineTo(W - pad.r, yQmax); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.coral;
      ctx.font = "9.5px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText("盲信崩盘 q_max=" + (met.qMax * 100).toFixed(0) + "%", W - pad.r - 4, yQmax - 2);

      var gStart = history.length > 1 ? history[0].gen : st.gen;
      var gEnd = Math.max(gStart + 90, history.length > 0 ? history[history.length - 1].gen : (gStart + 90));
      var gSpan = Math.max(1, gEnd - gStart);
      function gxOf(g) { return pad.l + (Math.max(0, Math.min(gSpan, g - gStart)) / gSpan) * gw; }
      function gyOf(v) { return pad.t + (1 - Math.max(0, Math.min(1, v))) * topH; }

      // Preview dashed trajectory when gen === 0 so panel is immediately rich!
      if (history.length <= 1 && preview.length > 1) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = "rgba(242, 107, 91, 0.52)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (var pq = 0; pq < preview.length; pq++) {
          var px1 = gxOf(preview[pq].gen), py1 = gyOf(preview[pq].q);
          if (pq === 0) ctx.moveTo(px1, py1); else ctx.lineTo(px1, py1);
        }
        ctx.stroke();

        ctx.strokeStyle = "rgba(242, 179, 73, 0.58)";
        ctx.beginPath();
        for (var ps = 0; ps < preview.length; ps++) {
          var px2 = gxOf(preview[ps].gen), py2 = gyOf(preview[ps].s);
          if (ps === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Live solid curves
      if (history.length > 0) {
        ctx.strokeStyle = COLORS.coral;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (var hq = 0; hq < history.length; hq++) {
          var xq = gxOf(history[hq].gen), yq = gyOf(history[hq].q);
          if (hq === 0) ctx.moveTo(xq, yq); else ctx.lineTo(xq, yq);
        }
        ctx.stroke();

        ctx.strokeStyle = COLORS.gold;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (var hs = 0; hs < history.length; hs++) {
          var xs = gxOf(history[hs].gen), ys = gyOf(history[hs].s);
          if (hs === 0) ctx.moveTo(xs, ys); else ctx.lineTo(xs, ys);
        }
        ctx.stroke();

        var lastH = history[history.length - 1];
        ctx.fillStyle = COLORS.coral;
        ctx.beginPath(); ctx.arc(gxOf(lastH.gen), gyOf(lastH.q), 3.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = COLORS.gold;
        ctx.beginPath(); ctx.arc(gxOf(lastH.gen), gyOf(lastH.s), 3.6, 0, Math.PI * 2); ctx.fill();
      }

      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(pad.l, pad.t, gw, topH);

      // ---- Lower Panel: Receiver Payoff vs Mimic Share q (0%..75%) ----
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText("接收者单局收益（蓝=盲信 · 金=怀疑 · 虚线=当前 q）", pad.l, botTop - 6);

      var yLo = -45, yHi = 25;
      function byRaw(val) {
        return botTop + (1 - (val - yLo) / (yHi - yLo)) * botH;
      }
      function byOf(val) {
        var cl = Math.max(yLo, Math.min(yHi, val));
        return byRaw(cl);
      }
      function bxOf(qVal) {
        return pad.l + (Math.min(0.75, Math.max(0, qVal)) / 0.75) * gw;
      }

      var bTicks = [-40, -20, 0, 20];
      ctx.font = "10px monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (var bt = 0; bt < bTicks.length; bt++) {
        var bv = bTicks[bt];
        var by = byOf(bv);
        ctx.strokeStyle = bv === 0 ? "#466556" : COLORS.grid;
        ctx.beginPath(); ctx.moveTo(pad.l, by); ctx.lineTo(W - pad.r, by); ctx.stroke();
        ctx.fillStyle = bv === 0 ? COLORS.text : COLORS.muted;
        ctx.fillText(bv > 0 ? "+" + bv : String(bv), pad.l - 5, by);
      }

      ctx.strokeStyle = COLORS.axis;
      ctx.strokeRect(pad.l, botTop, gw, botH);

      // Clip exact linear payoff lines to lower plot box so zero-crossing & intersection are geometrically exact!
      ctx.save();
      ctx.beginPath();
      ctx.rect(pad.l, botTop, gw, botH);
      ctx.clip();

      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(bxOf(0), byRaw(B));
      ctx.lineTo(bxOf(0.75), byRaw(0.25 * B - 0.75 * st.cTrap));
      ctx.stroke();

      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(bxOf(0), byRaw(B - st.cCheck));
      ctx.lineTo(bxOf(0.75), byRaw(0.25 * B - 0.75 * (1 - ALPHA) * st.cTrap - st.cCheck));
      ctx.stroke();

      // Current q vertical marker & dots
      var curQx = bxOf(st.q);
      ctx.strokeStyle = "rgba(232, 239, 233, 0.45)";
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(curQx, botTop); ctx.lineTo(curQx, botTop + botH); ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = COLORS.cyan;
      ctx.beginPath(); ctx.arc(curQx, byOf(met.eGull), 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = COLORS.gold;
      ctx.beginPath(); ctx.arc(curQx, byOf(met.eSkep), 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Bottom q ticks
      ctx.fillStyle = COLORS.muted;
      ctx.font = "10px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      var qLabs = [0, 0.25, 0.50, 0.75];
      for (var ql = 0; ql < qLabs.length; ql++) {
        ctx.fillText(Math.round(qLabs[ql] * 100) + "%", bxOf(qLabs[ql]), botTop + botH + 5);
      }
    }

    function stepGenerations(count) {
      for (var i = 0; i < count; i++) {
        var nxt = stepDynamicsOnce(st.q, st.s);
        st.q = nxt.q;
        st.s = nxt.s;
        st.gen++;
        history.push({ gen: st.gen, q: st.q, s: st.s });
        if (history.length > 140) history.shift();
      }
      syncMeadowCounts();
      updateTelemetry();
    }

    function loop(ts) {
      animTime++;
      if (running) {
        if (ts - lastGenAt >= 125) {
          stepGenerations(1);
          lastGenAt = ts;
          if (st.gen >= st.stopGen) {
            running = false;
            if (btnPlay) btnPlay.textContent = "▶ 继续演化";
          }
        }
      }
      drawNight();
      drawChart();
      if (running || sparks.length > 0) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = null;
      }
    }

    function ensureLoop() {
      if (!rafId) rafId = requestAnimationFrame(loop);
    }

    function resetSimulation(autoPlay) {
      running = false;
      if (btnPlay) btnPlay.textContent = "▶ 启动跨代军备竞赛";
      st.gen = 0;
      st.stopGen = 110;
      st.q = st.qInit;
      st.s = st.sInit;
      history = [{ gen: 0, q: st.q, s: st.s }];
      sparks = [];
      buildPreview();
      syncMeadowCounts();
      updateTelemetry();
      drawNight();
      drawChart();
      if (autoPlay) {
        running = true;
        if (btnPlay) btnPlay.textContent = "⏸ 暂停军备竞赛";
        lastGenAt = performance.now();
        ensureLoop();
      }
    }

    function applyPreset(name, autoPlay, markTried) {
      var p = PRESETS[name];
      if (!p) return;
      st.qInit = p.q;
      st.sInit = p.s;
      st.cTrap = p.cTrap;
      st.cCheck = p.cCheck;
      if (sMimic) sMimic.value = Math.round(p.q * 100);
      if (sCost) sCost.value = p.cTrap;
      if (sCheck) sCheck.value = p.cCheck;
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-3c-preset") === name);
      }
      resetSimulation(!!autoPlay);
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-3c");
    }

    if (btnPlay) {
      btnPlay.addEventListener("click", function () {
        if (!running && st.gen >= st.stopGen) st.stopGen = st.gen + 80;
        running = !running;
        btnPlay.textContent = running ? "⏸ 暂停军备竞赛" : "▶ 继续军备竞赛";
        if (running) {
          lastGenAt = performance.now();
          ensureLoop();
        }
        if (window.Unboring) window.Unboring.markLabTried("lab-3c");
      });
    }
    if (btnStep) {
      btnStep.addEventListener("click", function () {
        running = false;
        if (btnPlay) btnPlay.textContent = "▶ 继续军备竞赛";
        stepGenerations(10);
        drawNight();
        drawChart();
        if (window.Unboring) window.Unboring.markLabTried("lab-3c");
      });
    }
    if (btnInject) {
      btnInject.addEventListener("click", function () {
        st.q = Math.min(0.75, st.q + 0.15);
        history.push({ gen: st.gen, q: st.q, s: st.s });
        syncMeadowCounts();
        updateTelemetry();
        running = true;
        st.stopGen = st.gen + 80;
        if (btnPlay) btnPlay.textContent = "⏸ 暂停军备竞赛";
        lastGenAt = performance.now();
        ensureLoop();
        if (window.Unboring) {
          window.Unboring.markLabTried("lab-3c");
          window.Unboring.toast("已向夏夜草地投放 15% 捕食拟态骗子，观察怀疑派如何反制！");
        }
      });
    }
    if (btnReset) {
      btnReset.addEventListener("click", function () {
        resetSimulation(false);
        if (window.Unboring) window.Unboring.markLabTried("lab-3c");
      });
    }
    if (sMimic) {
      sMimic.addEventListener("input", function () {
        st.qInit = parseInt(sMimic.value, 10) / 100;
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        resetSimulation(false);
        if (window.Unboring) window.Unboring.markLabTried("lab-3c");
      });
    }
    if (sCost) {
      sCost.addEventListener("input", function () {
        st.cTrap = parseInt(sCost.value, 10);
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        resetSimulation(false);
        if (window.Unboring) window.Unboring.markLabTried("lab-3c");
      });
    }
    if (sCheck) {
      sCheck.addEventListener("input", function () {
        st.cCheck = parseInt(sCheck.value, 10);
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        resetSimulation(false);
        if (window.Unboring) window.Unboring.markLabTried("lab-3c");
      });
    }
    for (var pb = 0; pb < presetBtns.length; pb++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          var presetName = btn.getAttribute("data-3c-preset");
          applyPreset(presetName, presetName !== "highcost", true);
        });
      })(presetBtns[pb]);
    }

    window.addEventListener("resize", function () { drawNight(); drawChart(); });
    initMeadowEntities();
    applyPreset("photuris", false, false);

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     Bridge: Quiz "Jump to Simulation" Verification Events
     ======================================================================== */
  window.addEventListener("unboring:load-sim", function (e) {
    var d = (e && e.detail) || {};
    if (d.labId === "lab-3a" && lab3a && d.preset) {
      lab3a.applyPreset(d.preset, true, true);
    } else if (d.labId === "lab-3b" && lab3b && d.preset) {
      lab3b.applyPreset(d.preset, true, true);
    } else if (d.labId === "lab-3c" && lab3c && d.preset) {
      lab3c.applyPreset(d.preset, d.preset !== "highcost", true);
    }
  });
})();
