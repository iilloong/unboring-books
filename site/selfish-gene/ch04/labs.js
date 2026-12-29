/* ==========================================================================
   《自私的基因》第 04 章 · 3 座实时亲缘与生育优化仿真仪
   - LAB 4A: 家族亲缘图谱与汉密尔顿天平（Pedigree r & n·r·B > C）
   - LAB 4B: 膜翅目单倍二倍体基因追踪仪（Diploid vs Haplodiploid & Polyandry）
   - LAB 4C: 拉克窝卵数优化器（Lack's Optimal Clutch Size W(k) = k·s(k)）
   ========================================================================== */
(function () {
  "use strict";

  var COLORS = {
    bg: "#0c1210",
    panel: "#141e1a",
    grid: "#1b2822",
    axis: "#4b6658",
    text: "#e2ece6",
    muted: "#8ea398",
    emerald: "#52d1a0",
    coral: "#f26b5b",
    gold: "#f2b349",
    purple: "#b78bfa",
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

  function repeatZero(count) {
    var out = "";
    for (var i = 0; i < count; i++) out += "0";
    return out;
  }

  function fmtSigned(n, digits) {
    var d = typeof digits === "number" ? digits : 2;
    if (n > 0.0001) return "+" + n.toFixed(d);
    if (n < -0.0001) return "−" + Math.abs(n).toFixed(d);
    return d > 0 ? "0." + repeatZero(d) : "0";
  }

  /* ========================================================================
     LAB 4A: Interactive Pedigree Graph & Hamilton Balance Scale
     ======================================================================== */
  var lab4a = (function () {
    var cv = document.getElementById("cv-4a");
    if (!cv) return null;

    var sB = document.getElementById("s4a-b");
    var sC = document.getElementById("s4a-c");
    var sN = document.getElementById("s4a-n");
    var oB = document.getElementById("o4a-b");
    var oC = document.getElementById("o4a-c");
    var oN = document.getElementById("o4a-n");

    var tR = document.getElementById("t4a-r");
    var tPaths = document.getElementById("t4a-paths");
    var tGain = document.getElementById("t4a-gain");
    var tExpr = document.getElementById("t4a-expr");
    var tNet = document.getElementById("t4a-net");
    var tVerdict = document.getElementById("t4a-verdict");
    var tNmin = document.getElementById("t4a-nmin");
    var tNminNote = document.getElementById("t4a-nmin-note");
    var coach = document.getElementById("coach-4a");
    var verdict = document.getElementById("verdict-4a");

    var presetBtns = document.querySelectorAll("[data-4a-preset]");
    var relBtns = document.querySelectorAll("[data-4a-rel]");

    var W = 800, H = 360;

    // 4-generation pedigree nodes (left panel x: 24..468)
    var NODES = {
      gf:       { id: "gf",       x: 162, y: 54,  label: "祖父",   sub: "G1", relKey: "uncle",   directRel: "grandparent" },
      gm:       { id: "gm",       x: 256, y: 54,  label: "祖母",   sub: "G1", relKey: "uncle",   directRel: "grandmother" },
      extp:     { id: "extp",     x: 68,  y: 132, label: "异父/母", sub: "G2", relKey: null,     directRel: null },
      father:   { id: "father",   x: 162, y: 132, label: "父亲",   sub: "G2", relKey: "parent",  directRel: "parent" },
      mother:   { id: "mother",   x: 256, y: 132, label: "母亲",   sub: "G2", relKey: "parent",  directRel: "mother" },
      uncle:    { id: "uncle",    x: 368, y: 132, label: "叔父",   sub: "G2", relKey: "uncle",   directRel: "uncle" },
      halfsib:  { id: "halfsib",  x: 68,  y: 222, label: "半同胞", sub: "G3", relKey: "halfsib", directRel: "halfsib" },
      twin:     { id: "twin",     x: 138, y: 222, label: "同卵孪生", sub: "G3", relKey: "twin",   directRel: "twin" },
      ego:      { id: "ego",      x: 210, y: 222, label: "我",     sub: "焦点", relKey: null,    directRel: null },
      fullsib:  { id: "fullsib",  x: 288, y: 222, label: "全同胞", sub: "G3", relKey: "fullsib", directRel: "fullsib" },
      cousin:   { id: "cousin",   x: 368, y: 222, label: "堂表亲", sub: "G3", relKey: "cousin",  directRel: "cousin" },
      stranger: { id: "stranger", x: 438, y: 222, label: "陌生人", sub: "外群", relKey: "stranger", directRel: "stranger" },
      child:    { id: "child",    x: 210, y: 294, label: "子女",   sub: "G4", relKey: "parent",  directRel: "child" }
    };

    // Base structural edges of pedigree
    var BASE_EDGES = [
      ["gf", "father"], ["gm", "father"],
      ["gf", "uncle"],  ["gm", "uncle"],
      ["extp", "halfsib"], ["father", "halfsib"],
      ["father", "ego"], ["mother", "ego"],
      ["father", "fullsib"], ["mother", "fullsib"],
      ["ego", "twin"],
      ["uncle", "cousin"],
      ["ego", "child"]
    ];

    var RELS = {
      twin: {
        name: "同卵双胞胎",
        r: 1.0,
        targetNode: "twin",
        btnKey: "twin",
        pathDesc: "同一受精卵分裂（100% 核基因）",
        formula: "同卵克隆分裂 ⇒ r = 1.000",
        paths: [
          { nodes: ["ego", "twin"], color: "#52d1a0", stepLabel: "×1" }
        ]
      },
      parent: {
        name: "父母 / 子女",
        r: 0.5,
        targetNode: "father",
        btnKey: "parent",
        pathDesc: "1 条 L=1 直系路径",
        formula: "1 条直系减数分裂：(1/2)^1 = 0.500",
        paths: [
          { nodes: ["ego", "father"], color: "#5eb8e8", stepLabel: "×½" }
        ]
      },
      mother: {
        name: "母亲（父母/子女）",
        r: 0.5,
        targetNode: "mother",
        btnKey: "parent",
        pathDesc: "1 条 L=1 直系路径",
        formula: "1 条母系减数分裂：(1/2)^1 = 0.500",
        paths: [
          { nodes: ["ego", "mother"], color: "#f2b349", stepLabel: "×½" }
        ]
      },
      child: {
        name: "子女（父母/子女）",
        r: 0.5,
        targetNode: "child",
        btnKey: "parent",
        pathDesc: "1 条 L=1 直系路径",
        formula: "1 条亲子传递路径：(1/2)^1 = 0.500",
        paths: [
          { nodes: ["ego", "child"], color: "#5eb8e8", stepLabel: "×½" }
        ]
      },
      fullsib: {
        name: "全同胞兄弟姐妹",
        r: 0.5,
        targetNode: "fullsib",
        btnKey: "fullsib",
        pathDesc: "2 条 L=2 路径（经父 + 经母）",
        formula: "经父 (1/2)^2 + 经母 (1/2)^2 = 0.25 + 0.25 = 0.500",
        paths: [
          { nodes: ["ego", "father", "fullsib"], color: "#5eb8e8", stepLabel: "×½" },
          { nodes: ["ego", "mother", "fullsib"], color: "#f2b349", stepLabel: "×½" }
        ]
      },
      halfsib: {
        name: "半同胞",
        r: 0.25,
        targetNode: "halfsib",
        btnKey: "halfsib",
        pathDesc: "1 条 L=2 路径（仅共享单亲）",
        formula: "仅经共同父亲：(1/2)^2 = 0.250",
        paths: [
          { nodes: ["ego", "father", "halfsib"], color: "#5eb8e8", stepLabel: "×½" }
        ]
      },
      uncle: {
        name: "叔侄（祖孙/叔侄）",
        r: 0.25,
        targetNode: "uncle",
        btnKey: "uncle",
        pathDesc: "2 条 L=3 路径（经祖父 + 经祖母）",
        formula: "经祖父 (1/2)^3 + 经祖母 (1/2)^3 = 0.125 + 0.125 = 0.250",
        paths: [
          { nodes: ["ego", "father", "gf", "uncle"], color: "#5eb8e8", stepLabel: "×½" },
          { nodes: ["ego", "father", "gm", "uncle"], color: "#f2b349", stepLabel: "×½" }
        ]
      },
      grandparent: {
        name: "祖父（祖孙/叔侄）",
        r: 0.25,
        targetNode: "gf",
        btnKey: "uncle",
        pathDesc: "1 条 L=2 隔代路径",
        formula: "隔代直系传递（经父至祖父）：(1/2)^2 = 0.250",
        paths: [
          { nodes: ["ego", "father", "gf"], color: "#5eb8e8", stepLabel: "×½" }
        ]
      },
      grandmother: {
        name: "祖母（祖孙/叔侄）",
        r: 0.25,
        targetNode: "gm",
        btnKey: "uncle",
        pathDesc: "1 条 L=2 隔代路径",
        formula: "隔代直系传递（经父至祖母）：(1/2)^2 = 0.250",
        paths: [
          { nodes: ["ego", "father", "gm"], color: "#f2b349", stepLabel: "×½" }
        ]
      },
      cousin: {
        name: "堂表亲",
        r: 0.125,
        targetNode: "cousin",
        btnKey: "cousin",
        pathDesc: "2 条 L=4 路径（经祖父 + 经祖母）",
        formula: "经祖父 (1/2)^4 + 经祖母 (1/2)^4 = 1/16 + 1/16 = 0.125",
        paths: [
          { nodes: ["ego", "father", "gf", "uncle", "cousin"], color: "#5eb8e8", stepLabel: "×½" },
          { nodes: ["ego", "father", "gm", "uncle", "cousin"], color: "#f2b349", stepLabel: "×½" }
        ]
      },
      stranger: {
        name: "无血缘陌生人",
        r: 0.0,
        targetNode: "stranger",
        btnKey: "stranger",
        pathDesc: "0 条近期共同祖先路径",
        formula: "无近期共祖血缘路径 ⇒ r = 0.000",
        paths: []
      }
    };

    var PRESETS = {
      haldane:    { rel: "fullsib",  B: 1.0, C: 1.0, n: 2, note: "haldane" },
      squirrel:   { rel: "fullsib",  B: 0.5, C: 0.4, n: 4, note: "squirrel" },
      cousins8:   { rel: "cousin",   B: 1.0, C: 1.0, n: 8, note: "cousins8" },
      stranger:   { rel: "stranger", B: 2.0, C: 0.5, n: 10, note: "stranger" },
      q1_one_bro: { rel: "fullsib",  B: 1.0, C: 1.0, n: 1, note: "q1" },
      q4_cuckoo:  { rel: "stranger", B: 2.5, C: 1.2, n: 1, note: "cuckoo" }
    };

    var st = { rel: "fullsib", B: 1.0, C: 1.0, n: 2, presetTag: "haldane" };

    function syncRelButtons(btnKey) {
      for (var i = 0; i < relBtns.length; i++) {
        relBtns[i].classList.toggle("active", relBtns[i].getAttribute("data-4a-rel") === btnKey);
      }
    }

    function draw() {
      var relObj = RELS[st.rel] || RELS.fullsib;
      var r = relObj.r;
      var gain = st.n * r * st.B;
      var net = gain - st.C;
      var eps = 0.004;
      var status = net > eps ? "spread" : (net < -eps ? "fail" : "edge");

      // Sync readouts
      if (oB) oB.textContent = st.B.toFixed(1);
      if (oC) oC.textContent = st.C.toFixed(1);
      if (oN) oN.textContent = st.n + " 位";

      if (tR) tR.textContent = r.toFixed(3);
      if (tPaths) tPaths.textContent = relObj.pathDesc;
      if (tGain) tGain.textContent = "+" + gain.toFixed(2);
      if (tExpr) tExpr.textContent = st.n + " × " + r.toFixed(3) + " × " + st.B.toFixed(1);
      if (tNet) {
        tNet.textContent = fmtSigned(net, 2);
        tNet.style.color = status === "spread" ? COLORS.emerald : (status === "fail" ? COLORS.coral : COLORS.gold);
      }
      if (tVerdict) {
        tVerdict.textContent = status === "spread" ? "n·r·B > C：利他基因扩散" : (status === "fail" ? "n·r·B < C：利他基因淘汰" : "n·r·B = C：刚好临界打平");
      }
      if (tNmin) {
        if (r <= 0) {
          tNmin.textContent = "∞（无解）";
          if (tNminNote) tNminNote.textContent = "零血缘无法靠亲缘选择回本";
        } else {
          var nCrit = st.C / (r * st.B);
          tNmin.textContent = "> " + nCrit.toFixed(1) + " 位";
          if (tNminNote) tNminNote.textContent = "当前 n=" + st.n + " 位（" + (st.n > nCrit + 1e-6 ? "已跨过门槛" : (Math.abs(st.n - nCrit) < 0.01 ? "正好踩线" : "尚未够本")) + "）";
        }
      }

      if (coach) {
        if (st.presetTag === "cuckoo") {
          coach.textContent = "杜鹃骗局核算：大苇莺付出重度育雏损耗 C=1.2，把巨婴杜鹃养大（B=2.5），但因为血缘 r=0，广义适合度净亏 −1.20！亲鸟继续喂食只因它盲从「喂我巢里张嘴雏鸟」的统计捷径。";
        } else if (st.presetTag === "squirrel") {
          coach.textContent = "贝氏地松鼠雌性留守在姐妹与母女群中（r=0.50，n=4）：虽冒着 C=0.4 风险鸣警，但 4 位近亲合赚 +1.00，净值 +0.60 稳赚不赔！试试把亲属切换成「陌生人」，这就是离家雄松鼠沉默的原因。";
        } else if (r === 0) {
          coach.textContent = "当前目标为无血缘陌生人（r=0）：无论把单人收益 B 拖到 3.0 还是把人数拉到 12 位，加权收益始终锁死在 0.00！纯亲缘选择无法解释陌生人合作（留到第 07 站互惠博弈揭晓）。";
        } else if (status === "edge") {
          coach.textContent = "正好踩在汉密尔顿临界线上（n·r·B = C = " + st.C.toFixed(1) + "）！把受益人数 n 减 1 位立刻净亏淘汰，加 1 位就净赚扩散——这正是霍尔丹酒吧算账的精确边界。";
        } else if (status === "spread") {
          coach.textContent = "天平倒向翡翠绿！面对 " + st.n + " 位" + relObj.name + "（r=" + r.toFixed(3) + "），基因总收益 +" + gain.toFixed(2) + " 压过自身代价 " + st.C.toFixed(1) + "，利他突变体将在种群中稳步扩张。";
        } else {
          coach.textContent = "天平倒向珊瑚红！面对 " + st.n + " 位" + relObj.name + "，血缘加权收益仅 +" + gain.toFixed(2) + "，低于自身代价 " + st.C.toFixed(1) + "（净亏 " + fmtSigned(net, 2) + "），该牺牲基因会被自然选择淘汰。";
        }
      }

      if (verdict) {
        if (r === 0) {
          verdict.textContent = "零血缘下亲缘加权收益恒为零，单靠亲缘选择无法推动对陌生人的牺牲。";
        } else if (status === "spread") {
          verdict.textContent = "净值 " + fmtSigned(net, 2) + " 跨过 rB > C 门槛，基因拷贝总账净赚，利他扩散。";
        } else if (status === "edge") {
          verdict.textContent = "恰好踩在 rB = C 收支临界线，只要再多救一位同血缘亲属天平即刻反转。";
        } else {
          verdict.textContent = "净值 " + fmtSigned(net, 2) + " 未过门槛，即便血缘亲近，救得不够多依然会被淘汰。";
        }
      }

      // ---- Draw Canvas ----
      var ctx = setupHiDPI(cv, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var splitX = 486;

      // Subtle panel divider
      ctx.strokeStyle = "#22322b";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(splitX, 14);
      ctx.lineTo(splitX, H - 14);
      ctx.stroke();

      // ---- LEFT PANEL: Pedigree Tree ----
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("PEDIGREE PATH GRAPH · 点击任意亲属节点切换", 16, 22);

      // Generation horizontal guide rows
      var genRows = [
        { y: 54,  tag: "G1" },
        { y: 132, tag: "G2" },
        { y: 222, tag: "G3" },
        { y: 294, tag: "G4" }
      ];
      ctx.font = "10px monospace";
      for (var gr = 0; gr < genRows.length; gr++) {
        ctx.strokeStyle = "rgba(42, 60, 51, 0.45)";
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.moveTo(36, genRows[gr].y);
        ctx.lineTo(splitX - 14, genRows[gr].y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#546b5f";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(genRows[gr].tag, 12, genRows[gr].y);
      }

      // Draw dim base edges
      ctx.strokeStyle = "#2a3b33";
      ctx.lineWidth = 1.6;
      for (var e = 0; e < BASE_EDGES.length; e++) {
        var n1 = NODES[BASE_EDGES[e][0]];
        var n2 = NODES[BASE_EDGES[e][1]];
        ctx.beginPath();
        ctx.moveTo(n1.x, n1.y);
        ctx.lineTo(n2.x, n2.y);
        ctx.stroke();
      }

      // Draw highlighted active inheritance paths
      var activeNodeSet = { ego: true };
      activeNodeSet[relObj.targetNode] = true;
      for (var p = 0; p < relObj.paths.length; p++) {
        var path = relObj.paths[p];
        var off = relObj.paths.length > 1 ? (p === 0 ? -3 : 3) : 0;
        ctx.strokeStyle = path.color;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        for (var k = 0; k < path.nodes.length; k++) {
          var nd = NODES[path.nodes[k]];
          activeNodeSet[nd.id] = true;
          if (k === 0) ctx.moveTo(nd.x + off, nd.y);
          else ctx.lineTo(nd.x + off, nd.y);
        }
        ctx.stroke();

        // Step 1/2 badges on midpoints
        for (var s = 0; s < path.nodes.length - 1; s++) {
          var a = NODES[path.nodes[s]];
          var b = NODES[path.nodes[s + 1]];
          var mx = (a.x + b.x) / 2 + off * 2.2;
          var my = (a.y + b.y) / 2;
          ctx.fillStyle = COLORS.bg;
          ctx.strokeStyle = path.color;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(mx, my, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = path.color;
          ctx.font = "bold 9px monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(path.stepLabel, mx, my + 0.5);
        }
      }

      // Draw all nodes
      var nodeKeys = Object.keys(NODES);
      for (var ni = 0; ni < nodeKeys.length; ni++) {
        var node = NODES[nodeKeys[ni]];
        var isEgo = node.id === "ego";
        var isTarget = node.id === relObj.targetNode;
        var isOnPath = !!activeNodeSet[node.id];
        var radius = (isEgo || isTarget) ? 19.5 : 16.5;

        if (isEgo || isTarget) {
          ctx.strokeStyle = isEgo ? "rgba(242, 179, 73, 0.35)" : (r > 0 ? "rgba(82, 209, 160, 0.38)" : "rgba(242, 107, 91, 0.38)");
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(node.x, node.y, radius + 3, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = isEgo ? "#292313" : (isTarget ? (r > 0 ? "#122b22" : "#2c1716") : (isOnPath ? "#16262e" : "#131c18"));
        ctx.strokeStyle = isEgo ? COLORS.gold : (isTarget ? (r > 0 ? COLORS.emerald : COLORS.coral) : (isOnPath ? COLORS.cyan : "#394d43"));
        ctx.lineWidth = (isEgo || isTarget) ? 2.4 : 1.4;
        ctx.beginPath();
        ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = (isEgo || isTarget || isOnPath) ? COLORS.text : "#8da095";
        ctx.font = (isEgo || isTarget) ? "bold 11px sans-serif" : "10.5px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(node.label, node.x, node.y);
      }

      // Formula banner at bottom of left panel
      ctx.fillStyle = "#131d19";
      ctx.strokeStyle = "#293c33";
      ctx.lineWidth = 1;
      ctx.fillRect(14, H - 38, splitX - 28, 28);
      ctx.strokeRect(14, H - 38, splitX - 28, 28);
      ctx.fillStyle = COLORS.cyan;
      ctx.font = "bold 11.5px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(relObj.formula, 14 + (splitX - 28) / 2, H - 24);

      // ---- RIGHT PANEL: Hamilton Balance Scale ----
      var rx = splitX + 16;
      var rw = W - rx - 16;
      var cx = rx + rw / 2;

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("HAMILTON BALANCE · n·r·B vs C", rx, 22);

      // Scale verdict pill
      var badgeText = status === "spread" ? "rB > C · 利他基因扩散 ✓" : (status === "fail" ? "rB < C · 利他基因淘汰 ✕" : "rB = C · 刚好临界平衡 ⚖");
      var badgeColor = status === "spread" ? COLORS.emerald : (status === "fail" ? COLORS.coral : COLORS.gold);
      ctx.fillStyle = status === "spread" ? "rgba(82,209,160,0.14)" : (status === "fail" ? "rgba(242,107,91,0.14)" : "rgba(242,179,73,0.14)");
      ctx.strokeStyle = badgeColor;
      ctx.lineWidth = 1.3;
      ctx.fillRect(rx + 18, 34, rw - 36, 28);
      ctx.strokeRect(rx + 18, 34, rw - 36, 28);
      ctx.fillStyle = badgeColor;
      ctx.font = "bold 12.5px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(badgeText, cx, 48);

      // Fulcrum & beam geometry
      // Left pan = gain (n*r*B); Right pan = cost (C). Heavier side tilts down!
      var tiltRaw = Math.max(-1, Math.min(1, (st.C - gain) / Math.max(1.2, Math.max(gain, st.C))));
      var angle = tiltRaw * 0.28; // positive angle -> right down (cost wins); negative -> left down (gain wins)
      var pivotX = cx, pivotY = 128;
      var arm = 94;

      // Pedestal
      ctx.fillStyle = "#22312a";
      ctx.strokeStyle = "#486356";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pivotX - 24, 246);
      ctx.lineTo(pivotX + 24, 246);
      ctx.lineTo(pivotX + 6, pivotY + 6);
      ctx.lineTo(pivotX - 6, pivotY + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillRect(pivotX - 54, 246, 108, 7);

      // Beam
      var lx = pivotX - Math.cos(angle) * arm;
      var ly = pivotY - Math.sin(angle) * arm;
      var rxp = pivotX + Math.cos(angle) * arm;
      var ryp = pivotY + Math.sin(angle) * arm;

      ctx.strokeStyle = "#c9d8cf";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(rxp, ryp);
      ctx.stroke();

      // Center pivot jewel
      ctx.fillStyle = badgeColor;
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 6, 0, Math.PI * 2);
      ctx.fill();

      // Helper to draw hanging pan with weight blocks
      function drawPan(px, py, col, title, valNum, weightScale) {
        var panY = py + 58;
        ctx.strokeStyle = "rgba(201, 216, 207, 0.5)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px, py); ctx.lineTo(px - 28, panY);
        ctx.moveTo(px, py); ctx.lineTo(px + 28, panY);
        ctx.stroke();

        // Pan plate
        ctx.fillStyle = "#1b2822";
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px - 34, panY);
        ctx.lineTo(px + 34, panY);
        ctx.lineTo(px + 26, panY + 9);
        ctx.lineTo(px - 26, panY + 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Stacked visual mass bar proportional to weight
        var barH = Math.min(44, Math.max(4, weightScale * 18));
        if (valNum > 0.001) {
          ctx.fillStyle = col;
          ctx.globalAlpha = 0.85;
          ctx.fillRect(px - 18, panY - barH - 2, 36, barH);
          ctx.globalAlpha = 1;
        }

        // Value & caption below pan
        ctx.fillStyle = col;
        ctx.font = "bold 14px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(valNum.toFixed(2), px, panY + 13);
        ctx.fillStyle = COLORS.muted;
        ctx.font = "11px sans-serif";
        ctx.fillText(title, px, panY + 31);
      }

      drawPan(lx, ly, COLORS.emerald, "亲缘收益 n·r·B", gain, gain);
      drawPan(rxp, ryp, COLORS.coral, "自身代价 C", st.C, st.C);

      // Net Difference Horizontal Meter at bottom right
      var barX = rx + 10, barY = 294, barW = rw - 20, barH = 14;
      ctx.fillStyle = "#15201b";
      ctx.strokeStyle = "#31463c";
      ctx.lineWidth = 1;
      ctx.fillRect(barX, barY, barW, barH);
      ctx.strokeRect(barX, barY, barW, barH);

      var midX = barX + barW / 2;
      var maxSpan = Math.max(2.0, Math.abs(net) * 1.25);
      var fillW = (net / maxSpan) * (barW / 2 - 4);
      ctx.fillStyle = badgeColor;
      if (fillW >= 0) {
        ctx.fillRect(midX, barY + 2, fillW, barH - 4);
      } else {
        ctx.fillRect(midX + fillW, barY + 2, -fillW, barH - 4);
      }
      ctx.strokeStyle = "#dbe7e0";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(midX, barY - 3);
      ctx.lineTo(midX, barY + barH + 3);
      ctx.stroke();

      ctx.fillStyle = COLORS.muted;
      ctx.font = "10.5px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("净亏淘汰", barX, barY + 19);
      ctx.textAlign = "center";
      ctx.fillStyle = badgeColor;
      ctx.fillText("净值 " + fmtSigned(net, 2), midX, barY + 19);
      ctx.textAlign = "right";
      ctx.fillStyle = COLORS.muted;
      ctx.fillText("净赚扩散", barX + barW, barY + 19);
    }

    function selectRel(relKey, markTried) {
      if (!RELS[relKey]) return;
      st.rel = relKey;
      st.presetTag = "";
      syncRelButtons(RELS[relKey].btnKey);
      for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
      draw();
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-4a");
    }

    function applyPreset(name, markTried) {
      var cfg = PRESETS[name];
      if (!cfg) return;
      st.rel = cfg.rel;
      st.B = cfg.B;
      st.C = cfg.C;
      st.n = cfg.n;
      st.presetTag = cfg.note || "";
      if (sB) sB.value = cfg.B;
      if (sC) sC.value = cfg.C;
      if (sN) sN.value = cfg.n;
      syncRelButtons(RELS[cfg.rel].btnKey);
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-4a-preset") === name);
      }
      draw();
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-4a");
    }

    // Canvas hit-testing for clicking pedigree nodes
    function findHitNode(evt) {
      var rect = cv.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      var x = (evt.clientX - rect.left) * (W / rect.width);
      var y = (evt.clientY - rect.top) * (H / rect.height);
      var keys = Object.keys(NODES);
      for (var i = 0; i < keys.length; i++) {
        var nd = NODES[keys[i]];
        if (!nd.directRel) continue;
        var dx = x - nd.x, dy = y - nd.y;
        if (dx * dx + dy * dy <= 24 * 24) return nd;
      }
      return null;
    }

    cv.addEventListener("click", function (evt) {
      var hit = findHitNode(evt);
      if (hit && hit.directRel) {
        selectRel(hit.directRel, true);
      }
    });
    cv.addEventListener("mousemove", function (evt) {
      var hit = findHitNode(evt);
      cv.style.cursor = hit ? "pointer" : "default";
    });

    function bindRange(el, key, isInt) {
      if (!el) return;
      el.addEventListener("input", function () {
        st[key] = isInt ? parseInt(el.value, 10) : parseFloat(el.value);
        st.presetTag = "";
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        draw();
        if (window.Unboring) window.Unboring.markLabTried("lab-4a");
      });
    }
    bindRange(sB, "B", false);
    bindRange(sC, "C", false);
    bindRange(sN, "n", true);

    for (var i = 0; i < relBtns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          selectRel(btn.getAttribute("data-4a-rel"), true);
        });
      })(relBtns[i]);
    }
    for (var j = 0; j < presetBtns.length; j++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-4a-preset"), true);
        });
      })(presetBtns[j]);
    }

    window.addEventListener("resize", draw);
    applyPreset("haldane", false);

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     LAB 4B: Haplodiploid Gene Tracker & Polyandry Decay
     ======================================================================== */
  var lab4b = (function () {
    var cv = document.getElementById("cv-4b");
    if (!cv) return null;

    var sK = document.getElementById("s4b-k");
    var oK = document.getElementById("o4b-k");
    var tRsis = document.getElementById("t4b-rsis");
    var tFormula = document.getElementById("t4b-formula");
    var tDiff = document.getElementById("t4b-diff");
    var tDiffNote = document.getElementById("t4b-diff-note");
    var tSameP = document.getElementById("t4b-samep");
    var tPcontrib = document.getElementById("t4b-pcontrib");
    var tPolice = document.getElementById("t4b-police");
    var tPoliceSub = document.getElementById("t4b-police-sub");
    var coach = document.getElementById("coach-4b");
    var verdict = document.getElementById("verdict-4b");
    var presetBtns = document.querySelectorAll("[data-4b-preset]");

    var W = 800, H = 360;
    var st = { k: 1 };
    var PRESETS = { mono: 1, diandry: 2, honeybee: 10 };
    var DRONE_PALETTE = ["#5eb8e8", "#f2b349", "#b78bfa", "#f26b5b", "#52d1a0", "#e685b5", "#7dd3fc", "#fbbf24", "#c084fc", "#fb7185"];

    function drawChromPair(ctx, x, y, c1, c2, label, sub) {
      ctx.fillStyle = c1;
      ctx.fillRect(x - 10, y - 16, 8, 32);
      ctx.fillStyle = c2;
      ctx.fillRect(x + 2, y - 16, 8, 32);
      ctx.strokeStyle = "#31463c";
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 10, y - 16, 8, 32);
      ctx.strokeRect(x + 2, y - 16, 8, 32);
      ctx.fillStyle = COLORS.text;
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(label, x, y - 20);
      if (sub) {
        ctx.fillStyle = COLORS.muted;
        ctx.font = "10px monospace";
        ctx.textBaseline = "top";
        ctx.fillText(sub, x, y + 20);
      }
    }

    function draw() {
      var k = st.k;
      var patShare = 0.50 / k;
      var matShare = 0.25;
      var rSis = matShare + patShare;
      var diff = rSis - 0.50;
      var rNephew = 0.125 + 0.25 / k;
      var rBro = 0.25;

      if (oK) oK.textContent = k + " 只雄蜂";
      if (tRsis) {
        tRsis.textContent = rSis.toFixed(3);
        tRsis.style.color = rSis > 0.501 ? COLORS.emerald : (rSis < 0.499 ? COLORS.coral : COLORS.gold);
      }
      if (tFormula) tFormula.textContent = "0.25 母系 + " + patShare.toFixed(3) + " 父系";
      if (tDiff) {
        tDiff.textContent = fmtSigned(diff, 3);
        tDiff.style.color = diff > 0.001 ? COLORS.emerald : (diff < -0.001 ? COLORS.coral : COLORS.gold);
      }
      if (tDiffNote) {
        if (k === 1) tDiffNote.textContent = "超级姐妹红利（胜过生女儿）";
        else if (k === 2) tDiffNote.textContent = "红利归零（与亲生女儿持平）";
        else tDiffNote.textContent = "低于生女儿 0.50 基准！";
      }
      if (tSameP) tSameP.textContent = (100 / k).toFixed(k === 1 || k === 2 || k === 4 || k === 5 || k === 10 ? 0 : 1) + "%";
      if (tPcontrib) tPcontrib.textContent = "父系共享贡献 " + patShare.toFixed(3);
      if (tPolice) {
        if (k === 1) {
          tPolice.textContent = "偏护姐妹儿子";
          tPolice.style.color = COLORS.purple;
        } else if (k === 2) {
          tPolice.textContent = "警治临界翻转";
          tPolice.style.color = COLORS.gold;
        } else {
          tPolice.textContent = "触发工蜂互查警治";
          tPolice.style.color = COLORS.emerald;
        }
      }
      if (tPoliceSub) {
        tPoliceSub.textContent = "外甥 " + rNephew.toFixed(3) + (rNephew > rBro + 0.001 ? " > " : (rNephew < rBro - 0.001 ? " < " : " = ")) + "蜂后子 0.250";
      }

      if (coach) {
        if (k === 1) {
          coach.textContent = "单雄交配（k=1）：单倍体雄蜂传出的精子 100% 相同，令两只全姐妹平均共享 0.75 基因，远超自己生女儿的 0.50！这是真社会性起源的「单配偶窗口」。";
        } else if (k === 2) {
          coach.textContent = "临界点（k=2）：蜂后多交配 1 只雄蜂，同父概率立刻腰斩到 50%，姐妹平均血缘跌回 0.50——单倍二倍体的纯姐妹红利瞬间清零！继续往右拉到 k=10。";
        } else {
          coach.textContent = "多雄交配（k=" + k + "）：姐妹血缘已跌到 " + rSis.toFixed(3) + "（低于生女儿的 0.50），但看右侧紫线：同伴外甥血缘仅 " + rNephew.toFixed(3) + "，低于蜂后儿子 0.250，于是工蜂互相吃掉同伴私生卵以维稳！";
        }
      }
      if (verdict) {
        if (k === 1) verdict.textContent = "单雄交配造就 r=0.75 姐妹红利，帮膜翅目跨过真社会性门槛。";
        else if (k === 2) verdict.textContent = "只要交配 2 只雄蜂，r=0.75 姐妹红利便彻底归零并抵达警治临界点。";
        else verdict.textContent = "k=" + k + " 时姐妹血缘跌至 " + rSis.toFixed(2) + "，蜂巢靠工蜂相互警治维持蜂后独享生育。";
      }

      // ---- Draw Canvas ----
      var ctx = setupHiDPI(cv, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      // Column dividers: Col 1 (0..225 Diploid), Col 2 (225..505 Haplodiploid), Col 3 (505..800 Curve)
      var c1End = 224, c2End = 506;
      ctx.strokeStyle = "#22322b";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(c1End, 14); ctx.lineTo(c1End, H - 14);
      ctx.moveTo(c2End, 14); ctx.lineTo(c2End, H - 14);
      ctx.stroke();

      // ---- ZONE 1: Diploid Control (Mammals) ----
      ctx.fillStyle = COLORS.muted;
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("对照组 · 二倍体 (2n)", 14, 22);

      drawChromPair(ctx, 64, 78, "#5eb8e8", "#2d607c", "父 (2n)", "随机 50%");
      drawChromPair(ctx, 160, 78, "#f26b5b", "#9a4238", "母 (2n)", "随机 50%");

      // Meiosis dashed lines to two sisters
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "#5eb8e8";
      ctx.beginPath();
      ctx.moveTo(64, 108); ctx.lineTo(64, 184);
      ctx.moveTo(64, 108); ctx.lineTo(160, 184);
      ctx.stroke();
      ctx.strokeStyle = "#f26b5b";
      ctx.beginPath();
      ctx.moveTo(160, 108); ctx.lineTo(64, 184);
      ctx.moveTo(160, 108); ctx.lineTo(160, 184);
      ctx.stroke();
      ctx.setLineDash([]);

      drawChromPair(ctx, 64, 214, "#5eb8e8", "#f26b5b", "姐妹 A", "2n");
      drawChromPair(ctx, 160, 214, "#2d607c", "#f26b5b", "姐妹 B", "2n");

      // Diploid stacked breakdown bar
      var dBarX = 24, dBarY = 278, dBarW = 176, dBarH = 22;
      ctx.fillStyle = "#141f1a";
      ctx.fillRect(dBarX, dBarY, dBarW, dBarH);
      ctx.fillStyle = "#5eb8e8";
      ctx.fillRect(dBarX, dBarY, dBarW * 0.25, dBarH);
      ctx.fillStyle = "#f26b5b";
      ctx.fillRect(dBarX + dBarW * 0.25, dBarY, dBarW * 0.25, dBarH);
      ctx.strokeStyle = "#3a4f44";
      ctx.strokeRect(dBarX, dBarY, dBarW, dBarH);

      ctx.fillStyle = COLORS.text;
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText("姐妹 r = 0.25 + 0.25 = 0.50", dBarX + dBarW / 2, dBarY + 28);
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px sans-serif";
      ctx.fillText("与亲生女儿 (0.50) 持平", dBarX + dBarW / 2, dBarY + 46);

      // ---- ZONE 2: Haplodiploid Hymenoptera ----
      ctx.fillStyle = COLORS.emerald;
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("膜翅目 · 单倍二倍体 (父 1n / 母 2n)", c1End + 14, 22);

      // Draw k haploid drones on top-left of Zone 2
      var droneCenterX = c1End + 82;
      var droneY = 78;
      if (k === 1) {
        // Single glowing haploid chromosome
        ctx.fillStyle = COLORS.cyan;
        ctx.fillRect(droneCenterX - 6, droneY - 16, 12, 32);
        ctx.strokeStyle = "#c8ecff";
        ctx.lineWidth = 1.6;
        ctx.strokeRect(droneCenterX - 6, droneY - 16, 12, 32);
        ctx.fillStyle = COLORS.text;
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText("单雄蜂 (1n)", droneCenterX, droneY - 20);
        ctx.fillStyle = COLORS.emerald;
        ctx.font = "bold 10px monospace";
        ctx.textBaseline = "top";
        ctx.fillText("100% 克隆精子", droneCenterX, droneY + 20);
      } else {
        // Draw k mini haploid drone rods
        var cols = Math.min(5, k);
        var rows = Math.ceil(k / 5);
        for (var d = 0; d < k; d++) {
          var row = Math.floor(d / 5);
          var col = d % 5;
          var rowCount = (row === rows - 1 && k % 5 !== 0) ? (k % 5) : cols;
          var dx = droneCenterX + (col - (rowCount - 1) / 2) * 18;
          var dy = droneY + (row - (rows - 1) / 2) * 20;
          ctx.fillStyle = DRONE_PALETTE[d % DRONE_PALETTE.length];
          ctx.fillRect(dx - 4, dy - 7, 8, 14);
        }
        ctx.fillStyle = COLORS.text;
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(k + " 只雄蜂 (1n)", droneCenterX, droneY - 22);
        ctx.fillStyle = COLORS.gold;
        ctx.font = "10px monospace";
        ctx.textBaseline = "top";
        ctx.fillText("同父概率 1/" + k + " (" + Math.round(100 / k) + "%)", droneCenterX, droneY + 22);
      }

      // Diploid Queen on top-right of Zone 2
      var queenX = c1End + 212;
      drawChromPair(ctx, queenX, 78, "#f26b5b", "#f2b349", "蜂后 (2n)", "随机 50%");

      // Transmission beams to Sister 1 and Sister 2
      var s1X = c1End + 88, s2X = c1End + 206, sY = 214;
      // Paternal beams: solid & bright if k=1, faded/split if k>1
      ctx.strokeStyle = k === 1 ? COLORS.cyan : "rgba(94, 184, 232, 0.45)";
      ctx.lineWidth = k === 1 ? 3.2 : 1.8;
      ctx.setLineDash(k === 1 ? [] : [5, 3]);
      ctx.beginPath();
      ctx.moveTo(droneCenterX, 112); ctx.lineTo(s1X - 5, 184);
      ctx.moveTo(droneCenterX, 112); ctx.lineTo(s2X - 5, 184);
      ctx.stroke();

      // Maternal beams
      ctx.strokeStyle = "#f26b5b";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(queenX, 112); ctx.lineTo(s1X + 5, 184);
      ctx.moveTo(queenX, 112); ctx.lineTo(s2X + 5, 184);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw Worker Sisters chromosomes
      drawChromPair(ctx, s1X, sY, DRONE_PALETTE[0], "#f26b5b", "工蜂姐妹 A", "2n");
      var s2PatColor = k === 1 ? DRONE_PALETTE[0] : DRONE_PALETTE[1];
      drawChromPair(ctx, s2X, sY, s2PatColor, "#f26b5b", "工蜂姐妹 B", k === 1 ? "同父全姐妹" : "常为异父半姐妹");

      // Haplodiploid stacked bar vs 0.50 marker
      var hBarX = c1End + 24, hBarY = 278, hBarW = 234, hBarH = 22;
      ctx.fillStyle = "#141f1a";
      ctx.fillRect(hBarX, hBarY, hBarW, hBarH);
      ctx.fillStyle = COLORS.cyan;
      ctx.fillRect(hBarX, hBarY, hBarW * patShare, hBarH);
      ctx.fillStyle = "#f26b5b";
      ctx.fillRect(hBarX + hBarW * patShare, hBarY, hBarW * matShare, hBarH);
      ctx.strokeStyle = "#3a4f44";
      ctx.strokeRect(hBarX, hBarY, hBarW, hBarH);

      // 0.50 daughter benchmark tick on bar
      var markX = hBarX + hBarW * 0.5;
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(markX, hBarY - 5);
      ctx.lineTo(markX, hBarY + hBarH + 5);
      ctx.stroke();

      ctx.fillStyle = rSis > 0.501 ? COLORS.emerald : (rSis < 0.499 ? COLORS.coral : COLORS.gold);
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText("姐妹平均 r = " + patShare.toFixed(2) + " + 0.25 = " + rSis.toFixed(3), hBarX + hBarW / 2, hBarY + 28);
      ctx.fillStyle = COLORS.muted;
      ctx.font = "11px sans-serif";
      ctx.fillText("金线 = 生亲生女儿基准 0.50", hBarX + hBarW / 2, hBarY + 46);

      // ---- ZONE 3: Polyandry Decay Curve r(k) & Worker Policing Curve ----
      var pL = c2End + 42, pR = W - 18, pT = 42, pB = H - 56;
      var pw = pR - pL, ph = pB - pT;

      ctx.fillStyle = COLORS.muted;
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("多雄交配衰减曲线 r(k)", c2End + 14, 22);

      function gx(kv) { return pL + ((kv - 1) / 9) * pw; }
      function gy(rv) { return pB - (rv / 0.85) * ph; }

      // Grid Y
      var yTicks = [0, 0.25, 0.50, 0.75];
      ctx.font = "10px monospace";
      for (var yi = 0; yi < yTicks.length; yi++) {
        var tv = yTicks[yi];
        var yy = gy(tv);
        ctx.strokeStyle = tv === 0.50 ? "rgba(242,179,73,0.55)" : (tv === 0.25 ? "rgba(183,139,250,0.45)" : COLORS.grid);
        ctx.setLineDash(tv === 0.50 || tv === 0.25 ? [4, 3] : []);
        ctx.lineWidth = tv === 0.50 ? 1.4 : 1;
        ctx.beginPath();
        ctx.moveTo(pL, yy);
        ctx.lineTo(pR, yy);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = tv === 0.50 ? COLORS.gold : (tv === 0.25 ? COLORS.purple : COLORS.muted);
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(tv.toFixed(2), pL - 6, yy);
      }

      // Axes frame
      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(pL, pT); ctx.lineTo(pL, pB); ctx.lineTo(pR, pB);
      ctx.stroke();

      // X ticks
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      var xTicks = [1, 2, 4, 6, 8, 10];
      for (var xi = 0; xi < xTicks.length; xi++) {
        ctx.fillStyle = xTicks[xi] === k ? COLORS.gold : COLORS.muted;
        ctx.fillText("k=" + xTicks[xi], gx(xTicks[xi]), pB + 7);
      }

      // Sister curve r_avg(k) = 0.25 + 0.50/k
      ctx.strokeStyle = COLORS.emerald;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (var kv = 1; kv <= 10; kv++) {
        var rxp = gx(kv);
        var ryp = gy(0.25 + 0.50 / kv);
        if (kv === 1) ctx.moveTo(rxp, ryp); else ctx.lineTo(rxp, ryp);
      }
      ctx.stroke();

      // Nephew curve r_nephew(k) = 0.125 + 0.25/k
      ctx.strokeStyle = COLORS.purple;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (var kv2 = 1; kv2 <= 10; kv2++) {
        var nxp = gx(kv2);
        var nyp = gy(0.125 + 0.25 / kv2);
        if (kv2 === 1) ctx.moveTo(nxp, nyp); else ctx.lineTo(nxp, nyp);
      }
      ctx.stroke();

      // Vertical probe at current k
      var curX = gx(k);
      ctx.strokeStyle = "rgba(232,239,233,0.35)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(curX, pT); ctx.lineTo(curX, pB);
      ctx.stroke();
      ctx.setLineDash([]);

      // Active dots
      ctx.fillStyle = rSis > 0.501 ? COLORS.emerald : (rSis < 0.499 ? COLORS.coral : COLORS.gold);
      ctx.beginPath();
      ctx.arc(curX, gy(rSis), 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.bg;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = COLORS.purple;
      ctx.beginPath();
      ctx.arc(curX, gy(rNephew), 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Compact legend below X axis (starts at c2End + 14 for clean right margin)
      var legX = c2End + 14;
      ctx.font = "10.5px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = COLORS.emerald;
      ctx.fillText("━ 姐妹 r(k)", legX, pB + 26);
      ctx.fillStyle = COLORS.gold;
      ctx.fillText("┄ 女儿 0.50", legX + 78, pB + 26);
      ctx.fillStyle = COLORS.purple;
      ctx.fillText("━ 外甥/弟 0.25", legX + 154, pB + 26);
    }

    function applyPreset(name, markTried) {
      var val = PRESETS[name];
      if (typeof val !== "number") return;
      st.k = val;
      if (sK) sK.value = val;
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-4b-preset") === name);
      }
      draw();
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-4b");
    }

    if (sK) {
      sK.addEventListener("input", function () {
        st.k = parseInt(sK.value, 10);
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        draw();
        if (window.Unboring) window.Unboring.markLabTried("lab-4b");
      });
    }

    for (var i = 0; i < presetBtns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-4b-preset"), true);
        });
      })(presetBtns[i]);
    }

    window.addEventListener("resize", draw);
    applyPreset("mono", false);

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     LAB 4C: David Lack's Optimal Clutch Size Optimizer
     ======================================================================== */
  var lab4c = (function () {
    var cv = document.getElementById("cv-4c");
    if (!cv) return null;

    var sK = document.getElementById("s4c-k");
    var sK0 = document.getElementById("s4c-k0");
    var sG = document.getElementById("s4c-g");
    var oK = document.getElementById("o4c-k");
    var oK0 = document.getElementById("o4c-k0");
    var oG = document.getElementById("o4c-g");

    var tKstar = document.getElementById("t4c-kstar");
    var tWmax = document.getElementById("t4c-wmax");
    var tSurv = document.getElementById("t4c-surv");
    var tShare = document.getElementById("t4c-share");
    var tWk = document.getElementById("t4c-wk");
    var tDelta = document.getElementById("t4c-delta");
    var tJudge = document.getElementById("t4c-judge");
    var coach = document.getElementById("coach-4c");
    var verdict = document.getElementById("verdict-4c");
    var presetBtns = document.querySelectorAll("[data-4c-preset]");

    var W = 800, H = 350;
    var S0 = 0.92;
    var MAX_K = 14;
    var st = { k: 5, k0: 6.5, gamma: 2.8 };

    var PRESETS = {
      swift:  { k: 5,  k0: 6.5,  gamma: 2.8 },
      boom:   { k: 9,  k0: 10.5, gamma: 2.6 },
      famine: { k: 3,  k0: 3.8,  gamma: 3.0 },
      greedy: { k: 12, k0: 6.5,  gamma: 2.8 }
    };

    var plotBox = { l: 54, r: 558, t: 38, b: 294 };

    function survival(k, k0, gamma) {
      return S0 / (1 + Math.pow(k / k0, gamma));
    }

    function draw() {
      var k = st.k, k0 = st.k0, gamma = st.gamma;
      var bestK = 1, bestW = -1;
      var series = [];
      for (var i = 1; i <= MAX_K; i++) {
        var sv = survival(i, k0, gamma);
        var wk = i * sv;
        series.push({ k: i, s: sv, w: wk });
        if (wk > bestW) {
          bestW = wk;
          bestK = i;
        }
      }

      var curS = survival(k, k0, gamma);
      var curW = k * curS;
      var delta = curW - bestW;
      var pctLoss = bestW > 0 ? (delta / bestW) * 100 : 0;

      if (oK) oK.textContent = k + " 枚";
      if (oK0) oK0.textContent = k0.toFixed(1);
      if (oG) oG.textContent = gamma.toFixed(1);

      if (tKstar) tKstar.textContent = bestK + " 枚";
      if (tWmax) tWmax.textContent = "峰值期望 " + bestW.toFixed(2) + " 只活雏";
      if (tSurv) tSurv.textContent = (curS * 100).toFixed(1) + "%";
      if (tShare) tShare.textContent = "单雏平分 " + (100 / k).toFixed(1) + "% 觅食补给";
      if (tWk) {
        tWk.textContent = curW.toFixed(2) + " 只";
        tWk.style.color = k === bestK ? COLORS.emerald : (delta < -0.5 ? COLORS.coral : COLORS.gold);
      }
      if (tDelta) {
        if (k === bestK) {
          tDelta.textContent = "恰好达峰 (0.00)";
          tDelta.style.color = COLORS.emerald;
        } else {
          tDelta.textContent = delta.toFixed(2) + " 只 (" + pctLoss.toFixed(0) + "%)";
          tDelta.style.color = delta < -0.5 ? COLORS.coral : COLORS.gold;
        }
      }
      if (tJudge) {
        if (k === bestK) tJudge.textContent = "自私选择最优解";
        else if (k > bestK) tJudge.textContent = "贪多超载 · 雏鸟饿死反亏";
        else tJudge.textContent = "产卵偏保守 · 浪费余力";
      }

      if (coach) {
        if (k === bestK) {
          coach.textContent = "恰好命中拉克最优窝卵数 k*=" + bestK + " 枚！虽然单雏成活率只有 " + (curS * 100).toFixed(1) + "%（不如只产 1 枚的 91%），但乘积 W(k) 冲上峰值 " + bestW.toFixed(2) + " 只活雏。";
        } else if (k > bestK) {
          coach.textContent = "过度产卵（k=" + k + " 枚 > 最优 " + bestK + " 枚）：单雏成活率被食物竞争砸到 " + (curS * 100).toFixed(1) + "%，最终只活 " + curW.toFixed(2) + " 只——比克制产 " + bestK + " 枚还少留 " + Math.abs(delta).toFixed(2) + " 只亲生后代！";
        } else {
          coach.textContent = "产卵偏少（k=" + k + " 枚 < 最优 " + bestK + " 枚）：虽然每只雏鸟吃得饱（成活率 " + (curS * 100).toFixed(1) + "%），但总活雏仅 " + curW.toFixed(2) + " 只，会被多产几枚的邻居轻松超越。";
        }
      }
      if (verdict) {
        if (k > bestK) verdict.textContent = "产 " + k + " 枚反比最优 " + bestK + " 枚少活 " + Math.abs(delta).toFixed(2) + " 只，贪多突变体会自食恶果被淘汰。";
        else if (k < bestK) verdict.textContent = "产卵过少虽能保住单雏高成活，但总活雏输给 " + bestK + " 枚最优窝。";
        else verdict.textContent = "产 " + bestK + " 枚蛋是亲鸟留住最多亲生后代的自私最优峰，与物种节育无关。";
      }

      // ---- Draw Canvas ----
      var ctx = setupHiDPI(cv, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      var l = plotBox.l, r = plotBox.r, t = plotBox.t, b = plotBox.b;
      var gw = r - l, gh = b - t;
      var maxWScale = Math.max(4.0, Math.ceil(bestW + 0.8));

      ctx.fillStyle = COLORS.muted;
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("LACK CURVE · 点击任意柱子试产 k 枚蛋", l, 22);

      // Horizontal grid lines (Left Y = Fledglings W(k))
      ctx.font = "10.5px monospace";
      var ySteps = 4;
      for (var yi = 0; yi <= ySteps; yi++) {
        var frac = yi / ySteps;
        var yVal = frac * maxWScale;
        var py = b - frac * gh;
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(l, py); ctx.lineTo(r, py);
        ctx.stroke();

        ctx.fillStyle = COLORS.emerald;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(yVal.toFixed(1), l - 8, py);

        // Right Y axis: survival 0%–100%
        ctx.fillStyle = COLORS.cyan;
        ctx.textAlign = "left";
        ctx.fillText(Math.round(frac * 100) + "%", r + 8, py);
      }

      // Axis titles
      ctx.fillStyle = COLORS.emerald;
      ctx.font = "10.5px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("成活雏鸟 W(k)", l, t - 6);
      ctx.fillStyle = COLORS.cyan;
      ctx.textAlign = "right";
      ctx.fillText("单雏成活率 s(k)", r, t - 6);

      // Draw bars for W(k)
      var stepX = gw / MAX_K;
      var barW = stepX * 0.62;
      for (var bi = 0; bi < series.length; bi++) {
        var item = series[bi];
        var bx = l + bi * stepX + (stepX - barW) / 2;
        var bh = (item.w / maxWScale) * gh;
        var by = b - bh;

        var isOpt = item.k === bestK;
        var isCur = item.k === k;

        if (isCur) {
          ctx.fillStyle = isOpt ? "rgba(82, 209, 160, 0.88)" : (k > bestK ? "rgba(242, 107, 91, 0.85)" : "rgba(242, 179, 73, 0.85)");
        } else if (isOpt) {
          ctx.fillStyle = "rgba(242, 179, 73, 0.42)";
        } else {
          ctx.fillStyle = "rgba(82, 209, 160, 0.22)";
        }
        ctx.fillRect(bx, by, barW, bh);

        if (isOpt || isCur) {
          ctx.strokeStyle = isOpt ? COLORS.gold : (k > bestK ? COLORS.coral : COLORS.emerald);
          ctx.lineWidth = isCur ? 2.2 : 1.5;
          ctx.strokeRect(bx, by, barW, bh);
        }

        // Crown tag above Lack's optimal peak
        if (isOpt) {
          ctx.fillStyle = COLORS.gold;
          ctx.font = "bold 10.5px monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          ctx.fillText("★ k*=" + bestK, bx + barW / 2, by - 4);
        }

        // X tick labels
        ctx.fillStyle = isCur ? COLORS.text : COLORS.muted;
        ctx.font = isCur ? "bold 11px monospace" : "10.5px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(String(item.k), bx + barW / 2, b + 8);
      }

      // Overlay smooth survival rate curve s(k)
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      for (var si = 0; si < series.length; si++) {
        var sx = l + si * stepX + stepX / 2;
        var sy = b - series[si].s * gh;
        if (si === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Survival dot at current k
      var curSX = l + (k - 1) * stepX + stepX / 2;
      var curSY = b - curS * gh;
      ctx.fillStyle = COLORS.cyan;
      ctx.beginPath();
      ctx.arc(curSX, curSY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.bg;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Axes border
      ctx.strokeStyle = COLORS.axis;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(l, t); ctx.lineTo(l, b); ctx.lineTo(r, b); ctx.lineTo(r, t);
      ctx.stroke();

      ctx.fillStyle = COLORS.muted;
      ctx.font = "11.5px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText("亲鸟单窝产卵数 k（枚）", l + gw / 2, b + 28);

      // ---- RIGHT NEST SPECIMEN PANEL ----
      var nx = 612, nw = W - nx - 14;
      var ncx = nx + nw / 2;
      ctx.strokeStyle = "#22322b";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(nx - 6, 14); ctx.lineTo(nx - 6, H - 14);
      ctx.stroke();

      ctx.fillStyle = COLORS.muted;
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("NEST SPECIMEN · 实时育雏窝", nx + 4, 22);

      // Draw botanical nest bowl
      var bowlY = 178;
      ctx.fillStyle = "#211b13";
      ctx.strokeStyle = "#8a6d43";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(ncx, bowlY, 72, 28, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle twig lines on nest
      ctx.strokeStyle = "rgba(184, 146, 86, 0.45)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(ncx - 58, bowlY + 8); ctx.lineTo(ncx + 42, bowlY + 18);
      ctx.moveTo(ncx - 40, bowlY + 19); ctx.lineTo(ncx + 56, bowlY + 7);
      ctx.stroke();

      // Draw k chicks inside/above nest: rounded survivors in emerald, lost overflow in dim coral
      var survCount = Math.round(curW);
      var cols = k <= 4 ? k : (k <= 9 ? Math.ceil(k / 2) : 5);
      var rows = Math.ceil(k / cols);
      for (var ci = 0; ci < k; ci++) {
        var rIdx = Math.floor(ci / cols);
        var cIdx = ci % cols;
        var inThisRow = (rIdx === rows - 1 && k % cols !== 0) ? (k % cols) : cols;
        var cxPos = ncx + (cIdx - (inThisRow - 1) / 2) * 26;
        var cyPos = (bowlY - 14) - rIdx * 28;
        var alive = ci < survCount;

        ctx.fillStyle = alive ? COLORS.emerald : "rgba(242, 107, 91, 0.22)";
        ctx.strokeStyle = alive ? "#b6f5da" : COLORS.coral;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cxPos, cyPos, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Tiny beak triangle
        ctx.fillStyle = alive ? COLORS.gold : "rgba(242, 107, 91, 0.55)";
        ctx.beginPath();
        ctx.moveTo(cxPos, cyPos - 13);
        ctx.lineTo(cxPos - 3.5, cyPos - 8);
        ctx.lineTo(cxPos + 3.5, cyPos - 8);
        ctx.closePath();
        ctx.fill();
      }

      // Nest readout card below bowl
      ctx.fillStyle = "#141f1a";
      ctx.strokeStyle = "#293c33";
      ctx.fillRect(nx + 4, 224, nw - 8, 98);
      ctx.strokeRect(nx + 4, 224, nw - 8, 98);

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = COLORS.text;
      ctx.font = "bold 13px sans-serif";
      ctx.fillText("产卵 " + k + " 枚 → 活 " + curW.toFixed(2) + " 只", ncx, 236);

      ctx.fillStyle = COLORS.emerald;
      ctx.font = "11px monospace";
      ctx.fillText("● 约 " + survCount + " 只健康离巢", ncx, 260);
      ctx.fillStyle = COLORS.coral;
      ctx.fillText("○ 约 " + (k - survCount) + " 只因缺粮折损", ncx, 279);

      // Food share mini bar
      var fbx = nx + 18, fbw = nw - 36, fby = 302;
      ctx.fillStyle = "#0c1210";
      ctx.fillRect(fbx, fby, fbw, 8);
      ctx.fillStyle = curS > 0.5 ? COLORS.emerald : (curS > 0.25 ? COLORS.gold : COLORS.coral);
      ctx.fillRect(fbx, fby, fbw * Math.min(1, curS), 8);
    }

    function applyPreset(name, markTried) {
      var cfg = PRESETS[name];
      if (!cfg) return;
      st.k = cfg.k;
      st.k0 = cfg.k0;
      st.gamma = cfg.gamma;
      if (sK) sK.value = cfg.k;
      if (sK0) sK0.value = cfg.k0;
      if (sG) sG.value = cfg.gamma;
      for (var i = 0; i < presetBtns.length; i++) {
        presetBtns[i].classList.toggle("active", presetBtns[i].getAttribute("data-4c-preset") === name);
      }
      draw();
      if (markTried && window.Unboring) window.Unboring.markLabTried("lab-4c");
    }

    // Click bar directly on Canvas to test any clutch size k=1..14
    cv.addEventListener("click", function (evt) {
      var rect = cv.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var x = (evt.clientX - rect.left) * (W / rect.width);
      var y = (evt.clientY - rect.top) * (H / rect.height);
      if (x >= plotBox.l && x <= plotBox.r && y >= plotBox.t && y <= plotBox.b + 24) {
        var idx = Math.floor(((x - plotBox.l) / (plotBox.r - plotBox.l)) * MAX_K) + 1;
        idx = Math.max(1, Math.min(MAX_K, idx));
        st.k = idx;
        if (sK) sK.value = idx;
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        draw();
        if (window.Unboring) window.Unboring.markLabTried("lab-4c");
      }
    });
    cv.addEventListener("mousemove", function (evt) {
      var rect = cv.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var x = (evt.clientX - rect.left) * (W / rect.width);
      var y = (evt.clientY - rect.top) * (H / rect.height);
      cv.style.cursor = (x >= plotBox.l && x <= plotBox.r && y >= plotBox.t && y <= plotBox.b + 24) ? "pointer" : "default";
    });

    function bind(el, key, isInt) {
      if (!el) return;
      el.addEventListener("input", function () {
        st[key] = isInt ? parseInt(el.value, 10) : parseFloat(el.value);
        for (var i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove("active");
        draw();
        if (window.Unboring) window.Unboring.markLabTried("lab-4c");
      });
    }
    bind(sK, "k", true);
    bind(sK0, "k0", false);
    bind(sG, "gamma", false);

    for (var i = 0; i < presetBtns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          applyPreset(btn.getAttribute("data-4c-preset"), true);
        });
      })(presetBtns[i]);
    }

    window.addEventListener("resize", draw);
    applyPreset("swift", false);

    return { applyPreset: applyPreset };
  })();

  /* ========================================================================
     Bridge: Quiz "Jump to Simulation" Verification Events
     ======================================================================== */
  window.addEventListener("unboring:load-sim", function (e) {
    var d = (e && e.detail) || {};
    if (d.labId === "lab-4a" && lab4a && d.preset) {
      lab4a.applyPreset(d.preset, true);
    } else if (d.labId === "lab-4b" && lab4b && d.preset) {
      lab4b.applyPreset(d.preset, true);
    } else if (d.labId === "lab-4c" && lab4c && d.preset) {
      lab4c.applyPreset(d.preset, true);
    }
  });
})();
