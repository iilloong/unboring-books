/* story.js: 《提问的智慧 · 核心技法篇》16 步滚动叙事 Canvas 图解引擎
   纯函数驱动：所有画面完全由滚动进度 P = k + f 决定；每步动画均在 f <= 0.85 前落稳，
   跨步切换在下一步 f >= 0.02 后启动，确保 P = k + 0.98 与 k + 1 画面零抖动，回滚即倒放，
   减少动态效果（reduced motion）下直接展示每步完整成图。 */
'use strict';

(() => {
  const PAL = {
    bg: '#080c12',
    card: '#121822',
    card2: '#171f2c',
    border: '#273242',
    borderHi: '#394960',
    ink: '#e6edf3',
    sub: '#9aa7b6',
    dim: '#586575',
    amber: '#f0a500',
    amberSoft: 'rgba(240, 165, 0, 0.14)',
    teal: '#2dd4bf',
    tealSoft: 'rgba(45, 212, 191, 0.14)',
    red: '#f85149',
    redSoft: 'rgba(248, 81, 73, 0.14)',
    blue: '#58a6ff',
    blueSoft: 'rgba(88, 166, 255, 0.14)'
  };

  const F_UI = '"PingFang SC", "Microsoft YaHei UI", "Noto Sans SC", -apple-system, sans-serif';
  const F_MONO = '"Cascadia Code", "JetBrains Mono", "Consolas", "SFMono-Regular", monospace';
  const F_KEY = '"Oswald", "PingFang SC", "Microsoft YaHei UI", sans-serif';

  const STEP_META = [
    ['inbox', '01 / 16', 'inbox --filter-noise'],
    ['economy', '02 / 16', 'attention --cost-model'],
    ['prep7', '03 / 16', 'precheck --7-steps'],
    ['channel', '04 / 16', 'route --public-first'],
    ['subject-bad', '05 / 16', 'subject --audit-bad'],
    ['subject-good', '06 / 16', 'subject --object-deviation'],
    ['symptoms-bad', '07 / 16', 'diag --guess-trap'],
    ['symptoms-good', '08 / 16', 'diag --sig11-timeline'],
    ['xy-bad', '09 / 16', 'xy-problem --stuck-at-y'],
    ['xy-good', '10 / 16', 'xy-problem --reveal-x'],
    ['minimal', '11 / 16', 'repro --minimize-case'],
    ['traps', '12 / 16', 'lint --4-antipatterns'],
    ['rtfm', '13 / 16', 'decode --rtfm-stfw'],
    ['followup', '14 / 16', 'thread --mark-solved'],
    ['lkml', '15 / 16', 'archive --lkml-2001'],
    ['verdict', '16 / 16', 'checklist --ready-to-ask']
  ];

  // 严格在 k+0.02 后切入、lastKey+1.02 后切出，确保 [k+0.98, k+1.00] 画面零变化
  function spanAlpha(P, firstKey, lastKey = firstKey) {
    const i0 = STEP_AT[firstKey], i1 = STEP_AT[lastKey];
    const enter = i0 === 0 ? 1 : ramp(P, i0 + 0.02, i0 + 0.16);
    const exit = i1 === STEPS.length - 1 ? 1 : (1 - ramp(P, i1 + 1.02, i1 + 1.15));
    return enter * exit;
  }

  // 安全绘图区：解耦字体缩放 (fsc) 与间距缩放 (ssc)，确保 390px 手机与宽屏桌面都清晰宽松
  function stageBox() {
    const compact = cw < 520 || chh < 540;
    const padX = clamp(cw * 0.048, 14, 44);
    const topH = compact ? 32 : 40;
    const padB = clamp(chh * 0.036, 12, 32);
    const w = Math.min(cw - padX * 2, 740);
    const h = Math.min(chh - topH - padB - 10, 620);
    const x = (cw - w) / 2;
    const y = topH + (chh - topH - padB - h) / 2 + 4;
    const fsc = compact ? clamp(w / 420, 0.78, 0.90) : clamp(Math.min(w / 660, h / 520), 0.90, 1.10);
    const ssc = compact ? clamp(h / 470, 0.74, 0.88) : clamp(h / 540, 0.88, 1.08);
    return { x, y, w, h, topH, compact, fsc, ssc };
  }

  function fsz(sz, B) { return Math.max(10.5, sz * B.fsc); }
  function sp(n, B) { return n * B.ssc; }

  function rrect(x, y, w, h, r = 8) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function box(x, y, w, h, { fill = PAL.card, stroke = PAL.border, lw = 1, r = 10, a = 1 } = {}) {
    if (a <= 0 || w <= 0 || h <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    rrect(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke && lw > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    ctx.restore();
  }

  function label(str, x, y, { size = 14, font = F_UI, weight = 500, fill = PAL.ink, align = 'left', base = 'middle', a = 1 } = {}) {
    if (a <= 0 || !str) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = fill;
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.textAlign = align;
    ctx.textBaseline = base;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  function measurePill(str, size, font = F_MONO, weight = 600, padX = 9) {
    ctx.save();
    ctx.font = `${weight} ${size}px ${font}`;
    const w = ctx.measureText(str).width + padX * 2;
    ctx.restore();
    return w;
  }

  function pill(str, x, y, { size = 12, font = F_MONO, weight = 600, fill = PAL.ink, bg = PAL.card2, stroke = PAL.border, align = 'left', a = 1, padX = 9, padY = 4 } = {}) {
    if (a <= 0) return 0;
    ctx.save();
    ctx.font = `${weight} ${size}px ${font}`;
    const tw = ctx.measureText(str).width;
    const w = tw + padX * 2, h = size + padY * 2;
    const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    box(x0, y - h / 2, w, h, { fill: bg, stroke, lw: 1, r: h / 2, a });
    label(str, x0 + padX, y + 0.5, { size, font, weight, fill, align: 'left', base: 'middle', a });
    ctx.restore();
    return w;
  }

  function wrapLines(str, maxW, size, font = F_UI, weight = 400) {
    ctx.save();
    ctx.font = `${weight} ${size}px ${font}`;
    const lines = [];
    for (const para of String(str).split('\n')) {
      let line = '';
      for (const ch of para) {
        const test = line + ch;
        if (ctx.measureText(test).width > maxW && line) {
          lines.push(line);
          line = ch === ' ' ? '' : ch;
        } else {
          line = test;
        }
      }
      if (line) lines.push(line);
    }
    ctx.restore();
    return lines;
  }

  function drawWrap(str, x, y, maxW, { size = 14, lh = 1.46, font = F_UI, weight = 400, fill = PAL.ink, align = 'left', a = 1, maxLines = 10 } = {}) {
    if (a <= 0) return { h: 0, lines: [] };
    const lines = wrapLines(str, maxW, size, font, weight).slice(0, maxLines);
    const step = size * lh;
    lines.forEach((ln, i) => label(ln, x, y + i * step, { size, font, weight, fill, align, base: 'top', a }));
    return { h: lines.length * step, lines, step };
  }

  function drawChrome(P, B) {
    const gap = B.compact ? 24 : 30;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
    for (let gx = gap / 2; gx < cw; gx += gap) {
      for (let gy = B.topH + gap / 2; gy < chh; gy += gap) {
        ctx.fillRect(gx, gy, 1.5, 1.5);
      }
    }
    ctx.fillStyle = '#0c1118';
    ctx.fillRect(0, 0, cw, B.topH);
    ctx.strokeStyle = PAL.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, B.topH + 0.5);
    ctx.lineTo(cw, B.topH + 0.5);
    ctx.stroke();

    const cy = B.topH / 2, r = B.compact ? 3.8 : 4.6;
    dot(15, cy, r, '#f85149', 0.85);
    dot(28, cy, r, '#f0a500', 0.85);
    dot(41, cy, r, '#2dd4bf', 0.85);

    const idx = clamp(Math.floor(Math.max(0, P - 0.0001)), 0, STEP_META.length - 1);
    const [, num, cmd] = STEP_META[idx];
    const sz = B.compact ? 11 : 12.5;
    label(`$ ${cmd}`, 58, cy + 0.5, { size: sz, font: F_MONO, weight: 500, fill: PAL.sub });
    label(num, cw - 14, cy + 0.5, { size: sz, font: F_MONO, weight: 600, fill: PAL.amber, align: 'right' });
    ctx.restore();
  }

  /* ==================== 01 · INBOX ==================== */
  function sceneInbox(P, B) {
    const a = spanAlpha(P, 'inbox');
    if (a <= 0) return;
    const f = clamp(P - at('inbox', 0));
    const filt = ramp(f, 0.25, 0.62);
    const hi = ramp(f, 0.52, 0.82);

    label('INBOX // 开源社区求助队列', B.x, B.y + 8, { size: fsz(13, B), font: F_MONO, weight: 600, fill: PAL.sub, a });
    pill(hi > 0.5 ? '仅 1 条通过筛选' : '5 条待处理提问', B.x + B.w, B.y + 8, {
      size: fsz(11.5, B), fill: hi > 0.5 ? PAL.teal : PAL.amber,
      bg: hi > 0.5 ? PAL.tealSoft : PAL.amberSoft,
      stroke: hi > 0.5 ? PAL.teal : PAL.amber, align: 'right', a, padX: 8, padY: 3
    });

    const rows = [
      { title: '救命啊！！急急急，谁来帮我看看！！', tag: '无信息', good: false },
      { title: '我的代码跑不起来了，求直接给个能用的', tag: '纯索取', good: false },
      { title: '紧急！线上挂了，有人在吗？？？', tag: '情绪化', good: false },
      { title: '[X.org 6.8.1] MV1005 指针变形 · 附日志', tag: '3min 获答', good: true },
      { title: '我只是个菜鸟小白，能发私邮教我吗', tag: '无功课', good: false }
    ];

    const topY = B.y + sp(36, B);
    const gap = 8;
    const rowH = Math.min((B.h - sp(44, B) - gap * 4) / 5, sp(66, B));

    rows.forEach((row, i) => {
      const enter = ramp(f, 0.04 + i * 0.05, 0.16 + i * 0.05);
      if (enter <= 0) return;
      const targetSlot = row.good ? 0 : (i < 3 ? i + 1 : i);
      const slot = lerp(i, targetSlot, hi);
      const ry = topY + slot * (rowH + gap) + (1 - enter) * 14;
      const dimAlpha = row.good ? 1 : lerp(1, 0.28, filt);
      const ra = a * enter * dimAlpha;

      box(B.x, ry, B.w, rowH, {
        fill: row.good && hi > 0.1 ? '#112227' : PAL.card,
        stroke: row.good && hi > 0.1 ? PAL.teal : PAL.border,
        lw: row.good ? lerp(1, 1.8, hi) : 1,
        r: 9, a: ra
      });

      dot(B.x + 15, ry + rowH / 2, 4.2, row.good ? PAL.teal : PAL.red, ra);

      const badgeText = row.good ? `✓ ${row.tag}` : `✕ ${row.tag}`;
      const bSz = fsz(11, B);
      const tagW = measurePill(badgeText, bSz, F_MONO, 600, 7) + 16;
      const tMax = B.w - 30 - tagW;
      const tSz = fsz(B.compact ? 13 : 14.5, B);
      const line = wrapLines(row.title, tMax, tSz, F_UI, row.good ? 600 : 400)[0] || row.title;
      label(line, B.x + 28, ry + rowH / 2, {
        size: tSz, fill: row.good ? PAL.ink : PAL.sub, weight: row.good ? 600 : 400, a: ra
      });

      if (!row.good && filt > 0.05) {
        ctx.save();
        ctx.font = `400 ${tSz}px ${F_UI}`;
        const sw = Math.min(ctx.measureText(line).width, tMax);
        ctx.globalAlpha = a * filt * 0.65;
        ctx.strokeStyle = PAL.red;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(B.x + 27, ry + rowH / 2);
        ctx.lineTo(B.x + 27 + sw * filt, ry + rowH / 2);
        ctx.stroke();
        ctx.restore();
      }

      const badgeA = row.good ? a * hi : a * filt * 0.72;
      if (badgeA > 0.02) {
        pill(badgeText, B.x + B.w - 10, ry + rowH / 2, {
          size: bSz,
          fill: row.good ? PAL.teal : PAL.red,
          bg: row.good ? PAL.tealSoft : PAL.redSoft,
          stroke: row.good ? PAL.teal : PAL.red,
          align: 'right', a: badgeA, padX: 7, padY: 3
        });
      }
    });
  }

  /* ==================== 02 · ECONOMY ==================== */
  function sceneEconomy(P, B) {
    const a = spanAlpha(P, 'economy');
    if (a <= 0) return;
    const f = clamp(P - at('economy', 0));
    const showRes = ramp(f, 0.08, 0.34);
    const effort = ramp(f, 0.36, 0.82);

    label('ATTENTION MODEL // 专家资源的供需对比', B.x, B.y + 8, { size: fsz(13, B), font: F_MONO, weight: 600, fill: PAL.sub, a });

    const card1Y = B.y + sp(32, B);
    const card1H = (B.h - sp(46, B)) * 0.44;
    box(B.x, card1Y, B.w, card1H, { fill: PAL.card, stroke: PAL.border, r: 10, a });

    const pad = B.compact ? 14 : 18;
    const barW = B.w - pad * 2;
    const barH = sp(18, B);

    const y1 = card1Y + card1H * 0.34;
    label('专家的专业技能（充裕资源）', B.x + pad, y1 - sp(14, B), { size: fsz(13.5, B), fill: PAL.ink, weight: 600, a });
    label('ABUNDANT', B.x + B.w - pad, y1 - sp(14, B), { size: fsz(11, B), font: F_MONO, fill: PAL.teal, align: 'right', a });
    box(B.x + pad, y1, barW, barH, { fill: '#0b1017', stroke: PAL.border, r: 6, a });
    box(B.x + pad, y1, barW * 0.92 * showRes, barH, { fill: PAL.teal, stroke: null, r: 6, a: a * 0.88 });

    const y2 = card1Y + card1H * 0.74;
    label('专家的回复时间（极度稀缺）', B.x + pad, y2 - sp(14, B), { size: fsz(13.5, B), fill: PAL.ink, weight: 600, a });
    label('SCARCE', B.x + B.w - pad, y2 - sp(14, B), { size: fsz(11, B), font: F_MONO, fill: PAL.red, align: 'right', a });
    box(B.x + pad, y2, barW, barH, { fill: '#0b1017', stroke: PAL.border, r: 6, a });
    box(B.x + pad, y2, barW * 0.18 * showRes, barH, { fill: PAL.red, stroke: null, r: 6, a: a * 0.9 });

    const card2Y = card1Y + card1H + sp(14, B);
    const card2H = B.y + B.h - card2Y;
    box(B.x, card2Y, B.w, card2H, { fill: PAL.card, stroke: effort > 0.5 ? PAL.amber : PAL.border, r: 10, a });

    const ey1 = card2Y + card2H * 0.25;
    label('你投入的前置功课与边界清晰度', B.x + pad, ey1 - sp(13, B), { size: fsz(13.5, B), fill: PAL.amber, weight: 600, a });
    label(`${Math.round(lerp(10, 92, effort))}%`, B.x + B.w - pad, ey1 - sp(13, B), { size: fsz(13.5, B), font: F_MONO, weight: 600, fill: PAL.amber, align: 'right', a });
    box(B.x + pad, ey1, barW, sp(14, B), { fill: '#0b1017', stroke: PAL.border, r: 5, a });
    box(B.x + pad, ey1, barW * lerp(0.1, 0.92, effort), sp(14, B), { fill: PAL.amber, stroke: null, r: 5, a });

    const statY = card2Y + card2H * 0.49;
    const statH = card2H * 0.41;
    const statW = (barW - 12) / 2;
    const mins = Math.round(lerp(30, 2, effort));
    const prob = Math.round(lerp(6, 94, effort));

    box(B.x + pad, statY, statW, statH, { fill: '#0c1118', stroke: PAL.border, r: 8, a });
    label('专家辨识耗时', B.x + pad + 12, statY + statH * 0.30, { size: fsz(12, B), fill: PAL.sub, a });
    label(`${mins} min`, B.x + pad + 12, statY + statH * 0.69, {
      size: fsz(23, B), font: F_KEY, weight: 600, fill: mins <= 5 ? PAL.teal : PAL.red, a
    });

    box(B.x + pad + statW + 12, statY, statW, statH, { fill: '#0c1118', stroke: PAL.border, r: 8, a });
    label('获得有效解答概率', B.x + pad + statW + 24, statY + statH * 0.30, { size: fsz(12, B), fill: PAL.sub, a });
    label(`${prob}%`, B.x + pad + statW + 24, statY + statH * 0.69, {
      size: fsz(23, B), font: F_KEY, weight: 600, fill: prob >= 70 ? PAL.teal : PAL.amber, a
    });
  }

  /* ==================== 03 · PREP 7 ==================== */
  function scenePrep7(P, B) {
    const a = spanAlpha(P, 'prep7');
    if (a <= 0) return;
    const f = clamp(P - at('prep7', 0));
    const items = [
      ['01', '搜索准备提问论坛的旧文章'],
      ['02', '用搜索引擎检索完整报错信息'],
      ['03', '阅读软件官方手册（Manual）'],
      ['04', '查阅常见问题文件（FAQ）'],
      ['05', '自行检查并做最小对比实验'],
      ['06', '向身边的技术高手朋友请教'],
      ['07', '（开发者）尝试直接阅读源代码']
    ];

    label('PRE-FLIGHT CHECKLIST // 发问前 7 步自查', B.x, B.y + 8, { size: fsz(13, B), font: F_MONO, weight: 600, fill: PAL.sub, a });

    const footH = sp(64, B);
    const listTop = B.y + sp(32, B);
    const gap = 5;
    const availH = B.h - sp(42, B) - footH;
    const rowH = Math.min((availH - gap * 6) / 7, sp(44, B));

    let doneCount = 0;
    items.forEach(([num, txt], i) => {
      const t = ramp(f, 0.04 + i * 0.08, 0.14 + i * 0.08);
      if (t > 0.7) doneCount++;
      const ry = listTop + i * (rowH + gap);
      box(B.x, ry, B.w, rowH, {
        fill: t > 0.5 ? '#101d22' : PAL.card,
        stroke: t > 0.5 ? 'rgba(45, 212, 191, 0.45)' : PAL.border,
        r: 7, a: a * lerp(0.45, 1, t)
      });

      const cx = B.x + 16, cy = ry + rowH / 2, bs = 15;
      box(cx - bs / 2, cy - bs / 2, bs, bs, {
        fill: t > 0.5 ? PAL.teal : 'transparent',
        stroke: t > 0.5 ? PAL.teal : PAL.dim, r: 4, a
      });
      if (t > 0.5) {
        label('✓', cx, cy + 0.5, { size: 11.5, font: F_MONO, weight: 700, fill: PAL.bg, align: 'center', a });
      }
      label(num, B.x + 34, cy, { size: fsz(11.5, B), font: F_MONO, fill: t > 0.5 ? PAL.teal : PAL.dim, a });
      label(txt, B.x + 56, cy, { size: fsz(13.5, B), fill: t > 0.5 ? PAL.ink : PAL.sub, weight: t > 0.5 ? 500 : 400, a });
    });

    pill(`${doneCount} / 7 READY`, B.x + B.w, B.y + 8, {
      size: fsz(11.5, B), fill: doneCount === 7 ? PAL.teal : PAL.amber,
      bg: doneCount === 7 ? PAL.tealSoft : PAL.amberSoft,
      stroke: doneCount === 7 ? PAL.teal : PAL.amber, align: 'right', a, padX: 8, padY: 3
    });

    const sumT = ramp(f, 0.64, 0.84);
    if (sumT > 0) {
      const fy = B.y + B.h - footH;
      box(B.x, fy, B.w, footH, { fill: '#171c26', stroke: PAL.amber, lw: 1.5, r: 9, a: a * sumT });
      label('写进提问开头：', B.x + 14, fy + sp(16, B), { size: fsz(11.5, B), font: F_MONO, weight: 600, fill: PAL.amber, a: a * sumT });
      drawWrap('“我已搜索过 [关键词] 并查阅 FAQ，自己测试后排除了 A，现在卡在 B……”',
        B.x + 14, fy + sp(28, B), B.w - 28, { size: fsz(12.8, B), lh: 1.38, fill: PAL.ink, a: a * sumT, maxLines: 2 });
    }
  }

  /* ==================== 04 · CHANNEL ==================== */
  function sceneChannel(P, B) {
    const a = spanAlpha(P, 'channel');
    if (a <= 0) return;
    const f = clamp(P - at('channel', 0));
    const spray = ramp(f, 0.08, 0.34);
    const block = ramp(f, 0.28, 0.44);
    const route = ramp(f, 0.48, 0.82);

    label('CHANNEL ROUTING // 选对场合，拒绝多点扫射', B.x, B.y + 8, { size: fsz(13, B), font: F_MONO, weight: 600, fill: PAL.sub, a });

    const srcW = Math.min(B.w * 0.27, 132);
    const srcH = sp(64, B);
    const srcRight = B.x + srcW;
    const srcY = B.y + B.h * 0.49;
    const dstX = B.x + B.w * 0.46;
    const dstW = B.w * 0.54;
    const targets = [
      { title: '1. 搜索引擎 & 站内检索', sub: 'Google / 论坛历史存档', good: true },
      { title: '2. 对口专题公共版块', sub: 'Stack Overflow / 发行版论坛', good: true },
      { title: '3. 项目用户邮件列表', sub: '公开归档 · 惠及后来者', good: true },
      { title: '4. 维护者私人邮箱', sub: '无义务回复 · 极易拉黑', good: false }
    ];

    const topY = B.y + sp(36, B);
    const gap = 9;
    const cardH = Math.min((B.h - sp(76, B) - gap * 3) / 4, sp(70, B));

    targets.forEach((t, i) => {
      const cy = topY + i * (cardH + gap) + cardH / 2;
      const badA = a * spray * (1 - route * 0.88);
      if (badA > 0.02) {
        ctx.save();
        ctx.globalAlpha = badA;
        ctx.strokeStyle = PAL.red;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(srcRight + 2, srcY);
        ctx.lineTo(lerp(srcRight + 2, dstX - 8, spray), lerp(srcY, cy, spray));
        ctx.stroke();
        ctx.restore();
      }
      if (route > 0.02 && i <= 1) {
        const seg = i === 0 ? ramp(f, 0.48, 0.66) : ramp(f, 0.62, 0.82);
        if (seg > 0) {
          ctx.save();
          ctx.globalAlpha = a * seg;
          ctx.strokeStyle = i === 0 ? PAL.amber : PAL.teal;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          const sx = srcRight + 2, ex = dstX - 6, mx = (sx + ex) / 2;
          ctx.moveTo(sx, srcY);
          ctx.bezierCurveTo(mx, srcY, mx, cy, ex, cy);
          ctx.stroke();
          ctx.restore();
        }
      }
    });

    box(B.x, srcY - srcH / 2, srcW, srcH, { fill: PAL.card2, stroke: route > 0.3 ? PAL.teal : PAL.amber, lw: 1.6, r: 10, a });
    label('你的问题', B.x + srcW / 2, srcY - sp(9, B), { size: fsz(13.5, B), weight: 600, align: 'center', a });
    label(route > 0.3 ? '逐一精准路由' : '群发扫射?', B.x + srcW / 2, srcY + sp(11, B), {
      size: fsz(11, B), font: F_MONO, fill: route > 0.3 ? PAL.teal : PAL.red, align: 'center', a
    });

    targets.forEach((t, i) => {
      const cy = topY + i * (cardH + gap);
      const active = route > 0.2 && i <= 1;
      const muted = route > 0.2 && i === 3;
      box(dstX, cy, dstW, cardH, {
        fill: active ? '#102026' : PAL.card,
        stroke: active ? (i === 0 ? PAL.amber : PAL.teal) : (muted ? PAL.red : PAL.border),
        lw: active ? 1.6 : 1, r: 9, a: a * (muted ? 0.45 : 1)
      });
      label(t.title, dstX + 11, cy + cardH * 0.35, {
        size: fsz(13, B), weight: 600,
        fill: active ? PAL.ink : (muted ? PAL.red : PAL.ink), a: a * (muted ? 0.65 : 1)
      });
      label(t.sub, dstX + 11, cy + cardH * 0.70, {
        size: fsz(11, B), font: F_MONO, fill: PAL.sub, a: a * (muted ? 0.5 : 1)
      });
    });

    const footY = B.y + B.h - sp(15, B);
    if (route < 0.45 && block > 0.05) {
      pill('✕ 跨版块群发扫射（cross-post）会耗尽社区善意', B.x + B.w / 2, footY, {
        size: fsz(11.5, B), fill: PAL.red, bg: PAL.redSoft, stroke: PAL.red, align: 'center', a: a * block * (1 - route * 2), padX: 8, padY: 3
      });
    }
    if (route > 0.4) {
      pill('✓ 先查公域旧帖，再选对口公共社区发问', B.x + B.w / 2, footY, {
        size: fsz(11.5, B), fill: PAL.teal, bg: PAL.tealSoft, stroke: PAL.teal, align: 'center', a: a * ramp(f, 0.56, 0.80), padX: 8, padY: 3
      });
    }
  }

  /* ==================== 05 & 06 · SUBJECT ==================== */
  function sceneSubject(P, B) {
    const a = spanAlpha(P, 'subject-bad', 'subject-good');
    if (a <= 0) return;
    const fBad = clamp(P - at('subject-bad', 0));
    const fGood = clamp(P - at('subject-good', 0));
    const strike = ramp(fBad, 0.24, 0.68);
    const trans = ramp(fGood, 0.04, 0.30);
    const build = ramp(fGood, 0.24, 0.80);

    const clarity = Math.round(lerp(6, 96, build));
    label('SUBJECT ANALYZER // 50 字索引卡诊断', B.x, B.y + 8, { size: fsz(13, B), font: F_MONO, weight: 600, fill: PAL.sub, a });
    pill(`有效信息量 ${clarity}%`, B.x + B.w, B.y + 8, {
      size: fsz(11.5, B),
      fill: build > 0.4 ? PAL.teal : PAL.red,
      bg: build > 0.4 ? PAL.tealSoft : PAL.redSoft,
      stroke: build > 0.4 ? PAL.teal : PAL.red,
      align: 'right', a, padX: 8, padY: 3
    });

    const badY = lerp(B.y + B.h * 0.14, B.y + sp(32, B), trans);
    const badH = lerp(B.h * 0.52, sp(64, B), trans);
    box(B.x, badY, B.w, badH, {
      fill: '#181115', stroke: PAL.red, lw: lerp(1.6, 1, trans), r: 10, a: a * lerp(1, 0.62, trans)
    });

    const badPad = B.compact ? 14 : 18;
    label(trans > 0.5 ? '✕ 修改前（蠢标题）' : '✕ 蠢标题样本', B.x + badPad, badY + sp(18, B), {
      size: fsz(11.5, B), font: F_MONO, weight: 600, fill: PAL.red, a: a * lerp(1, 0.8, trans)
    });

    const badTitleSz = lerp(fsz(B.compact ? 18 : 22, B), fsz(13, B), trans);
    const badStr = '救命啊！我的笔记本电脑不能正常显示了！';
    const badTextY = lerp(badY + badH * 0.32, badY + sp(32, B), trans);
    const wrapped = drawWrap(badStr, B.x + badPad, badTextY, B.w - badPad * 2, {
      size: badTitleSz, lh: 1.38, weight: 600, fill: PAL.ink, a: a * lerp(1, 0.72, trans), maxLines: 2
    });

    // 红笔划掉每一行
    if (strike > 0.02 && wrapped.lines.length) {
      ctx.save();
      ctx.font = `600 ${badTitleSz}px ${F_UI}`;
      ctx.globalAlpha = a * strike * lerp(0.95, 0.65, trans);
      ctx.strokeStyle = PAL.red;
      ctx.lineWidth = lerp(2.8, 1.5, trans);
      wrapped.lines.forEach((ln, idx) => {
        const lw = ctx.measureText(ln).width;
        const ly = badTextY + idx * wrapped.step + badTitleSz * 0.52;
        ctx.beginPath();
        ctx.moveTo(B.x + badPad - 2, ly);
        ctx.lineTo(B.x + badPad + lw * strike, ly);
        ctx.stroke();
      });
      ctx.restore();
    }

    // 第 5 步专属：三个缺失标签（自动分行，绝不重叠）
    const missA = a * ramp(fBad, 0.42, 0.76) * (1 - trans);
    if (missA > 0.02) {
      const tags = ['✕ 缺软件版本', '✕ 缺硬件型号', '✕ 缺具体现象'];
      const tSz = fsz(11.2, B);
      let tx = B.x + badPad;
      let ty = badY + badH - sp(28, B);
      const totalW = tags.reduce((s, tg) => s + measurePill(tg, tSz, F_MONO, 600, 7) + 8, -8);
      if (totalW > B.w - badPad * 2) ty = badY + badH - sp(42, B);
      tags.forEach(tg => {
        const w = measurePill(tg, tSz, F_MONO, 600, 7);
        if (tx + w > B.x + B.w - badPad && tx > B.x + badPad) {
          tx = B.x + badPad;
          ty += tSz + 12;
        }
        pill(tg, tx, ty, { size: tSz, fill: PAL.red, bg: PAL.redSoft, stroke: PAL.red, a: missA, padX: 7, padY: 3 });
        tx += w + 8;
      });
    }

    // 第 6 步专属：目标 —— 差异 三段结构重构
    if (build > 0.01) {
      const goodY = badY + badH + sp(14, B);
      const goodH = B.y + B.h - goodY;
      box(B.x, goodY, B.w, goodH, { fill: '#0e1b20', stroke: PAL.teal, lw: 1.6, r: 10, a: a * build });

      label('✓ 「目标 —— 差异」公式重构', B.x + badPad, goodY + sp(20, B), {
        size: fsz(12, B), font: F_MONO, weight: 600, fill: PAL.teal, a: a * build
      });

      const blocks = [
        { k: '① 目标对象', v: 'X.org 6.8.1 鼠标指针', col: PAL.amber, bg: PAL.amberSoft },
        { k: '② 运行环境', v: '某牌显卡 MV1005 芯片组', col: PAL.blue, bg: PAL.blueSoft },
        { k: '③ 具体差异', v: '鼠标指针会变形', col: PAL.teal, bg: PAL.tealSoft }
      ];

      const innerW = B.w - badPad * 2;
      const synthH = B.compact ? sp(54, B) : sp(42, B);
      const rowTop = goodY + sp(38, B);
      const cardAreaH = goodH - sp(50, B) - synthH;

      blocks.forEach((bk, i) => {
        const bt = ramp(fGood, 0.24 + i * 0.14, 0.44 + i * 0.14);
        if (bt <= 0) return;
        let bx, by, bw, bh;
        if (B.compact) {
          bh = Math.min((cardAreaH - 12) / 3, sp(50, B));
          bw = innerW;
          bx = B.x + badPad;
          by = rowTop + i * (bh + 6) + (1 - bt) * 10;
          box(bx, by, bw, bh, { fill: bk.bg, stroke: bk.col, lw: 1.3, r: 8, a: a * bt });
          label(bk.k, bx + 10, by + bh * 0.34, { size: fsz(11, B), font: F_MONO, weight: 600, fill: bk.col, a: a * bt });
          label(bk.v, bx + 10, by + bh * 0.72, { size: fsz(13, B), weight: 600, fill: PAL.ink, a: a * bt });
        } else {
          bw = (innerW - 20) / 3;
          bh = Math.min(cardAreaH, sp(104, B));
          bx = B.x + badPad + i * (bw + 10);
          by = rowTop + (1 - bt) * 14;
          box(bx, by, bw, bh, { fill: bk.bg, stroke: bk.col, lw: 1.4, r: 8, a: a * bt });
          label(bk.k, bx + 12, by + sp(20, B), { size: fsz(11.5, B), font: F_MONO, weight: 600, fill: bk.col, a: a * bt });
          drawWrap(bk.v, bx + 12, by + sp(36, B), bw - 24, { size: fsz(14, B), weight: 600, fill: PAL.ink, a: a * bt, maxLines: 2 });
        }
      });

      const finalT = ramp(fGood, 0.62, 0.84);
      if (finalT > 0) {
        const fy = goodY + goodH - synthH - 10;
        box(B.x + badPad, fy, innerW, synthH, { fill: '#091216', stroke: PAL.teal, r: 7, a: a * finalT });
        drawWrap('X.org 6.8.1 的鼠标指针，在某牌显卡 MV1005 芯片组环境下 - 会变形。',
          B.x + badPad + 10, fy + (B.compact ? 8 : 11), innerW - 20, {
            size: fsz(12.8, B), lh: 1.38, weight: 600, fill: PAL.teal, a: a * finalT, maxLines: 2
          });
      }
    }
  }

  /* ==================== 07 & 08 · SYMPTOMS (SIG11) ==================== */
  function sceneSymptoms(P, B) {
    const a = spanAlpha(P, 'symptoms-bad', 'symptoms-good');
    if (a <= 0) return;
    const fBad = clamp(P - at('symptoms-bad', 0));
    const fGood = clamp(P - at('symptoms-good', 0));
    const stamp = ramp(fBad, 0.36, 0.72);
    const toGood = ramp(fGood, 0.04, 0.28);

    label('DIAGNOSTIC VIEW // 症状 vs 猜测（密苏里州法则）', B.x, B.y + 8, { size: fsz(13, B), font: F_MONO, weight: 600, fill: PAL.sub, a });

    const badA = a * (1 - toGood);
    if (badA > 0.02) {
      const cy = B.y + sp(36, B);
      const ch = B.h - sp(46, B);
      box(B.x, cy, B.w, ch, { fill: '#171115', stroke: PAL.red, lw: 1.4, r: 10, a: badA });
      pill('✕ 蠢问题：抛出未经证实的主观猜测', B.x + 16, cy + sp(26, B), {
        size: fsz(11.5, B), fill: PAL.red, bg: PAL.redSoft, stroke: PAL.red, a: badA, padX: 8, padY: 3
      });
      drawWrap('“我在编译内核时接连遇到 SIG11 错误，我怀疑某条飞线搭在主板的走线上了，这种情况应该怎样检查最好？”',
        B.x + 16, cy + sp(54, B), B.w - 32, { size: fsz(16.5, B), lh: 1.62, fill: PAL.ink, a: badA, maxLines: 4 });

      if (stamp > 0.02) {
        ctx.save();
        const sx = B.x + B.w * 0.50, sy = cy + ch * 0.68;
        const scStamp = lerp(1.5, 1.0, stamp);
        ctx.translate(sx, sy);
        ctx.rotate(-0.08);
        ctx.scale(scStamp, scStamp);
        const sw = Math.min(B.w * 0.80, 320), sh = sp(54, B);
        box(-sw / 2, -sh / 2, sw, sh, { fill: 'rgba(248, 81, 73, 0.16)', stroke: PAL.red, lw: 2.4, r: 8, a: badA * stamp });
        label('UNVERIFIED GUESS · 误导排查', 0, 0, {
          size: fsz(13.5, B), font: F_MONO, weight: 700, fill: PAL.red, align: 'center', a: badA * stamp
        });
        ctx.restore();
      }
      label('提示：如果猜测足够靠谱，大概也用不着求助。', B.x + 16, cy + ch - sp(20, B), {
        size: fsz(12, B), fill: PAL.sub, a: badA * stamp
      });
    }

    const goodA = a * ramp(fGood, 0.14, 0.34);
    if (goodA > 0.02) {
      const topY = B.y + sp(32, B);
      const specH = B.compact ? sp(56, B) : sp(48, B);
      box(B.x, topY, B.w, specH, { fill: PAL.card2, stroke: PAL.borderHi, r: 8, a: goodA });
      label('硬件基线（Show Me 原始配置）', B.x + 12, topY + sp(14, B), { size: fsz(10.8, B), font: F_MONO, fill: PAL.amber, a: goodA });
      drawWrap('FIC-PA2007 · AMD K6/233 (VP2) · 256MB SDRAM · 换内存无效',
        B.x + 12, topY + sp(25, B), B.w - 24, { size: fsz(11.8, B), lh: 1.32, font: F_MONO, fill: PAL.ink, a: goodA, maxLines: 2 });

      const chartY = topY + specH + 10;
      const footH = B.compact ? sp(66, B) : sp(56, B);
      const chartH = B.y + B.h - chartY - footH - 10;
      box(B.x, chartY, B.w, chartH, { fill: PAL.card, stroke: PAL.border, r: 10, a: goodA });
      label('SIG11 发生时间线', B.x + 14, chartY + sp(18, B), { size: fsz(12, B), font: F_MONO, weight: 600, fill: PAL.teal, a: goodA });

      const gx0 = B.x + 20, gx1 = B.x + B.w - 20;
      const gyOk = chartY + chartH * 0.64;
      const gyFail = chartY + chartH * 0.34;
      const gw = gx1 - gx0;

      ctx.save();
      ctx.globalAlpha = goodA * 0.32;
      ctx.strokeStyle = PAL.borderHi;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(gx0, gyOk); ctx.lineTo(gx1, gyOk);
      ctx.moveTo(gx0, gyFail); ctx.lineTo(gx1, gyFail);
      ctx.stroke();
      ctx.restore();

      label('SIG11 崩溃', gx0, gyFail - sp(13, B), { size: fsz(11, B), font: F_MONO, fill: PAL.red, a: goodA });
      label('稳定编译', gx0, gyOk + sp(14, B), { size: fsz(11, B), font: F_MONO, fill: PAL.teal, a: goodA });

      const segs = [
        { u0: 0.00, u1: 0.30, y0: gyOk, y1: gyOk, col: PAL.teal },
        { u0: 0.30, u1: 0.56, y0: gyFail, y1: gyFail, col: PAL.red },
        { u0: 0.56, u1: 0.74, y0: gyFail, y1: gyFail, col: PAL.red },
        { u0: 0.74, u1: 1.00, y0: gyOk, y1: gyOk, col: PAL.teal }
      ];
      const trace = ramp(fGood, 0.24, 0.74);

      segs.forEach((s, i) => {
        const local = clamp((trace - s.u0) / (s.u1 - s.u0));
        if (local <= 0) return;
        const x0 = gx0 + gw * s.u0, x1 = gx0 + gw * lerp(s.u0, s.u1, local);
        if (i > 0 && segs[i - 1].y1 !== s.y0) {
          ctx.save();
          ctx.globalAlpha = goodA;
          ctx.strokeStyle = PAL.amber;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x0, segs[i - 1].y1);
          ctx.lineTo(x0, s.y0);
          ctx.stroke();
          ctx.restore();
          if (i === 1) {
            label('20 min 拐点', x0 + 6, (gyOk + gyFail) / 2, { size: fsz(10.8, B), font: F_MONO, weight: 600, fill: PAL.amber, a: goodA });
          }
        }
        ctx.save();
        ctx.globalAlpha = goodA;
        ctx.strokeStyle = s.col;
        ctx.lineWidth = 3.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, s.y0);
        ctx.lineTo(x1, s.y1);
        ctx.stroke();
        ctx.restore();
        dot(x0, s.y0, 4.2, s.col, goodA);
      });

      const milA = goodA * ramp(fGood, 0.44, 0.74);
      if (milA > 0) {
        const ms = ['① 0-20m正常', '② 20m+必崩', '③ 重启仍崩', '④ 冷却恢复'];
        const mw = (B.w - 20) / 4;
        ms.forEach((m, i) => {
          label(m, B.x + 10 + mw * (i + 0.5), chartY + chartH - sp(15, B), {
            size: fsz(10.5, B), font: F_MONO, weight: 600,
            fill: (i === 1 || i === 2) ? PAL.red : PAL.teal, align: 'center', a: milA
          });
        });
      }

      const clueT = ramp(fGood, 0.64, 0.84);
      if (clueT > 0) {
        const fy = B.y + B.h - footH;
        box(B.x, fy, B.w, footH, { fill: '#0e2022', stroke: PAL.teal, lw: 1.5, r: 9, a: goodA * clueT });
        label('✓ 原始证据自动指向真相：', B.x + 12, fy + sp(16, B), { size: fsz(11.5, B), font: F_MONO, weight: 600, fill: PAL.teal, a: goodA * clueT });
        drawWrap('冷机正常、热机 20 分钟必挂、换内存无效 → 高度指向散热 / 热稳定性故障。',
          B.x + 12, fy + sp(28, B), B.w - 24, { size: fsz(12.2, B), lh: 1.38, fill: PAL.ink, a: goodA * clueT, maxLines: 2 });
      }
    }
  }

  /* ==================== 09 & 10 · XY PROBLEM ==================== */
  function sceneXY(P, B) {
    const a = spanAlpha(P, 'xy-bad', 'xy-good');
    if (a <= 0) return;
    const fBad = clamp(P - at('xy-bad', 0));
    const fGood = clamp(P - at('xy-good', 0));
    const hitWall = ramp(fBad, 0.16, 0.74);
    const reveal = ramp(fGood, 0.10, 0.52);
    const shortcut = ramp(fGood, 0.42, 0.82);

    label('XY PROBLEM // 描述目标 X，而非死磕过程 Y', B.x, B.y + 8, { size: fsz(13, B), font: F_MONO, weight: 600, fill: PAL.sub, a });

    const areaY = B.y + sp(32, B);
    const areaH = B.h - sp(38, B);
    box(B.x, areaY, B.w, areaH, { fill: PAL.card, stroke: PAL.border, r: 10, a });

    const pad = B.compact ? 12 : 18;
    const nodeR = B.compact ? 22 : 28;
    const startX = B.x + pad + nodeR + 2;
    const startY = areaY + areaH * 0.48;

    const yBoxW = Math.min(B.w * (B.compact ? 0.62 : 0.54), 310);
    const yBoxH = sp(78, B);
    const yBoxX = B.x + B.w - pad - yBoxW;
    const yBoxY = areaY + areaH * 0.64 - yBoxH / 2;

    const xBoxW = yBoxW;
    const xBoxH = sp(78, B);
    const xBoxX = yBoxX;
    const xBoxY = areaY + areaH * 0.25 - xBoxH / 2;

    const yDim = lerp(1, 0.30, shortcut);
    ctx.save();
    ctx.globalAlpha = a * hitWall * yDim;
    ctx.strokeStyle = PAL.red;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(startX + nodeR, startY);
    ctx.quadraticCurveTo(lerp(startX + nodeR, yBoxX, 0.45), yBoxY + yBoxH / 2, lerp(startX + nodeR, yBoxX - 10, hitWall), yBoxY + yBoxH / 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = a * hitWall * yDim;
    ctx.strokeStyle = PAL.red;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(yBoxX - 8, yBoxY + 6);
    ctx.lineTo(yBoxX - 8, yBoxY + yBoxH - 6);
    ctx.stroke();
    ctx.restore();

    box(yBoxX, yBoxY, yBoxW, yBoxH, { fill: '#1a1114', stroke: PAL.red, lw: 1.5, r: 9, a: a * hitWall * yDim });
    label('过程卡点 Y · 死胡同', yBoxX + 11, yBoxY + sp(18, B), { size: fsz(11.2, B), font: F_MONO, weight: 600, fill: PAL.red, a: a * hitWall * yDim });
    drawWrap('“怎么从绘图工具取色器里拿到十六进制 RGB？”', yBoxX + 11, yBoxY + sp(31, B), yBoxW - 22, {
      size: fsz(12.2, B), lh: 1.38, fill: PAL.ink, a: a * hitWall * yDim, maxLines: 2
    });

    box(xBoxX, xBoxY, xBoxW, xBoxH, {
      fill: reveal > 0.3 ? '#0e2226' : '#10151d',
      stroke: reveal > 0.3 ? PAL.teal : PAL.dim,
      lw: reveal > 0.3 ? 1.8 : 1, r: 9, a
    });
    if (reveal < 0.5) {
      label('真实目标 X（被隐藏）', xBoxX + xBoxW / 2, xBoxY + xBoxH * 0.38, {
        size: fsz(11.8, B), font: F_MONO, fill: PAL.dim, align: 'center', a: a * (1 - reveal * 2)
      });
      label('? ? ?', xBoxX + xBoxW / 2, xBoxY + xBoxH * 0.70, {
        size: fsz(16, B), font: F_MONO, weight: 700, fill: PAL.dim, align: 'center', a: a * (1 - reveal * 2)
      });
    }
    if (reveal > 0.25) {
      const ra = a * ramp(fGood, 0.22, 0.52);
      label('✓ 最终目标 X（摊开在开头）', xBoxX + 11, xBoxY + sp(18, B), { size: fsz(11.2, B), font: F_MONO, weight: 600, fill: PAL.teal, a: ra });
      drawWrap('“把图片的色码表（color table）替换成自选配色”', xBoxX + 11, xBoxY + sp(31, B), xBoxW - 22, {
        size: fsz(12.2, B), lh: 1.38, weight: 600, fill: PAL.ink, a: ra, maxLines: 2
      });
    }

    if (shortcut > 0.02) {
      ctx.save();
      ctx.globalAlpha = a * shortcut;
      ctx.strokeStyle = PAL.teal;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      const sx = startX + nodeR, sy = startY;
      const ex = xBoxX - 6, ey = xBoxY + xBoxH / 2;
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(lerp(sx, ex, 0.4), ey - 16, lerp(sx, ex, shortcut), lerp(sy, ey, shortcut));
      ctx.stroke();
      ctx.restore();
      if (shortcut > 0.65) {
        pill('✓ 换用更合适的色表工具 · 一步到位', B.x + B.w / 2, areaY + areaH - sp(20, B), {
          size: fsz(11.5, B), fill: PAL.teal, bg: PAL.tealSoft, stroke: PAL.teal, align: 'center', a: a * ramp(fGood, 0.62, 0.82), padX: 8, padY: 3
        });
      }
    } else if (hitWall > 0.5) {
      pill('✕ 只问 Y 会把专家锁死在你的笨路径上', B.x + B.w / 2, areaY + areaH - sp(20, B), {
        size: fsz(11.5, B), fill: PAL.red, bg: PAL.redSoft, stroke: PAL.red, align: 'center', a: a * ramp(fBad, 0.52, 0.78), padX: 8, padY: 3
      });
    }

    dot(startX, startY, nodeR, PAL.card2, a);
    ring(startX, startY, nodeR, shortcut > 0.3 ? PAL.teal : PAL.amber, 2, a);
    label('提问者', startX, startY, { size: fsz(11.5, B), weight: 600, fill: PAL.ink, align: 'center', a });
  }

  /* ==================== 11 · MINIMAL REPRO ==================== */
  function sceneMinimal(P, B) {
    const a = spanAlpha(P, 'minimal');
    if (a <= 0) return;
    const f = clamp(P - at('minimal', 0));
    const trim = ramp(f, 0.16, 0.58);
    const assertT = ramp(f, 0.54, 0.82);

    const lineCount = Math.round(lerp(340, 12, trim));
    label('MINIMAL REPRO // 裁剪最小复现用例', B.x, B.y + 8, { size: fsz(13, B), font: F_MONO, weight: 600, fill: PAL.sub, a });
    pill(`${lineCount} 行代码`, B.x + B.w, B.y + 8, {
      size: fsz(11.5, B),
      fill: trim > 0.6 ? PAL.teal : PAL.red,
      bg: trim > 0.6 ? PAL.tealSoft : PAL.redSoft,
      stroke: trim > 0.6 ? PAL.teal : PAL.red, align: 'right', a, padX: 8, padY: 3
    });

    const codeLines = [
      { txt: 'import utils, config, logger  # 无关依赖', keep: false },
      { txt: 'load_env(".env"); init_metrics()  # 噪音', keep: false },
      { txt: 'for _ in range(200): cache.warm()', keep: false },
      { txt: '04 | def parse_color(hex_str):', keep: true },
      { txt: '05 |   raw = hex_str.strip().lstrip("#")', keep: true },
      { txt: '06 |   vals = [int(raw[i:i+2],16) for i in (0,2,4)]', keep: true },
      { txt: '07 |   return vals  # <-- 异常处', keep: true, focus: true },
      { txt: '08 | print(parse_color("#0F0"))', keep: true },
      { txt: '# ... 省略 310 行无关业务逻辑 ...', keep: false },
      { txt: 'send_email(); write_db(); render_ui()', keep: false }
    ];

    const topY = B.y + sp(32, B);
    const footH = sp(72, B);
    const edH = B.h - sp(42, B) - footH;
    box(B.x, topY, B.w, edH, { fill: '#0b1017', stroke: trim > 0.6 ? PAL.teal : PAL.border, r: 10, a });

    let curY = topY + sp(14, B);
    const rowFull = Math.min((edH - sp(28, B)) / codeLines.length, sp(28, B));

    codeLines.forEach(ln => {
      const h = ln.keep ? rowFull * lerp(1, 1.32, trim) : rowFull * (1 - trim * 0.85);
      const la = ln.keep ? a : a * (1 - trim);
      if (la > 0.03) {
        if (ln.focus && trim > 0.3) {
          box(B.x + 8, curY - 2, B.w - 16, h, { fill: 'rgba(240, 165, 0, 0.14)', stroke: PAL.amber, lw: 1, r: 5, a: a * trim });
        }
        const tSz = fsz(12, B);
        const clipped = wrapLines(ln.txt, B.w - 28, tSz, F_MONO, ln.focus ? 600 : 400)[0] || ln.txt;
        label(clipped, B.x + 14, curY + h / 2 - 1, {
          size: tSz, font: F_MONO, weight: ln.focus ? 600 : 400,
          fill: ln.focus ? PAL.amber : (ln.keep ? PAL.ink : PAL.dim), a: la
        });
      }
      curY += h;
    });

    const fy = B.y + B.h - footH;
    box(B.x, fy, B.w, footH, { fill: '#0e1f22', stroke: PAL.teal, lw: 1.5, r: 9, a: a * assertT });
    label('✓ 附上一句精准预期对比：', B.x + 12, fy + sp(17, B), { size: fsz(11.5, B), font: F_MONO, weight: 600, fill: PAL.teal, a: a * assertT });
    drawWrap('“在第 7 行之后，我期待输出 <x>，但实际得到 <y>。” —— 省去 95% 无关阅读时间。',
      B.x + 12, fy + sp(31, B), B.w - 24, { size: fsz(12.5, B), lh: 1.38, fill: PAL.ink, a: a * assertT, maxLines: 2 });
  }

  /* ==================== 12 · FOUR TRAPS ==================== */
  function sceneTraps(P, B) {
    const a = spanAlpha(P, 'traps');
    if (a <= 0) return;
    const f = clamp(P - at('traps', 0));

    label('ANTIPATTERN LINT // 四大雷区与正确替代', B.x, B.y + 8, { size: fsz(13, B), font: F_MONO, weight: 600, fill: PAL.sub, a });

    const items = [
      { bad: '✕ 动辄声称“找到 Bug”', good: '✓ 写成“我可能做错了什么”，给复现步骤' },
      { bad: '✕ 标题写“紧急！！！”', good: '✓ 你的紧急不是别人的，用事实标题吸引关注' },
      { bad: '✕ “我只是个可悲新手…”', good: '✓ 别用低声下气替代功课，平等交代背景' },
      { bad: '✕ 末尾加“有人能帮我吗？”', good: '✓ 删掉无意义是非问句，写清具体诉求' }
    ];

    const topY = B.y + sp(32, B);
    const gridH = B.h - sp(36, B);
    const gap = 9;
    const cols = B.compact ? 1 : 2;
    const rows = B.compact ? 4 : 2;
    const cwCard = (B.w - gap * (cols - 1)) / cols;
    const chCard = (gridH - gap * (rows - 1)) / rows;

    items.forEach((it, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const cx = B.x + col * (cwCard + gap);
      const cy = topY + row * (chCard + gap);
      const flip = ramp(f, 0.10 + i * 0.16, 0.34 + i * 0.16);

      box(cx, cy, cwCard, chCard, {
        fill: flip > 0.4 ? '#0f1d21' : '#181115',
        stroke: flip > 0.4 ? PAL.teal : PAL.red,
        lw: 1.4, r: 9, a
      });

      const pad = 12;
      label(it.bad, cx + pad, cy + chCard * (B.compact ? 0.30 : 0.25), {
        size: fsz(13, B), weight: 600, fill: PAL.red, a: a * lerp(1, 0.55, flip)
      });

      if (flip > 0.05) {
        const gy = cy + chCard * (B.compact ? 0.52 : 0.46);
        drawWrap(it.good, cx + pad, gy, cwCard - pad * 2, {
          size: fsz(13, B), lh: 1.38, weight: 600, fill: PAL.teal, a: a * flip, maxLines: 2
        });
      }
    });
  }

  /* ==================== 13 · RTFM / STFW ==================== */
  function sceneRTFM(P, B) {
    const a = spanAlpha(P, 'rtfm');
    if (a <= 0) return;
    const f = clamp(P - at('rtfm', 0));
    const decode = ramp(f, 0.12, 0.42);
    const compare = ramp(f, 0.44, 0.82);

    label('DECODE REPLY // 收到 RTFM / STFW 别急着上火', B.x, B.y + 8, { size: fsz(13, B), font: F_MONO, weight: 600, fill: PAL.sub, a });

    const topY = B.y + sp(32, B);
    const topH = (B.h - sp(42, B)) * 0.39;
    box(B.x, topY, B.w, topH, { fill: PAL.card, stroke: PAL.amber, lw: 1.3, r: 10, a });
    label('RTFM  /  STFW', B.x + 14, topY + topH * 0.26, { size: fsz(20, B), font: F_KEY, weight: 600, fill: PAL.amber, a });
    label('Read The Manual · Search The Web', B.x + 14, topY + topH * 0.50, { size: fsz(11.5, B), font: F_MONO, fill: PAL.sub, a });

    if (decode > 0) {
      const py = topY + topH * 0.78;
      const pSz = fsz(11.2, B);
      const w1 = pill('① 答案极易查到', B.x + 14, py, { size: pSz, fill: PAL.teal, bg: PAL.tealSoft, stroke: PAL.teal, a: a * decode, padX: 8, padY: 3 });
      pill('② 自己查学得更深', B.x + 14 + w1 + 8, py, { size: pSz, fill: PAL.teal, bg: PAL.tealSoft, stroke: PAL.teal, a: a * decode, padX: 8, padY: 3 });
    }

    if (compare > 0.02) {
      const botY = topY + topH + 10;
      const botH = B.y + B.h - botY;
      box(B.x, botY, B.w, botH, { fill: PAL.card, stroke: PAL.border, r: 10, a: a * compare });
      drawWrap('前辈回复：“看来是 zentry 卡住了，先清除它。” → 如何追问？',
        B.x + 12, botY + sp(12, B), B.w - 24, { size: fsz(11.8, B), lh: 1.35, font: F_MONO, fill: PAL.sub, a: a * compare, maxLines: 2 });

      const b1Y = botY + (B.compact ? sp(46, B) : sp(38, B));
      const b1H = sp(40, B);
      box(B.x + 12, b1Y, B.w - 24, b1H, { fill: '#1a1114', stroke: PAL.red, r: 7, a: a * compare });
      label('✕ 蠢追问：“zentry 是什么？”（零查阅）', B.x + 20, b1Y + b1H / 2, {
        size: fsz(12.2, B), fill: '#ffb8b5', a: a * compare
      });

      const gT = ramp(f, 0.58, 0.84);
      const b2Y = b1Y + b1H + 8;
      const b2H = botY + botH - b2Y - 10;
      box(B.x + 12, b2Y, B.w - 24, b2H, { fill: '#0e2124', stroke: PAL.teal, lw: 1.5, r: 7, a: a * gT });
      label('✓ 聪明追问（展示已查到的线索）：', B.x + 20, b2Y + sp(15, B), { size: fsz(11.2, B), font: F_MONO, weight: 600, fill: PAL.teal, a: a * gT });
      drawWrap('“我看过说明，只有 -z 和 -p 提到 zentries，但未写清怎么清除。您指哪一个，还是我漏看了？”',
        B.x + 20, b2Y + sp(27, B), B.w - 40, { size: fsz(12.2, B), lh: 1.38, fill: PAL.ink, a: a * gT, maxLines: 3 });
    }
  }

  /* ==================== 14 · FOLLOW-UP ==================== */
  function sceneFollowup(P, B) {
    const a = spanAlpha(P, 'followup');
    if (a <= 0) return;
    const f = clamp(P - at('followup', 0));
    const solve = ramp(f, 0.14, 0.44);
    const ripple = ramp(f, 0.46, 0.84);

    label('CLOSE THE LOOP // 结案回访与社区复利', B.x, B.y + 8, { size: fsz(13, B), font: F_MONO, weight: 600, fill: PAL.sub, a });

    const topY = B.y + sp(34, B);
    const cardH = sp(118, B);
    box(B.x, topY, B.w, cardH, {
      fill: solve > 0.4 ? '#0f1f22' : PAL.card,
      stroke: solve > 0.4 ? PAL.teal : PAL.amber, lw: 1.6, r: 10, a
    });
    const pw = pill(solve > 0.4 ? '✓ [已解决]' : '… [排查中]', B.x + 14, topY + sp(22, B), {
      size: fsz(11.2, B),
      fill: solve > 0.4 ? PAL.teal : PAL.amber,
      bg: solve > 0.4 ? PAL.tealSoft : PAL.amberSoft,
      stroke: solve > 0.4 ? PAL.teal : PAL.amber, a, padX: 8, padY: 3
    });
    label('LAN 间歇丢包与连接重置', B.x + 14 + pw + 10, topY + sp(22, B), { size: fsz(13.5, B), weight: 600, a });
    if (solve > 0.1) {
      drawWrap('简短回访：“你好，原来是网线接口出了问题！谢谢大家 —— Bill”',
        B.x + 14, topY + sp(44, B), B.w - 28, { size: fsz(12.8, B), lh: 1.38, fill: PAL.ink, a: a * solve, maxLines: 2 });
      drawWrap('① 省去热心人重复排查  ② 沉淀为可检索活答案',
        B.x + 14, topY + cardH - sp(24, B), B.w - 28, { size: fsz(11, B), font: F_MONO, fill: PAL.teal, a: a * solve, maxLines: 1 });
    }

    if (ripple > 0.02) {
      const originX = B.x + B.w / 2, originY = topY + cardH;
      const midY = originY + (B.y + B.h - originY) * 0.35;
      const targetH = sp(54, B);
      const targetY = B.y + B.h - targetH;

      ctx.save();
      ctx.globalAlpha = a * ripple;
      ctx.strokeStyle = PAL.amber;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(originX, lerp(originY, midY - 13, ripple));
      ctx.stroke();
      ctx.restore();

      pill('SEARCH INDEX · 永久归档命中', originX, midY, {
        size: fsz(11.5, B), fill: PAL.amber, bg: PAL.amberSoft, stroke: PAL.amber, align: 'center', a: a * ripple, padX: 9, padY: 3
      });

      const kids = ['后来者 #1', '后来者 #2', '后来者 #3'];
      const subs = ['次月搜到 ✓', '半年后搜到 ✓', '三年后搜到 ✓'];
      const kw = (B.w - 16) / 3;
      kids.forEach((k, i) => {
        const kx = B.x + i * (kw + 8) + kw / 2;
        const kt = ramp(f, 0.56 + i * 0.07, 0.76 + i * 0.07);
        if (kt <= 0) return;
        ctx.save();
        ctx.globalAlpha = a * kt;
        ctx.strokeStyle = PAL.teal;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(originX, midY + 13);
        ctx.lineTo(lerp(originX, kx, kt), lerp(midY + 13, targetY, kt));
        ctx.stroke();
        ctx.restore();

        box(kx - kw / 2, targetY, kw, targetH, { fill: PAL.card2, stroke: PAL.teal, r: 8, a: a * kt });
        label(k, kx, targetY + targetH * 0.36, { size: fsz(12, B), weight: 600, fill: PAL.ink, align: 'center', a: a * kt });
        label(subs[i], kx, targetY + targetH * 0.70, { size: fsz(10.8, B), font: F_MONO, fill: PAL.teal, align: 'center', a: a * kt });
      });
    }
  }

  /* ==================== 15 · LKML 2001 ==================== */
  function sceneLKML(P, B) {
    const a = spanAlpha(P, 'lkml');
    if (a <= 0) return;
    const f = clamp(P - at('lkml', 0));

    label('ORIGIN ARCHIVE // 2001-08 · Linux Kernel List', B.x, B.y + 8, { size: fsz(12.5, B), font: F_MONO, weight: 600, fill: PAL.amber, a });

    const topY = B.y + sp(30, B);
    const hdrH = sp(56, B);
    box(B.x, topY, B.w, hdrH, { fill: PAL.card2, stroke: PAL.borderHi, r: 9, a });
    label('From: Eric S. Raymond · To: linux-kernel (lkml)', B.x + 12, topY + sp(17, B), { size: fsz(11.2, B), font: F_MONO, fill: PAL.sub, a });
    label('Subject: Tyan S2464 主板无法解释的锁定现象', B.x + 12, topY + sp(37, B), { size: fsz(13, B), weight: 600, fill: PAL.ink, a });

    const blocks = [
      { k: '① 展示走过的弯路', col: PAL.amber, txt: '“我在 S2464 主板上试过了 X、Y、Z 无效，又试了 A、B、C……”' },
      { k: '② 指出精准异常点', col: PAL.blue, txt: '“请注意尝试 C 时的奇怪现象：florbish 正在触发意外行为。”' },
      { k: '③ 请求启示而非直接要答案', col: PAL.teal, txt: '“有谁知道接下来我该做些什么诊断测试，才能找出根因？”' }
    ];

    const footH = sp(44, B);
    const listY = topY + hdrH + 10;
    const availH = B.y + B.h - listY - footH - 10;
    const bh = Math.min((availH - 16) / 3, sp(78, B));

    blocks.forEach((bk, i) => {
      const bt = ramp(f, 0.10 + i * 0.18, 0.30 + i * 0.18);
      if (bt <= 0) return;
      const by = listY + i * (bh + 8) + (1 - bt) * 10;
      box(B.x, by, B.w, bh, { fill: PAL.card, stroke: bk.col, lw: 1.4, r: 8, a: a * bt });
      label(bk.k, B.x + 12, by + sp(16, B), { size: fsz(11.5, B), font: F_MONO, weight: 600, fill: bk.col, a: a * bt });
      drawWrap(bk.txt, B.x + 12, by + sp(28, B), B.w - 24, { size: fsz(12.5, B), lh: 1.36, fill: PAL.ink, a: a * bt, maxLines: 2 });
    });

    const endT = ramp(f, 0.64, 0.84);
    if (endT > 0) {
      const fy = B.y + B.h - footH;
      box(B.x, fy, B.w, footH, { fill: 'rgba(240, 165, 0, 0.10)', stroke: PAL.amber, r: 8, a: a * endT });
      label('★ 这封帖子赢得内核专家热心回应，直接催生了本指南。', B.x + B.w / 2, fy + footH / 2, {
        size: fsz(12, B), weight: 600, fill: PAL.amber, align: 'center', a: a * endT
      });
    }
  }

  /* ==================== 16 · VERDICT ==================== */
  function sceneVerdict(P, B) {
    const a = spanAlpha(P, 'verdict');
    if (a <= 0) return;
    const f = clamp(P - at('verdict', 0));

    label('SMART QUESTION CHECKLIST // 发出前 5 步终检', B.x, B.y + 8, { size: fsz(13, B), font: F_MONO, weight: 600, fill: PAL.teal, a });

    const steps = [
      ['01', '做足 7 步自查', '开头交代搜过什么、试过什么、排除了什么'],
      ['02', '目标 —— 差异标题', '50 字内写清环境、对象与具体异常，不喊紧急'],
      ['03', '原始症状 + 目标 X', '展示时间线与事实证据，拒绝猜测与 XY 陷阱'],
      ['04', '最小可复现用例', '裁掉无关噪音，标出期望 <x> 与实际 <y>'],
      ['05', '善始善终留回访', '解决后加 [已解决] 并简述根因，惠及社区']
    ];

    const topY = B.y + sp(32, B);
    const footH = sp(42, B);
    const gap = 7;
    const availH = B.h - sp(42, B) - footH;
    const rh = Math.min((availH - gap * 4) / 5, sp(62, B));

    steps.forEach(([num, title, desc], i) => {
      const t = ramp(f, 0.06 + i * 0.11, 0.22 + i * 0.11);
      if (t <= 0) return;
      const ry = topY + i * (rh + gap) + (1 - t) * 10;
      box(B.x, ry, B.w, rh, { fill: '#0f1c20', stroke: PAL.teal, lw: 1.3, r: 9, a: a * t });
      const pw = pill(num, B.x + 12, ry + rh / 2, { size: fsz(11.5, B), fill: PAL.bg, bg: PAL.teal, stroke: PAL.teal, a: a * t, padX: 7, padY: 3 });
      const tx = B.x + 12 + pw + 12;
      label(title, tx, ry + rh * 0.34, { size: fsz(13.5, B), weight: 600, fill: PAL.ink, a: a * t });
      const dLine = wrapLines(desc, B.x + B.w - tx - 12, fsz(11.5, B), F_UI, 400)[0] || desc;
      label(dLine, tx, ry + rh * 0.69, { size: fsz(11.5, B), fill: PAL.sub, a: a * t });
    });

    const cta = ramp(f, 0.64, 0.84);
    if (cta > 0) {
      const fy = B.y + B.h - footH;
      box(B.x, fy, B.w, footH, { fill: PAL.amberSoft, stroke: PAL.amber, lw: 1.4, r: 8, a: a * cta });
      label('READY · 继续向下滚动，挑战 3 道原书实战诊断题 ↓', B.x + B.w / 2, fy + footH / 2, {
        size: fsz(12, B), font: F_MONO, weight: 600, fill: PAL.amber, align: 'center', a: a * cta
      });
    }
  }

  scrollStory(P => {
    const B = stageBox();
    drawChrome(P, B);
    sceneInbox(P, B);
    sceneEconomy(P, B);
    scenePrep7(P, B);
    sceneChannel(P, B);
    sceneSubject(P, B);
    sceneSymptoms(P, B);
    sceneXY(P, B);
    sceneMinimal(P, B);
    sceneTraps(P, B);
    sceneRTFM(P, B);
    sceneFollowup(P, B);
    sceneLKML(P, B);
    sceneVerdict(P, B);
    paperTop(0.55);
  });
})();
