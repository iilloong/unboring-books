/* ==========================================================================
   Unboring Books · Shared Static Learning Runtime (v1)
   - Zero dependencies, works over file://, localhost, and GitHub Pages
   - Persists theme, reading depth, sources toggle, predictions, labs, quizzes, memo
   - Bridges diagnostic quiz buttons directly to live Canvas simulations
   ========================================================================== */
(function () {
  "use strict";

  var STORE_KEY = "unboring-books-v1";
  var memoryStore = null;
  var storageOk = true;

  try {
    localStorage.setItem("__ub_probe__", "1");
    localStorage.removeItem("__ub_probe__");
  } catch (e) {
    storageOk = false;
  }

  function defaultState() {
    return {
      version: 1,
      prefs: {
        theme: null,
        depth: "intuition",
        showSources: false
      },
      books: {}
    };
  }

  function readState() {
    if (storageOk) {
      try {
        var raw = localStorage.getItem(STORE_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object") {
            if (!parsed.prefs) parsed.prefs = defaultState().prefs;
            if (!parsed.books) parsed.books = {};
            memoryStore = parsed;
            return parsed;
          }
        }
      } catch (e) { /* fall through */ }
    }
    if (!memoryStore) memoryStore = defaultState();
    return memoryStore;
  }

  function writeState(st) {
    memoryStore = st;
    if (storageOk) {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(st));
      } catch (e) { /* private mode */ }
    }
  }

  function ensureChapter(st, bookSlug, chapterId) {
    if (!st.books[bookSlug]) {
      st.books[bookSlug] = { lastChapter: chapterId || "index", chapters: {} };
    }
    if (chapterId && !st.books[bookSlug].chapters[chapterId]) {
      st.books[bookSlug].chapters[chapterId] = {
        labs: {},
        predictions: {},
        quizzes: {},
        memo: "",
        updatedAt: null
      };
    }
    return chapterId ? st.books[bookSlug].chapters[chapterId] : st.books[bookSlug];
  }

  /* ==================== Toast ==================== */
  var toastEl = null;
  var toastTimer = null;
  function showToast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "ub-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("is-show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      if (toastEl) toastEl.classList.remove("is-show");
    }, 2600);
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast(successMsg);
      }, function () {
        fallbackCopy(text, successMsg);
      });
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(successMsg);
    } catch (e) {
      showToast("浏览器限制了自动复制，可手动选中复制。");
    }
    document.body.removeChild(ta);
  }

  /* ==================== Theme, Depth & Sources ==================== */
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    var btn = document.getElementById("ub-theme-btn");
    if (btn) {
      btn.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
      btn.textContent = theme === "dark" ? "☀ 日间纸面" : "☾ 夜读";
    }
  }

  function applyDepth(depth) {
    document.body.setAttribute("data-depth", depth);
    var btns = document.querySelectorAll("[data-depth-choice]");
    for (var i = 0; i < btns.length; i++) {
      var active = btns[i].getAttribute("data-depth-choice") === depth;
      btns[i].setAttribute("aria-pressed", active ? "true" : "false");
    }
    var drawers = document.querySelectorAll("details.deep-drawer");
    for (var j = 0; j < drawers.length; j++) {
      if (depth === "deep") {
        drawers[j].setAttribute("open", "");
      } else {
        drawers[j].removeAttribute("open");
      }
    }
  }

  function applySources(show) {
    if (show) {
      document.body.classList.add("show-sources");
    } else {
      document.body.classList.remove("show-sources");
    }
    var btn = document.getElementById("ub-source-btn");
    if (btn) {
      btn.setAttribute("aria-pressed", show ? "true" : "false");
      btn.textContent = show ? "✓ 出处已展开" : "📎 显示出处";
    }
  }

  /* ==================== Reading Progress & Active TOC ==================== */
  function initScrollChrome() {
    var bar = document.getElementById("read-bar");
    function updateBar() {
      if (!bar) return;
      var h = document.documentElement.scrollHeight - window.innerHeight;
      var pct = h > 0 ? Math.max(0, Math.min(1, window.scrollY / h)) : 0;
      bar.style.transform = "scaleX(" + pct.toFixed(4) + ")";
    }
    window.addEventListener("scroll", updateBar, { passive: true });
    window.addEventListener("resize", updateBar);
    updateBar();

    var tocLinks = document.querySelectorAll("#toc-list a[href^='#']");
    if (tocLinks.length > 0 && "IntersectionObserver" in window) {
      var sections = [];
      for (var i = 0; i < tocLinks.length; i++) {
        var id = tocLinks[i].getAttribute("href").slice(1);
        var sec = document.getElementById(id);
        if (sec) sections.push({ id: id, el: sec, link: tocLinks[i] });
      }
      var io = new IntersectionObserver(function (entries) {
        for (var k = 0; k < entries.length; k++) {
          if (entries[k].isIntersecting) {
            var activeId = entries[k].target.id;
            for (var m = 0; m < sections.length; m++) {
              sections[m].link.classList.toggle("active", sections[m].id === activeId);
            }
          }
        }
      }, { rootMargin: "-18% 0px -68% 0px", threshold: 0 });
      for (var s = 0; s < sections.length; s++) {
        io.observe(sections[s].el);
      }
    }

    // Keep mobile TOC collapsible, desktop open
    var tocDetails = document.getElementById("toc-details");
    function syncTocOpen() {
      if (!tocDetails) return;
      if (window.innerWidth >= 1060) {
        tocDetails.setAttribute("open", "");
      } else {
        tocDetails.removeAttribute("open");
      }
    }
    window.addEventListener("resize", syncTocOpen);
    syncTocOpen();
  }

  /* ==================== Mastery & Progress Counters ==================== */
  function updateMasteryUI(bookSlug, chapterId) {
    var st = readState();
    var ch = ensureChapter(st, bookSlug, chapterId);
    var quizCards = document.querySelectorAll(".quiz-card[data-qid]");
    var totalQ = quizCards.length;
    var rightQ = 0;
    for (var i = 0; i < quizCards.length; i++) {
      var qid = quizCards[i].getAttribute("data-qid");
      if (ch.quizzes[qid] && ch.quizzes[qid].correct) rightQ++;
    }
    var countEl = document.getElementById("mastery-count");
    var fillEl = document.getElementById("mastery-fill");
    var labsEl = document.getElementById("labs-tried-count");
    if (countEl) countEl.textContent = rightQ + " / " + totalQ;
    if (fillEl) {
      var pct = totalQ > 0 ? Math.round((rightQ / totalQ) * 100) : 0;
      fillEl.style.width = pct + "%";
    }
    if (labsEl) {
      var tried = Object.keys(ch.labs || {}).length;
      var totalLabs = document.querySelectorAll(".instrument[data-lab-id]").length;
      labsEl.textContent = "已实操实验 " + tried + " / " + totalLabs;
    }
  }

  /* ==================== Ask-AI Block Buttons ==================== */
  function initAskAI(bookTitle, chapterTitle) {
    var btns = document.querySelectorAll(".ask-ai-btn");
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          var topic = btn.getAttribute("data-topic") || "当前概念";
          var context = btn.getAttribute("data-context") || "";
          var source = btn.getAttribute("data-source-ref") || "";
          var prompt =
            "我正在阅读《" + bookTitle + "》的「" + chapterTitle + "」，停留在「" + topic + "」这一节。\n" +
            (context ? "核心机制/公式：" + context + "\n" : "") +
            (source ? "参考脉络：" + source + "\n" : "") +
            "请帮我：\n1. 用一个日常直觉例子再解释一遍它为什么成立；\n2. 指出初学者最容易把它和哪个相近概念混淆；\n3. 举一个这个模型会失效的真实反例。";
          copyText(prompt, "已复制「" + topic + "」追问 Prompt，可直接粘贴给任意 AI！");
        });
      })(btns[i]);
    }
  }

  /* ==================== Predictions (先猜后验) ==================== */
  function initPredictions(bookSlug, chapterId) {
    var st = readState();
    var ch = ensureChapter(st, bookSlug, chapterId);
    var cards = document.querySelectorAll(".predict-card[data-pid]");
    for (var i = 0; i < cards.length; i++) {
      (function (card) {
        var pid = card.getAttribute("data-pid");
        var opts = card.querySelectorAll(".predict-opt");
        var statusEl = card.querySelector(".predict-status");
        var revealEl = card.querySelector(".predict-reveal");

        function renderPick(choiceKey) {
          for (var j = 0; j < opts.length; j++) {
            var k = opts[j].getAttribute("data-choice");
            opts[j].classList.toggle("is-picked", k === choiceKey);
          }
          if (statusEl) {
            statusEl.textContent = "已押注：" + choiceKey + " · 快去下方实验台验证";
          }
          var latestCh = ensureChapter(readState(), bookSlug, chapterId);
          if (revealEl && latestCh.labs[card.getAttribute("data-for-lab")]) {
            revealEl.classList.add("is-open");
          }
        }

        if (ch.predictions[pid]) {
          renderPick(ch.predictions[pid]);
        }

        for (var m = 0; m < opts.length; m++) {
          (function (btn) {
            btn.addEventListener("click", function () {
              var choice = btn.getAttribute("data-choice");
              var curSt = readState();
              var curCh = ensureChapter(curSt, bookSlug, chapterId);
              curCh.predictions[pid] = choice;
              curCh.updatedAt = new Date().toISOString();
              writeState(curSt);
              renderPick(choice);
              showToast("直觉已锁定！现在操作下方实验台，看模型怎么回应你的猜测。");
            });
          })(opts[m]);
        }
      })(cards[i]);
    }
  }

  /* ==================== Diagnostic Quizzes ==================== */
  function initQuizzes(bookSlug, chapterId) {
    var st = readState();
    var ch = ensureChapter(st, bookSlug, chapterId);
    var cards = document.querySelectorAll(".quiz-card[data-qid]");

    for (var i = 0; i < cards.length; i++) {
      (function (card) {
        var qid = card.getAttribute("data-qid");
        var answer = card.getAttribute("data-answer");
        var opts = card.querySelectorAll(".quiz-opt");
        var explainEl = card.querySelector(".quiz-explain");

        function showResult(picked) {
          for (var j = 0; j < opts.length; j++) {
            var key = opts[j].getAttribute("data-opt");
            opts[j].classList.remove("is-right", "is-wrong");
            if (key === answer) {
              opts[j].classList.add("is-right");
            } else if (key === picked && picked !== answer) {
              opts[j].classList.add("is-wrong");
            }
          }
          if (explainEl) explainEl.classList.add("is-open");
        }

        if (ch.quizzes[qid] && ch.quizzes[qid].picked) {
          showResult(ch.quizzes[qid].picked);
        }

        for (var m = 0; m < opts.length; m++) {
          (function (btn) {
            btn.addEventListener("click", function () {
              var picked = btn.getAttribute("data-opt");
              var ok = picked === answer;
              var curSt = readState();
              var curCh = ensureChapter(curSt, bookSlug, chapterId);
              curCh.quizzes[qid] = { picked: picked, correct: ok, at: new Date().toISOString() };
              curCh.updatedAt = new Date().toISOString();
              writeState(curSt);
              showResult(picked);
              updateMasteryUI(bookSlug, chapterId);
            });
          })(opts[m]);
        }
      })(cards[i]);
    }

    // Jump-to-simulation verification buttons
    var jumpBtns = document.querySelectorAll(".jump-sim-btn[data-target-lab]");
    for (var k = 0; k < jumpBtns.length; k++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          var labId = btn.getAttribute("data-target-lab");
          var preset = btn.getAttribute("data-sim-preset") || "";
          var target = document.getElementById(labId);
          if (target) {
            target.scrollIntoView({ behavior: "smooth", block: "center" });
            target.classList.remove("is-flash");
            void target.offsetWidth;
            target.classList.add("is-flash");
            setTimeout(function () { target.classList.remove("is-flash"); }, 1600);
          }
          window.dispatchEvent(new CustomEvent("unboring:load-sim", {
            detail: { labId: labId, preset: preset }
          }));
          showToast("已将验证参数带入实验台，注意观察曲线变化！");
        });
      })(jumpBtns[k]);
    }
  }

  /* ==================== Reflection Memo ==================== */
  function initMemo(bookSlug, chapterId) {
    var ta = document.getElementById("chapter-memo");
    var statusEl = document.getElementById("memo-status");
    if (!ta) return;
    var st = readState();
    var ch = ensureChapter(st, bookSlug, chapterId);
    if (ch.memo) {
      ta.value = ch.memo;
      if (statusEl) statusEl.textContent = "已载入本机手记";
    }
    var timer = null;
    ta.addEventListener("input", function () {
      if (statusEl) statusEl.textContent = "保存中…";
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        var curSt = readState();
        var curCh = ensureChapter(curSt, bookSlug, chapterId);
        curCh.memo = ta.value;
        curCh.updatedAt = new Date().toISOString();
        writeState(curSt);
        if (statusEl) statusEl.textContent = "已自动保存至本机";
      }, 320);
    });
  }

  /* ==================== Cover Page Progress & Backup ==================== */
  function initCoverSync(bookSlug) {
    var st = readState();
    var book = st.books[bookSlug];
    var badges = document.querySelectorAll("[data-chapter-progress]");
    var sumLabs = 0, sumLabsTotal = 0, sumRight = 0, sumQTotal = 0;
    var CHAPTER_LABELS = {
      ch01: "第 01 站 · 原始汤与第一代复制子",
      ch02: "第 02 站 · 不朽的螺旋圈与赛艇选拔",
      ch03: "第 03 站 · 生存机器与预测未来",
      ch04: "第 04 站 · 亲缘系数与汉密尔顿法则",
      ch05: "第 05 站 · 鹰鸽博弈与 ESS",
      ch06: "第 06 站 · 世代之争与两性博弈",
      ch07: "第 07 站 · 重复囚徒困境",
      ch08: "第 08 站 · 觅母与延伸的表现型"
    };

    for (var i = 0; i < badges.length; i++) {
      var chId = badges[i].getAttribute("data-chapter-progress");
      var totalQ = parseInt(badges[i].getAttribute("data-total-q") || "4", 10);
      var totalLabs = parseInt(badges[i].getAttribute("data-total-labs") || "3", 10);
      sumLabsTotal += totalLabs;
      sumQTotal += totalQ;
      if (book && book.chapters && book.chapters[chId]) {
        var c = book.chapters[chId];
        var labsN = Object.keys(c.labs || {}).length;
        var qKeys = Object.keys(c.quizzes || {});
        var qRight = 0;
        for (var j = 0; j < qKeys.length; j++) {
          if (c.quizzes[qKeys[j]] && c.quizzes[qKeys[j]].correct) qRight++;
        }
        sumLabs += labsN;
        sumRight += qRight;
        badges[i].textContent = "实验 " + labsN + "/" + totalLabs + " · 诊断 " + qRight + "/" + totalQ;
      } else {
        badges[i].textContent = "尚未探索 · " + totalLabs + " 个实验 + " + totalQ + " 道诊断";
      }
    }

    var summaryEl = document.getElementById("ub-book-summary");
    if (summaryEl) {
      if (sumLabs > 0 || sumRight > 0) {
        summaryEl.textContent = "已实操 " + sumLabs + "/" + sumLabsTotal + " 个实验 · 掌握 " + sumRight + "/" + sumQTotal + " 道诊断";
      } else {
        summaryEl.textContent = "全书 8 站完结 · " + sumLabsTotal + " 个互动实验 · " + sumQTotal + " 道诊断题";
      }
    }

    var resumeBtn = document.getElementById("ub-resume-btn");
    if (resumeBtn && book && book.lastChapter && CHAPTER_LABELS[book.lastChapter]) {
      resumeBtn.href = book.lastChapter + "/";
      resumeBtn.textContent = "继续上次阅读：" + CHAPTER_LABELS[book.lastChapter] + " →";
      resumeBtn.style.display = "inline-flex";
    }

    var exportBtn = document.getElementById("ub-export-btn");
    if (exportBtn) {
      exportBtn.addEventListener("click", function () {
        var data = JSON.stringify(readState(), null, 2);
        copyText(data, "已将本机学习进度 JSON 复制到剪贴板，可保存备份。");
      });
    }
  }

  /* ==================== Public API ==================== */
  window.Unboring = {
    markLabTried: function (labId) {
      var bookSlug = document.body.getAttribute("data-book") || "selfish-gene";
      var chapterId = document.body.getAttribute("data-chapter") || "ch05";
      var st = readState();
      var ch = ensureChapter(st, bookSlug, chapterId);
      if (!ch.labs[labId]) {
        ch.labs[labId] = true;
        ch.updatedAt = new Date().toISOString();
        writeState(st);
        updateMasteryUI(bookSlug, chapterId);
      }
      // Reveal any prediction card linked to this lab if user already picked a bet
      var pred = document.querySelector('.predict-card[data-for-lab="' + labId + '"]');
      if (pred) {
        var pid = pred.getAttribute("data-pid");
        var rev = pred.querySelector(".predict-reveal");
        if (rev && ch.predictions[pid]) {
          rev.classList.add("is-open");
        }
      }
    },
    toast: showToast
  };

  /* ==================== Bootstrap ==================== */
  document.addEventListener("DOMContentLoaded", function () {
    var st = readState();
    var bookSlug = document.body.getAttribute("data-book") || "selfish-gene";
    var chapterId = document.body.getAttribute("data-chapter") || "";
    var bookTitle = document.body.getAttribute("data-book-title") || "自私的基因";
    var chapterTitle = document.body.getAttribute("data-chapter-title") || "全书总览";

    // Theme init
    var theme = st.prefs.theme;
    if (!theme) {
      theme = (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
    }
    applyTheme(theme);

    var themeBtn = document.getElementById("ub-theme-btn");
    if (themeBtn) {
      themeBtn.addEventListener("click", function () {
        var cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
        var next = cur === "dark" ? "light" : "dark";
        var curSt = readState();
        curSt.prefs.theme = next;
        writeState(curSt);
        applyTheme(next);
      });
    }

    // Depth init
    applyDepth(st.prefs.depth || "intuition");
    var depthBtns = document.querySelectorAll("[data-depth-choice]");
    for (var i = 0; i < depthBtns.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          var next = btn.getAttribute("data-depth-choice");
          var curSt = readState();
          curSt.prefs.depth = next;
          writeState(curSt);
          applyDepth(next);
          showToast(next === "deep" ? "已切至「深度模型版」：数学推导与学界修订已展开" : "已切至「直觉版」：深层推导已折叠，专注机制与模拟");
        });
      })(depthBtns[i]);
    }

    // Sources init
    applySources(!!st.prefs.showSources);
    var srcBtn = document.getElementById("ub-source-btn");
    if (srcBtn) {
      srcBtn.addEventListener("click", function () {
        var next = !document.body.classList.contains("show-sources");
        var curSt = readState();
        curSt.prefs.showSources = next;
        writeState(curSt);
        applySources(next);
      });
    }

    if (chapterId) {
      st.books[bookSlug] = st.books[bookSlug] || { lastChapter: chapterId, chapters: {} };
      st.books[bookSlug].lastChapter = chapterId;
      ensureChapter(st, bookSlug, chapterId);
      writeState(st);

      initScrollChrome();
      initAskAI(bookTitle, chapterTitle);
      initPredictions(bookSlug, chapterId);
      initQuizzes(bookSlug, chapterId);
      initMemo(bookSlug, chapterId);
      updateMasteryUI(bookSlug, chapterId);
    } else {
      initCoverSync(bookSlug);
    }
  });
})();
