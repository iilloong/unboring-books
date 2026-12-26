# unboring-books

## 💡 为什么做这个项目？ / Why This Project?

说实话，直接啃大段纯文字的知识书籍和干货资料实在太枯燥了，很多时候翻两页就看不下去。

为了让学习过程变得**真正有趣**，我开始尝试用 [Papermorph](https://github.com/DozenTwelve/Papermorph) 把这些硬核内容改造成**带动态图解、可动手交互的网页书**——把抽象概念变成看得见、调得动的体验。既然在自己学习的过程中已经把它们做了出来，干脆开源放到 GitHub 上：

- 既作为我个人的 **Learning in Public（公开学习）** 存档；
- 也希望能帮到同样“看纯文字容易犯困”的朋友，一起换种更轻松、更有参与感的方式吸收知识。

> *Honest truth: plowing through dense, text-heavy non-fiction can be brutally dry—it's easy to lose steam after just a couple of pages. I started turning these books into animated, interactive web experiences with [Papermorph](https://github.com/DozenTwelve/Papermorph) to keep myself engaged. Now I'm open-sourcing them here as a Learning in Public archive, hoping they make picking up tough topics a little more fun for you too.*

纯静态、零后端、全程静音的**交互式网页书架**。所有页面均支持本地离线打开，也可直接通过 GitHub Pages 在线浏览。

- **在线书架主页（开启 GitHub Pages 后访问）**：https://iilloong.github.io/living-books/
- **《Deeplearning 深度学习笔记》直达**：https://iilloong.github.io/living-books/deep-learning/
- **《提问的智慧 · 核心技法篇》直达**：https://iilloong.github.io/living-books/smart-questions/

---

## 书架内容

| 目录 | 书名与形态 | 体量与特色 | 本地入口 |
|---|---|---|---|
| `site/deep-learning/` | **《Deeplearning 深度学习笔记（交互实验版）》**<br>学术论文浅色精排 · 深度交互实验课本 | 全书 **5 门课 16 周**完结，含 **83 个可动手交互实验室**、**95 道自动判题实算习题**，本地离线矢量 MathJax SVG 公式排版 | [`site/deep-learning/index.html`](site/deep-learning/index.html) |
| `site/smart-questions/` | **《提问的智慧 · 核心技法篇》**<br>极客深色终端风 · 滚动叙事单页 | **16 步**滚动驱动 Canvas 动效图解（正向演绎、回滚倒放）+ **3 道**原书案例实战诊断题 | [`site/smart-questions/index.html`](site/smart-questions/index.html) |

书架总入口位于 [`site/index.html`](site/index.html)。

## 目录结构

```text
.github/workflows/pages.yml   GitHub Pages 自动部署工作流（发布 site/ 目录）
books/                        书籍风格配置（style.json）、章节清单与事实核验表（facts*.md）
site/                         纯静态网页书输出目录（零后端、支持子路径部署）
  index.html                  书架总导航页
  deep-learning/              深度学习全书 5 门课 16 章 + 离线 MathJax SVG
  smart-questions/            提问的智慧滚动叙事单页
```

> 注：`.gitignore` 已排除所有原始 PDF 与拆页提取文本（`*.pdf`、`books/*/pages/`），本仓库仅保留原创改写的交互式网页书、交互实验室代码及事实核验笔记。

## 本地预览

在仓库根目录运行任意静态服务器即可（推荐使用 Python 内置服务器）：

```bash
python -m http.server 8765 -d site
```

启动后打开浏览器访问：
- 书架总首页：http://localhost:8765/
- 《Deeplearning 深度学习笔记》：http://localhost:8765/deep-learning/
- 《提问的智慧》：http://localhost:8765/smart-questions/

## 开启 GitHub Pages 在线访问

本仓库已内置 [`.github/workflows/pages.yml`](.github/workflows/pages.yml)。只需在 GitHub 仓库页面完成一次性设置：

1. 进入仓库 **Settings → Pages**
2. 在 **Build and deployment → Source** 下拉框中选择 **GitHub Actions**
3. 触发或重新运行一次 **Actions → Deploy Papermorph Books to GitHub Pages**，约 30 秒即可上线至 https://iilloong.github.io/living-books/

## 致谢与版权说明

- **《Deeplearning 深度学习笔记（交互实验版）》**：面向个人深度学习系统复习与数学可视化实验制作，知识框架参考吴恩达 DeepLearning.AI 专项课程中文学习笔记（v5.72）；所有正文讲解、交互实验代码与自动判题习题均为全新编写。
- **《提问的智慧 · 核心技法篇》**：基于 Eric S. Raymond & Rick Moen 的经典开源社区指南 *How To Ask Questions The Smart Way*（v3.10）及其社区中文译本整理改编。
- **引擎与工具**：使用 [Papermorph](https://github.com/DozenTwelve/Papermorph) 技能规范制作；离线数学公式渲染采用 Apache-2.0 协议的 [MathJax](https://www.mathjax.org/)（许可声明见 `site/deep-learning/lib/mathjax-LICENSE.txt`）。
