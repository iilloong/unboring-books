# unboring-books

[![Online Bookshelf](https://img.shields.io/badge/Online_Bookshelf-GitHub_Pages-2563eb?style=flat-square)](https://iilloong.github.io/unboring-books/)
[![Deploy Pages](https://github.com/iilloong/unboring-books/actions/workflows/pages.yml/badge.svg)](https://github.com/iilloong/unboring-books/actions/workflows/pages.yml)
[![Book Requests](https://img.shields.io/badge/Book_Requests-Welcome-d97706?style=flat-square)](https://github.com/iilloong/unboring-books/issues/new?template=book-request.yml)

## 💡 为什么做这个项目？ / Why This Project?

说实话，直接啃大段纯文字的知识书籍和干货资料实在太枯燥了，很多时候翻两页就看不下去。

为了让学习过程变得**真正有趣**，我开始尝试用 [Papermorph](https://github.com/DozenTwelve/Papermorph) 把这些硬核内容改造成**带动态图解、可动手交互的网页书**——把抽象概念变成看得见、调得动的体验。既然在自己学习的过程中已经把它们做了出来，干脆开源放到 GitHub 上：

- 既作为我个人的 **Learning in Public** 存档；
- 也希望能帮到同样“看纯文字容易犯困”的朋友，一起换种更轻松、更有参与感的方式吸收知识。

> *Honest truth: plowing through dense, text-heavy non-fiction can be brutally dry—it's easy to lose steam after just a couple of pages. I started turning these books into animated, interactive web experiences with [Papermorph](https://github.com/DozenTwelve/Papermorph) to keep myself engaged. Now I'm open-sourcing them here as a Learning in Public archive, hoping they make picking up tough topics a little more fun for you too.*

纯静态、零后端、全程静音的**交互式网页书架**。所有页面均支持本地离线打开，也可直接通过 GitHub Pages 在线浏览。

- **在线书架主页**：https://iilloong.github.io/unboring-books/
- **《Deeplearning 深度学习笔记》直达**：https://iilloong.github.io/unboring-books/deep-learning/
- **《自私的基因》直达**：https://iilloong.github.io/unboring-books/selfish-gene/
- **《提问的智慧 · 核心技法篇》直达**：https://iilloong.github.io/unboring-books/smart-questions/

---

## 书架内容

| 目录 | 书名 | 特色 |
|---|---|---|
| `site/deep-learning/` | **《Deeplearning 深度学习笔记》** | 全书 **5 门课 16 周**完结，含 **83 个可动手交互实验室**、**95 道自动判题实算习题**，本地离线矢量 MathJax SVG 公式排版 |
| `site/selfish-gene/` | **《自私的基因》** | 全书 **8 站**完结，含 **24 个演化与博弈实时仿真实验**、**32 道实验联动诊断题**，支持「先猜后验」「直觉/深度双层切换」「夜读」「显示出处」与本机进度保存 |
| `site/smart-questions/` | **《提问的智慧 · 核心技法篇》** | **16 步**滚动驱动 Canvas 动效图解（正向演绎、回滚倒放）+ **3 道**原书案例实战诊断题 |

## 🗺️ 书单路线图 / Roadmap

本仓库按「**一重一轻交替推进**」的节奏持续更新（重型长书课本 + 轻量单页图解）：

- [x] **《Deeplearning 深度学习笔记》** — 5 门课 16 周全书完结（83 实验室 + 95 习题）
- [x] **《提问的智慧 · 核心技法篇》** — 16 步滚动叙事动效图解 + 3 道实战诊断题
- [x] **《自私的基因》** — 全书 8 站完结（24 个演化博弈仿真实验 + 32 道联动诊断题 + 双层深度与夜读）
- [x] **仓库基建与网站细节** — 第三方许可声明、Issue 表单、全站 SVG Favicon 与分享元标签
- [ ] **门面与交互体验升级** — 交互动图（GIF）演示预览、`localStorage` 做题进度保存、抽离 `books.json` 书架清单
- [ ] **下一部新书（开放许愿中）** — 欢迎点击 [**📚 许愿下一本书**](https://github.com/iilloong/unboring-books/issues/new?template=book-request.yml) 提名你最想看的主题，或给已有 Issue 点赞投票！

## 🤝 参与与反馈

- **📚 许愿下一本书**：提交 [Book Request](https://github.com/iilloong/unboring-books/issues/new?template=book-request.yml) 或给已有许愿点 👍；
- **🐛 反馈勘误与 Bug**：发现公式笔误、实验异常或手机端排版问题，欢迎通过 [Errata / Bug Report](https://github.com/iilloong/unboring-books/issues/new?template=errata-bug.yml) 告知；
- **🔧 提交修复 / 了解规范**：请查阅 [`CONTRIBUTING.md`](CONTRIBUTING.md)；新书制作与发版流程记录在 [`docs/BOOK_SOP.md`](docs/BOOK_SOP.md)。

## 致谢与版权说明

- **版权与使用边界**：本仓库自编的网页代码、样式与交互实验室默认保留作者权利（欢迎个人免费在线阅读、学习与交流，未经许可请勿用于商业用途或整体搬运再分发）；所参考原课程、原著及品牌名称的知识产权与商标仍归原作者及各自机构所有。第三方开源组件（Papermorph Scroll Kit、MathJax、Oswald 字体）的完整许可见 [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md)。
- **《Deeplearning 深度学习笔记（交互实验版）》**：面向个人深度学习系统复习与数学可视化实验制作，知识框架参考吴恩达（Andrew Ng）教授在 [DeepLearning.AI](https://www.deeplearning.ai/) 的深度学习专项课程，以及 [黄海广博士及团队（`fengdu78/deeplearning_ai_books`）](https://github.com/fengdu78/deeplearning_ai_books) 整理的开源中文学习笔记（v5.72）。所有交互网页正文、83 套可视化实验室与 95 道自动判题习题均为全新编写，不附带原课程视频、PDF 或测验原题。**本项目为个人非官方学习笔记，与 DeepLearning.AI / Coursera 无官方从属关系。**
- **《自私的基因》**：个人读书笔记与演化博弈可视化实验整理，知识框架参考理查德·道金斯（Richard Dawkins）《自私的基因》（*The Selfish Gene*）及约翰·梅纳德·史密斯（John Maynard Smith）、W. D. 汉密尔顿（W. D. Hamilton）、罗伯特·特里弗斯（Robert Trivers）、罗伯特·阿克塞尔罗德（Robert Axelrod）等经典演化生物学文献。全部正文、24 套实时仿真实验与 32 道诊断练习均为全新原创编写，不包含原著正文与插图。
- **《提问的智慧 · 核心技法篇》**：基于 Eric S. Raymond & Rick Moen 的经典开源社区指南 [*How To Ask Questions The Smart Way*](http://www.catb.org/~esr/faqs/smart-questions.html)（v3.10，原文版权归原作者所有）及社区中文译本（D.H.Grand、Gasolin、[Ryan Wu / `ryanhanwu`](https://github.com/ryanhanwu/How-To-Ask-Questions-The-Smart-Way)）重新编排与图解化呈现。
- **引擎与工具**：使用 [Papermorph](https://github.com/DozenTwelve/Papermorph)（MIT）技能规范与 Scroll Kit 构建；离线数学公式渲染采用 Apache-2.0 协议的 [MathJax](https://www.mathjax.org/)（许可声明见 `site/deep-learning/lib/mathjax-LICENSE.txt`）。
- **权益反馈通道**：如原作者、译者或相关版权方认为本仓库内容存在署名遗漏或权益不妥之处，欢迎直接提交 [Issue](https://github.com/iilloong/unboring-books/issues) 联系，我们将第一时间核实修改或下架。
